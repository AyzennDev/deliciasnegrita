"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireBusinessContext } from "@/lib/auth";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type AccountActionState = {
  error?: string;
  success?: string;
};

function requiredText(formData: FormData, key: string, label: string) {
  const value = String(formData.get(key) ?? "").trim();
  if (!value) throw new Error(`${label} es obligatorio.`);
  return value;
}

function positiveNumber(formData: FormData, key: string, label: string) {
  const value = Number(formData.get(key));
  if (!Number.isFinite(value) || value <= 0) {
    throw new Error(`${label} debe ser mayor que cero.`);
  }
  return value;
}

export async function createIngredient(formData: FormData) {
  const { supabase, businessId } = await requireBusinessContext();
  const name = requiredText(formData, "name", "El nombre");
  const category = String(formData.get("category") ?? "Otros").trim() || "Otros";
  const purchasePrice = Number(formData.get("purchase_price"));
  const packageQuantity = positiveNumber(formData, "package_quantity_base", "La cantidad del formato");
  const unit = String(formData.get("base_unit") ?? "");

  if (!Number.isFinite(purchasePrice) || purchasePrice < 0) {
    throw new Error("El precio debe ser un monto válido en pesos chilenos.");
  }
  if (!["g", "ml", "un"].includes(unit)) {
    throw new Error("La unidad base no es válida.");
  }

  const { error } = await supabase.from("ingredients").insert({
    business_id: businessId,
    name,
    category,
    purchase_price: purchasePrice,
    package_quantity_base: packageQuantity,
    base_unit: unit,
  });
  if (error) throw new Error(`No se pudo guardar el insumo: ${error.message}`);
  revalidatePath("/panel");
}

export async function updateIngredientPrice(formData: FormData) {
  const { supabase, businessId } = await requireBusinessContext();
  const id = requiredText(formData, "id", "El insumo");
  const price = Number(formData.get("purchase_price"));
  if (!Number.isFinite(price) || price < 0) {
    throw new Error("El precio debe ser un monto válido en pesos chilenos.");
  }

  const { data, error } = await supabase
    .from("ingredients")
    .update({ purchase_price: price })
    .eq("id", id)
    .eq("business_id", businessId)
    .select("id")
    .maybeSingle();

  if (error) throw new Error(`No se pudo actualizar el insumo: ${error.message}`);
  if (!data) throw new Error("Insumo no encontrado o sin permisos.");
  revalidatePath("/panel");
}

export async function createRecipe(formData: FormData) {
  const { supabase, businessId } = await requireBusinessContext();
  const name = requiredText(formData, "name", "El nombre de la receta");
  const yieldQuantity = positiveNumber(formData, "yield_quantity", "El rendimiento");
  const yieldUnit = requiredText(formData, "yield_unit", "La unidad de rendimiento");
  const targetMarginPercent = Number(formData.get("target_margin"));
  const wastePercent = Number(formData.get("waste_rate") || 0);
  const extraCost = Number(formData.get("extra_cost") || 0);
  const ingredientIds = formData.getAll("ingredient_id").map(String);
  const quantities = formData.getAll("quantity_base").map(Number);

  if (
    !Number.isFinite(targetMarginPercent) ||
    targetMarginPercent < 0 ||
    targetMarginPercent >= 100
  ) {
    throw new Error("El margen debe estar entre 0% y 99,99%.");
  }
  if (
    !Number.isFinite(wastePercent) ||
    wastePercent < 0 ||
    wastePercent >= 100
  ) {
    throw new Error("La merma debe estar entre 0% y 99,99%.");
  }
  if (!Number.isFinite(extraCost) || extraCost < 0) {
    throw new Error("El costo extra debe ser un monto válido.");
  }
  if (
    ingredientIds.length === 0 ||
    ingredientIds.length !== quantities.length ||
    ingredientIds.length > 40 ||
    quantities.some((quantity) => !Number.isFinite(quantity) || quantity <= 0) ||
    new Set(ingredientIds).size !== ingredientIds.length
  ) {
    throw new Error("Agrega ingredientes distintos con cantidades mayores que cero.");
  }

  const { data: recipe, error: recipeError } = await supabase
    .from("recipes")
    .insert({
      business_id: businessId,
      name,
      yield_quantity: yieldQuantity,
      yield_unit: yieldUnit,
      target_margin: targetMarginPercent / 100,
      waste_rate: wastePercent / 100,
      extra_cost: extraCost,
    })
    .select("id")
    .single();
  if (recipeError) throw new Error(`No se pudo crear la receta: ${recipeError.message}`);

  const { error: linesError } = await supabase.from("recipe_ingredients").insert(
    ingredientIds.map((ingredientId, index) => ({
      business_id: businessId,
      recipe_id: recipe.id,
      ingredient_id: ingredientId,
      quantity_base: quantities[index],
    })),
  );

  if (linesError) {
    const { error: cleanupError } = await supabase
      .from("recipes")
      .delete()
      .eq("id", recipe.id)
      .eq("business_id", businessId);
    if (cleanupError) {
      throw new Error(
        `No se guardaron los ingredientes y tampoco se pudo revertir la receta: ${cleanupError.message}`,
      );
    }
    throw new Error(`No se pudieron guardar los ingredientes: ${linesError.message}`);
  }

  revalidatePath("/panel");
}

