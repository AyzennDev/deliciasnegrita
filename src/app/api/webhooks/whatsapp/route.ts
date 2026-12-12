import { createHmac, timingSafeEqual } from "node:crypto";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

function constantTimeEqual(left: string, right: string) {
  const leftBuffer = Buffer.from(left);
  const rightBuffer = Buffer.from(right);
  return leftBuffer.length === rightBuffer.length && timingSafeEqual(leftBuffer, rightBuffer);
}

function record(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function stringValue(value: unknown) {
  return typeof value === "string" ? value : "";
}

function messageText(message: Record<string, unknown>) {
  const text = record(message.text);
  if (text && typeof text.body === "string") return text.body.trim();

  const interactive = record(message.interactive);
  const buttonReply = record(interactive?.button_reply);
  const listReply = record(interactive?.list_reply);
  const reply = stringValue(buttonReply?.title) || stringValue(listReply?.title);
  if (reply) return reply.trim();

  const type = stringValue(message.type);
  return type ? `[Mensaje de tipo ${type}]` : "[Mensaje de WhatsApp]";
}

async function readLimitedBody(request: Request, limit: number) {
  if (!request.body) return null;
  const reader = request.body.getReader();
  const chunks: Buffer[] = [];
  let length = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    length += value.byteLength;
    if (length > limit) {
      await reader.cancel();
      return null;
    }
    chunks.push(Buffer.from(value));
  }

  return Buffer.concat(chunks, length);
}

export async function GET(request: Request) {
  const verifyToken = process.env.WHATSAPP_VERIFY_TOKEN;
  if (!verifyToken) return new Response("Webhook no configurado.", { status: 503 });

  const url = new URL(request.url);
  const mode = url.searchParams.get("hub.mode") ?? "";
  const token = url.searchParams.get("hub.verify_token") ?? "";
  const challenge = url.searchParams.get("hub.challenge") ?? "";

  if (mode !== "subscribe" || !challenge || !constantTimeEqual(token, verifyToken)) {
    return new Response("Verificación rechazada.", { status: 403 });
  }

  return new Response(challenge, { status: 200, headers: { "Content-Type": "text/plain" } });
}

export async function POST(request: Request) {
  const appSecret = process.env.WHATSAPP_APP_SECRET;
  const signature = request.headers.get("x-hub-signature-256") ?? "";
  if (!appSecret || !/^sha256=[a-f0-9]{64}$/i.test(signature)) {
    return Response.json({ error: "Firma inválida." }, { status: 401 });
  }

  const contentLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(contentLength) && contentLength > 1_000_000) {
    return Response.json({ error: "Payload demasiado grande." }, { status: 413 });
  }
  const rawBody = await readLimitedBody(request, 1_000_000);
  if (!rawBody) {
    return Response.json({ error: "Payload vacío o demasiado grande." }, { status: 413 });
  }

  const expectedSignature = `sha256=${createHmac("sha256", appSecret)
    .update(rawBody)
    .digest("hex")}`;
  if (!constantTimeEqual(signature.toLowerCase(), expectedSignature)) {
    return Response.json({ error: "Firma inválida." }, { status: 401 });
  }

  let payload: unknown;
  try {
    payload = JSON.parse(rawBody.toString("utf8"));
  } catch {
    return Response.json({ error: "JSON inválido." }, { status: 400 });
  }

  const root = record(payload);
  const entries = Array.isArray(root?.entry) ? root.entry : [];
  if (entries.length === 0) return Response.json({ received: true });

  const supabase = createSupabaseAdminClient();
  const businessByPhoneNumberId = new Map<string, string>();

  for (const entryValue of entries) {
    const entry = record(entryValue);
    const changes = Array.isArray(entry?.changes) ? entry.changes : [];

    for (const changeValue of changes) {
      const change = record(changeValue);
      const value = record(change?.value);
      const metadata = record(value?.metadata);
      const phoneNumberId = stringValue(metadata?.phone_number_id);
      const messages = Array.isArray(value?.messages) ? value.messages : [];
      if (!phoneNumberId || messages.length === 0) continue;

      let businessId = businessByPhoneNumberId.get(phoneNumberId);
      if (!businessId) {
        const { data: business, error } = await supabase
          .from("businesses")
          .select("id")
          .eq("whatsapp_phone_number_id", phoneNumberId)
          .maybeSingle();
        if (error) return Response.json({ error: "No se pudo resolver el negocio." }, { status: 500 });
        if (!business) continue;
        businessId = business.id;
      }
      if (!businessId) continue;
      businessByPhoneNumberId.set(phoneNumberId, businessId);

      const contacts = Array.isArray(value?.contacts) ? value.contacts : [];
      const contactNames = new Map<string, string>();
      for (const contactValue of contacts) {
        const contact = record(contactValue);
        const profile = record(contact?.profile);
        const waId = stringValue(contact?.wa_id);
        if (waId) contactNames.set(waId, stringValue(profile?.name).slice(0, 120));
      }

      for (const messageValue of messages) {
        const message = record(messageValue);
        if (!message) continue;
        const messageId = stringValue(message.id);
        const senderPhone = stringValue(message.from).replace(/[^0-9+]/g, "");
        const body = messageText(message).slice(0, 4000);
        const timestamp = Number(message.timestamp);
        const receivedDate = Number.isFinite(timestamp) ? new Date(timestamp * 1000) : null;
        if (
          !messageId ||
          messageId.length > 256 ||
          senderPhone.replace(/\D/g, "").length < 8 ||
          !body.trim() ||
          !receivedDate ||
          !Number.isFinite(receivedDate.getTime())
        ) {
          return Response.json({ error: "Mensaje incompleto." }, { status: 400 });
        }
        const receivedAt = receivedDate.toISOString();
        const senderName = contactNames.get(senderPhone.replace(/\D/g, "")) ?? "";

        const { error } = await supabase.rpc("ingest_whatsapp_message", {
          target_business_id: businessId,
          incoming_message_id: messageId,
          incoming_phone: senderPhone,
          incoming_name: senderName,
          incoming_body: body,
          incoming_at: receivedAt,
        });
        if (error) {
          console.error("No se pudo guardar un mensaje entrante de WhatsApp.", error.code);
          return Response.json({ error: "No se pudo registrar la consulta." }, { status: 500 });
        }
      }
    }
  }

  return Response.json({ received: true });
}
