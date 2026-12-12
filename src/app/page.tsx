import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import CatalogProductCard, { type CatalogProduct } from "@/components/catalog-product-card";
import { createSupabasePublicClient } from "@/lib/supabase/public";

type PublicBusinessContact = {
  business_id: string;
  whatsapp_phone: string | null;
};

export default function CatalogPage() {
  return (
    <Suspense fallback={<CatalogShell><p className="text-sm text-[#8b8379]">Cargando la vitrina…</p></CatalogShell>}>
      <CatalogContent />
    </Suspense>
  );
}

async function CatalogContent() {
  await connection();
  const configured = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  );

  if (!configured) {
    return (
      <CatalogShell>
        <div className="rounded-2xl border border-[#e7c7b9] bg-[#fbf0e9] p-5 text-sm leading-6 text-[#845345]">
          El catálogo se habilitará al configurar Supabase y publicar los primeros productos.
        </div>
      </CatalogShell>
    );
  }

  const supabase = createSupabasePublicClient();
  const { data, error } = await supabase
    .from("products")
    .select("id, business_id, name, category, description, lead_time_hours, product_variants(id, name, portion_estimate, price), product_images(storage_path, alt_text, sort_order)")
    .eq("published", true)
    .order("name");

  if (error) {
    return (
      <CatalogShell>
        <div role="alert" className="rounded-2xl border border-[#e7c7b9] bg-[#fbf0e9] p-5 text-sm text-[#845345]">
          No se pudo cargar el catálogo. Inténtalo nuevamente más tarde.
        </div>
      </CatalogShell>
    );
  }

  const businessIds = [...new Set((data ?? []).map((product) => product.business_id))];
  const { data: businesses, error: businessError } = businessIds.length
    ? await supabase.rpc("get_public_business_contacts", {
        target_business_ids: businessIds,
      })
    : { data: [], error: null };
  if (businessError) {
    return (
      <CatalogShell>
        <div role="alert" className="rounded-2xl border border-[#e7c7b9] bg-[#fbf0e9] p-5 text-sm text-[#845345]">
          No se pudo cargar el contacto del catálogo. Inténtalo nuevamente más tarde.
        </div>
      </CatalogShell>
    );
  }
  const businessById = new Map(
    ((businesses ?? []) as PublicBusinessContact[]).map((business) => [
      business.business_id,
      business,
    ]),
  );

  const products: CatalogProduct[] = (data ?? []).map((product) => ({
    id: product.id,
    name: product.name,
    category: product.category,
    description: product.description,
    leadTimeHours: product.lead_time_hours,
    whatsappPhone: businessById.get(product.business_id)?.whatsapp_phone ?? "",
    variants: product.product_variants ?? [],
    image: product.product_images
      ?.sort((a, b) => a.sort_order - b.sort_order)
      .map((image) => ({
        url: supabase.storage
          .from("product-images")
          .getPublicUrl(image.storage_path).data.publicUrl,
        alt: image.alt_text,
      }))[0],
  }));

  return (
    <CatalogShell>
      {products.length === 0 ? (
        <div className="rounded-[22px] border border-dashed border-[#d9d0c4] bg-white/70 px-6 py-14 text-center">
          <h2 className="serif text-2xl text-[#342c25]">Estamos preparando la vitrina</h2>
          <p className="mt-2 text-sm text-[#8b8379]">Pronto encontrarás aquí las cosas ricas de DeliciasNegrita.</p>
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {products.map((product) => <CatalogProductCard key={product.id} product={product} />)}
        </div>
      )}
    </CatalogShell>
  );
}

function CatalogShell({ children }: { children: React.ReactNode }) {
  return (
    <main className="min-h-screen bg-[#f7f5f0]">
      <header className="flex h-[68px] items-center justify-between border-b border-[#e9e5dd] px-5 sm:px-10">
        <Link href="/" className="flex items-center gap-2.5">
          <span className="flex size-9 items-center justify-center rounded-[13px] bg-[#eee4d9] text-berry">
            <span className="serif text-[23px]">d</span>
          </span>
          <span className="serif text-[19px] text-[#302822]">DeliciasNegrita</span>
        </Link>
        <Link
          href="/login"
          className="inline-flex min-h-11 items-center justify-center rounded-full bg-[#75483d] px-4 text-xs font-semibold text-white shadow-sm transition hover:bg-[#63382f] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#75483d]"
        >
          Acceso de Kim
        </Link>
      </header>
      <section className="mx-auto max-w-[1180px] px-5 pb-16 pt-8 sm:px-10 sm:pt-12">
        <div className="relative mb-8 overflow-hidden rounded-[24px] bg-[#eee7dd]">
          <div
            className="absolute inset-0 bg-cover bg-center opacity-30"
            style={{ backgroundImage: "linear-gradient(90deg, #f1e9dd 0%, #f1e9dd 42%, transparent 100%), url('https://images.unsplash.com/photo-1486427944299-d1955d23e34d?auto=format&fit=crop&w=1400&q=85')" }}
          />
          <div className="relative max-w-[580px] px-6 py-8 sm:px-10 sm:py-11">
            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#98705c]">Hecho lento, para disfrutar</p>
            <h1 className="serif mt-3 text-[38px] leading-[1.02] text-[#3c3028] sm:text-[48px]">
              Un poquito de dulzura para tus días.
            </h1>
            <p className="mt-3 max-w-sm text-xs leading-5 text-[#756a5e]">
              Repostería artesanal, ingredientes ricos y detalles hechos con cariño.
            </p>
          </div>
        </div>
        <div className="mb-5">
          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#9a8d7e]">La vitrina de DeliciasNegrita</p>
          <h2 className="serif mt-1 text-[30px] text-[#342c25]">Algo rico te espera</h2>
        </div>
        {children}
        <p className="mt-8 text-center text-[10px] text-[#a29a90]">
          Pedidos con anticipación · Disponibilidad por WhatsApp
        </p>
      </section>
    </main>
  );
}