export async function createProduct(formData: FormData) {
  const { supabase, businessId } = await requireBusinessContext();
  const name = requiredText(formData, "name", "El nombre del producto");
  const category = requiredText(formData, "category", "La categoría");
  const variantName = requiredText(formData, "variant_name", "El tamaño");
  const portionEstimate = requiredText(formData, "portion_estimate", "Las porciones");
  const price = Number(formData.get("price"));
  const leadTimeHours = Number(formData.get("lead_time_hours"));
  const description = String(formData.get("description") ?? "").trim();
  const image = formData.get("image");

  if (!Number.isFinite(price) || price < 0) {
    throw new Error("El precio debe ser un monto válido en pesos chilenos.");
  }
  if (!Number.isInteger(leadTimeHours) || leadTimeHours < 0 || leadTimeHours > 8760) {
    throw new Error("La anticipación debe ser un número de horas válido.");
  }
  const extensionByType: Record<string, string> = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
  };
  let imageExtension: string | undefined;
  if (image instanceof File && image.size > 0) {
    imageExtension = extensionByType[image.type];
    if (!imageExtension || image.size > 5 * 1024 * 1024) {
      throw new Error("La foto debe ser JPG, PNG o WebP y pesar hasta 5 MB.");
    }
    const bytes = new Uint8Array(await image.arrayBuffer());
    const validSignature =
      (image.type === "image/jpeg" &&
        bytes.length >= 3 &&
        bytes[0] === 0xff &&
        bytes[1] === 0xd8 &&
        bytes[2] === 0xff) ||
      (image.type === "image/png" &&
        bytes.length >= 8 &&
        bytes[0] === 0x89 &&
        bytes[1] === 0x50 &&
        bytes[2] === 0x4e &&
        bytes[3] === 0x47 &&
        bytes[4] === 0x0d &&
        bytes[5] === 0x0a &&
        bytes[6] === 0x1a &&
        bytes[7] === 0x0a) ||
      (image.type === "image/webp" &&
        bytes.length >= 12 &&
        String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" &&
        String.fromCharCode(...bytes.slice(8, 12)) === "WEBP");
    if (!validSignature) throw new Error("El archivo no coincide con el formato de imagen declarado.");
  }

  const slugBase = name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  const slug = `${slugBase}-${crypto.randomUUID().slice(0, 8)}`;

  const { data: product, error: productError } = await supabase
    .from("products")
    .insert({
      business_id: businessId,
      name,
      slug,
      category,
      description,
      published: true,
      lead_time_hours: leadTimeHours,
    })
    .select("id")
    .single();

  if (productError) throw new Error(`No se pudo crear el producto: ${productError.message}`);
  if (!product) throw new Error("Supabase no devolvió el producto recién creado.");
  const productId = product.id;

  const { error: variantError } = await supabase.from("product_variants").insert({
    business_id: businessId,
    product_id: productId,
    name: variantName,
    portion_estimate: portionEstimate,
    price,
    active: true,
  });
  if (variantError) {
    const { error: cleanupError } = await supabase
      .from("products")
      .delete()
      .eq("id", productId)
      .eq("business_id", businessId);
    if (cleanupError) {
      throw new Error(
        `No se guardó el tamaño y no se pudo revertir el producto: ${cleanupError.message}`,
      );
    }
    throw new Error(`No se pudo crear el tamaño: ${variantError.message}`);
  }

  async function rollbackProduct() {
    const { error } = await supabase
      .from("products")
      .delete()
      .eq("id", productId)
      .eq("business_id", businessId);
    if (error) throw new Error(`No se pudo revertir el producto: ${error.message}`);
  }

  if (image instanceof File && image.size > 0 && imageExtension) {
    const storagePath = `${businessId}/${crypto.randomUUID()}.${imageExtension}`;
    const { error: uploadError } = await supabase.storage
      .from("product-images")
      .upload(storagePath, image, { contentType: image.type, upsert: false });

    if (uploadError) {
      await rollbackProduct();
      throw new Error(`No se pudo subir la foto: ${uploadError.message}`);
    }

    const { error: imageRowError } = await supabase.from("product_images").insert({
      business_id: businessId,
      product_id: productId,
      storage_path: storagePath,
      alt_text: name,
    });

    if (imageRowError) {
      const { error: removeError } = await supabase.storage
        .from("product-images")
        .remove([storagePath]);
      await rollbackProduct();
      if (removeError) {
        throw new Error(
          `No se guardó la foto en el catálogo y no se pudo limpiar Storage: ${removeError.message}`,
        );
      }
      throw new Error(`No se pudo asociar la foto: ${imageRowError.message}`);
    }
  }

  revalidatePath("/");
  revalidatePath("/panel");
}

export async function createOrder(formData: FormData) {
  const { supabase, businessId } = await requireBusinessContext();
  const customerName = requiredText(formData, "customer_name", "El nombre del cliente");
  const productName = requiredText(formData, "product_name", "El producto");
  const date = requiredText(formData, "delivery_date", "La fecha");
  const time = requiredText(formData, "delivery_time", "La hora");
  const phone = String(formData.get("phone") ?? "").trim();
  const detail = String(formData.get("detail") ?? "").trim();
  const channel = String(formData.get("channel") ?? "WhatsApp");
  const fulfillment = String(formData.get("fulfillment") ?? "Retiro");
  const total = Number(formData.get("total"));
  const paid = Number(formData.get("paid") || 0);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) {
    throw new Error("Fecha u hora inválida.");
  }
  if (!Number.isFinite(total) || total < 0) throw new Error("El total no es válido.");
  if (!Number.isFinite(paid) || paid < 0 || paid > total) {
    throw new Error("El abono debe estar entre $0 y el total del pedido.");
  }
  if (!["WhatsApp", "Instagram", "Catálogo web"].includes(channel)) {
    throw new Error("El canal de origen no es válido.");
  }
  if (!["Retiro", "Despacho"].includes(fulfillment)) {
    throw new Error("La modalidad de entrega no es válida.");
  }

  const { error } = await supabase.rpc("create_order_with_payment", {
    target_business_id: businessId,
    customer_name: customerName,
    customer_phone: phone,
    order_channel: channel,
    fulfillment_mode: fulfillment,
    local_delivery_time: `${date} ${time}:00`,
    order_total: total,
    product_name: productName,
    product_detail: detail,
    amount_paid: paid,
  });

  if (error) throw new Error(`No se pudo guardar el pedido: ${error.message}`);
  revalidatePath("/panel");
}

export async function confirmQuote(formData: FormData) {
  const { supabase } = await requireBusinessContext();
  const orderId = requiredText(formData, "order_id", "La cotización");
  const date = requiredText(formData, "delivery_date", "La fecha");
  const time = requiredText(formData, "delivery_time", "La hora");
  const fulfillment = String(formData.get("fulfillment") ?? "");
  const total = Number(formData.get("total"));
  const paid = Number(formData.get("paid") || 0);

  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) {
    throw new Error("Fecha u hora inválida.");
  }
  if (!["Retiro", "Despacho"].includes(fulfillment)) {
    throw new Error("La modalidad de entrega no es válida.");
  }
  if (!Number.isFinite(total) || total < 0 || !Number.isFinite(paid) || paid < 0 || paid > total) {
    throw new Error("El total o el abono no son válidos.");
  }

  const { error } = await supabase.rpc("confirm_quote_with_payment", {
    target_order_id: orderId,
    local_delivery_time: `${date} ${time}:00`,
    fulfillment_mode: fulfillment,
    quote_total: total,
    amount_paid: paid,
  });
  if (error) throw new Error(`No se pudo confirmar la cotización: ${error.message}`);
  revalidatePath("/panel");
}

export async function advanceOrder(formData: FormData) {
  const { supabase, businessId } = await requireBusinessContext();
  const id = requiredText(formData, "id", "El pedido");
  const nextStatus = String(formData.get("status") ?? "");
  const transitions: Record<string, string> = {
    Confirmado: "En producción",
    "En producción": "Listo",
    Listo: "Entregado",
  };
  if (!Object.values(transitions).includes(nextStatus)) {
    throw new Error("El cambio de estado no está permitido.");
  }

  const { data: order, error: readError } = await supabase
    .from("orders")
    .select("status, total")
    .eq("id", id)
    .eq("business_id", businessId)
    .maybeSingle();
  if (readError) throw new Error(`No se pudo leer el pedido: ${readError.message}`);
  if (!order || transitions[order.status] !== nextStatus) {
    throw new Error("El pedido cambió o no permite ese estado.");
  }
  if (nextStatus === "Entregado") {
    const { data: payments, error: paymentsError } = await supabase
      .from("payments")
      .select("amount")
      .eq("order_id", id)
      .eq("business_id", businessId);
    if (paymentsError) throw new Error(`No se pudo validar el saldo: ${paymentsError.message}`);
    const paid = (payments ?? []).reduce((total, payment) => total + Number(payment.amount), 0);
    if (paid < Number(order.total)) {
      throw new Error("No se puede marcar como entregado mientras quede saldo pendiente.");
    }
  }

  const { data, error } = await supabase
    .from("orders")
    .update({ status: nextStatus })
    .eq("id", id)
    .eq("business_id", businessId)
    .eq("status", order.status)
    .select("id")
    .maybeSingle();
  if (error) throw new Error(`No se pudo actualizar el pedido: ${error.message}`);
  if (!data) throw new Error("El estado del pedido cambió. Actualiza la página e inténtalo nuevamente.");
  revalidatePath("/panel");
}

export async function registerPayment(formData: FormData) {
  const { supabase } = await requireBusinessContext();
  const orderId = requiredText(formData, "order_id", "El pedido");
  const amount = positiveNumber(formData, "amount", "El abono");
  const method = String(formData.get("method") ?? "Otro").trim();

  const { error } = await supabase.rpc("register_order_payment", {
    target_order_id: orderId,
    payment_amount: amount,
    payment_method: method || "Otro",
    payment_reference: "",
  });
  if (error) throw new Error(`No se pudo registrar el abono: ${error.message}`);
  revalidatePath("/panel");
}

export async function updateBusinessSettings(
  _previousState: AccountActionState,
  formData: FormData,
): Promise<AccountActionState> {
  const { supabase, businessId, role } = await requireBusinessContext();
  if (!["owner", "admin"].includes(role)) {
    return { error: "No tienes permisos para cambiar los datos del negocio." };
  }

  const rawPhone = String(formData.get("whatsapp_phone") ?? "").trim();
  const phone = rawPhone.replace(/[+\s()-]/g, "");
  const phoneNumberId = String(formData.get("whatsapp_phone_number_id") ?? "").trim();
  if (phone && !/^\d{8,15}$/.test(phone)) {
    return { error: "Ingresa WhatsApp con código de país, solo números (8 a 15 dígitos)." };
  }
  if (phoneNumberId && !/^\d{5,30}$/.test(phoneNumberId)) {
    return { error: "El ID de WhatsApp Business debe contener solo dígitos." };
  }

  const { data, error } = await supabase
    .from("businesses")
    .update({
      whatsapp_phone: phone || null,
      whatsapp_phone_number_id: phoneNumberId || null,
    })
    .eq("id", businessId)
    .select("id")
    .maybeSingle();
  if (error) return { error: "No se pudo guardar el número. Revisa si ya está asociado a otro negocio." };
  if (!data) return { error: "No se pudo actualizar la configuración del negocio." };
  revalidatePath("/");
  revalidatePath("/panel");
  return { success: "WhatsApp quedó actualizado." };
}

export async function updateOwnerEmail(
  _previousState: AccountActionState,
  formData: FormData,
): Promise<AccountActionState> {
  const { user, role } = await requireBusinessContext();
  if (!["owner", "admin"].includes(role)) {
    return { error: "No tienes permisos para cambiar los datos de acceso." };
  }

  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const currentPassword = String(formData.get("current_password") ?? "");
  if (!email || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { error: "Ingresa un correo válido." };
  }
  if (!currentPassword) return { error: "Ingresa tu contraseña actual para confirmar el cambio." };
  if (!user.email) return { error: "La cuenta no tiene un correo asociado." };
  if (email === user.email.toLowerCase()) return { error: "Ese correo ya está asociado a la cuenta." };

  const supabase = await createSupabaseServerClient(true);
  const { data: verified, error: verifyError } = await supabase.auth.signInWithPassword({
    email: user.email,
    password: currentPassword,
  });
  if (verifyError || verified.user.id !== user.id) {
    return { error: "La contraseña actual no es correcta." };
  }

  const { error } = await supabase.auth.updateUser({ email });
  if (error) return { error: "No se pudo cambiar el correo. Comprueba que no esté en uso e inténtalo nuevamente." };
  revalidatePath("/panel");
  return {
    success: "Solicitud enviada. Revisa el nuevo correo para confirmar el cambio; Supabase puede pedir confirmación en ambos correos.",
  };
}

export async function updateOwnerPassword(
  _previousState: AccountActionState,
  formData: FormData,
): Promise<AccountActionState> {
  const { user, role } = await requireBusinessContext();
  if (!["owner", "admin"].includes(role)) {
    return { error: "No tienes permisos para cambiar los datos de acceso." };
  }

  const currentPassword = String(formData.get("current_password") ?? "");
  const newPassword = String(formData.get("new_password") ?? "");
  const confirmation = String(formData.get("confirm_password") ?? "");
  if (!currentPassword) return { error: "Ingresa tu contraseña actual." };
  if (newPassword.length < 12) return { error: "La nueva contraseña debe tener al menos 12 caracteres." };
  if (newPassword !== confirmation) return { error: "Las contraseñas nuevas no coinciden." };
  if (!user.email) return { error: "La cuenta no tiene un correo asociado." };

  const supabase = await createSupabaseServerClient(true);
  const { data: verified, error: verifyError } = await supabase.auth.signInWithPassword({
    email: user.email,
    password: currentPassword,
  });
  if (verifyError || verified.user.id !== user.id) {
    return { error: "La contraseña actual no es correcta." };
  }

  const { error } = await supabase.auth.updateUser({ password: newPassword });
  if (error) return { error: "No se pudo cambiar la contraseña. Comprueba los requisitos de seguridad de Supabase." };
  revalidatePath("/panel");
  return { success: "Contraseña actualizada correctamente." };
}

export async function inviteBusinessAdmin(
  _previousState: AccountActionState,
  formData: FormData,
): Promise<AccountActionState> {
  const { businessId, role } = await requireBusinessContext();
  if (role !== "owner") {
    return { error: "Solo Kim puede invitar administradores." };
  }
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return { error: "Configura SUPABASE_SERVICE_ROLE_KEY solo en el servidor para habilitar invitaciones." };
  }

  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  if (!email || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { error: "Ingresa un correo válido." };
  }

  const admin = createSupabaseAdminClient();
  const { data: userPage, error: listError } = await admin.auth.admin.listUsers({
    page: 1,
    perPage: 1000,
  });
  if (listError) return { error: "No se pudo verificar si el usuario ya existe." };

  const existingUser = userPage.users.find(
    (user) => user.email?.toLowerCase() === email,
  );
  if (existingUser) {
    const { data: existingMembership, error: membershipError } = await admin
      .from("business_members")
      .select("role")
      .eq("business_id", businessId)
      .eq("user_id", existingUser.id)
      .maybeSingle();
    if (membershipError) {
      return { error: "No se pudo verificar el acceso existente." };
    }
    if (existingMembership) {
      return { error: "Esta cuenta ya tiene acceso a DeliciasNegrita." };
    }

    const { error } = await admin.from("business_members").insert({
      business_id: businessId,
      user_id: existingUser.id,
      role: "admin",
    });
    if (error) return { error: "No se pudo asignar el rol de administrador." };
    revalidatePath("/panel");
    return { success: "Cuenta existente habilitada como administradora. Puede ingresar con su contraseña actual." };
  }

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL;
  if (!siteUrl) {
    return { error: "Falta configurar NEXT_PUBLIC_SITE_URL para crear un enlace de invitación válido." };
  }
  const redirectTo = new URL(
    "/auth/callback?next=%2Fcuenta%2Fnueva-contrasena",
    siteUrl,
  ).toString();
  const { data, error: inviteError } = await admin.auth.admin.inviteUserByEmail(
    email,
    { redirectTo },
  );
  if (inviteError) return { error: "No se pudo enviar la invitación. Verifica la configuración de correo de Supabase." };
  if (!data.user) return { error: "Supabase no devolvió la cuenta invitada." };

  const { error: membershipError } = await admin.from("business_members").insert({
    business_id: businessId,
    user_id: data.user.id,
    role: "admin",
  });
  if (membershipError) {
    const { error: cleanupError } = await admin.auth.admin.deleteUser(data.user.id);
    if (cleanupError) {
      return { error: "Se envió la invitación, pero no se pudo asignar el acceso ni limpiar la cuenta. Contacta soporte." };
    }
    return { error: "No se pudo asignar el rol; se canceló la cuenta invitada." };
  }

  revalidatePath("/panel");
  return { success: "Invitación enviada. La persona deberá aceptarla y crear su propia contraseña." };
}

export async function removeBusinessAdmin(
  _previousState: AccountActionState,
  formData: FormData,
): Promise<AccountActionState> {
  const { businessId, role } = await requireBusinessContext();
  if (role !== "owner") {
    return { error: "Solo Kim puede quitar administradores." };
  }
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return { error: "Configura SUPABASE_SERVICE_ROLE_KEY solo en el servidor para gestionar administradores." };
  }

  const userId = String(formData.get("user_id") ?? "").trim();
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(userId)) {
    return { error: "La cuenta seleccionada no es válida." };
  }

  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from("business_members")
    .delete()
    .eq("business_id", businessId)
    .eq("user_id", userId)
    .eq("role", "admin")
    .select("user_id")
    .maybeSingle();
  if (error) return { error: "No se pudo quitar el acceso a la cuenta." };
  if (!data) return { error: "No se encontró una cuenta administradora para quitar." };

  revalidatePath("/panel");
  return { success: "Se quitó el acceso de administrador. La cuenta Supabase no fue eliminada." };
}

export async function completeInvitedAdminPassword(
  _previousState: AccountActionState,
  formData: FormData,
): Promise<AccountActionState> {
  const { supabase, role } = await requireBusinessContext();
  if (role !== "admin") {
    return { error: "Este enlace es solo para una cuenta administradora invitada." };
  }

  const password = String(formData.get("password") ?? "");
  const confirmation = String(formData.get("confirm_password") ?? "");
  if (password.length < 12) {
    return { error: "La contraseña debe tener al menos 12 caracteres." };
  }
  if (password !== confirmation) {
    return { error: "Las contraseñas no coinciden." };
  }

  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { error: "No se pudo guardar la contraseña. Inténtalo nuevamente." };

  revalidatePath("/panel");
  redirect("/panel");
}
