import { Suspense } from "react";
import PanelDashboard, {
  type PanelData,
} from "@/components/panel-dashboard";
import { requireBusinessContext } from "@/lib/auth";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export default function PanelPage() {
  return (
    <Suspense fallback={<PanelLoading />}>
      <PanelDataLoader />
    </Suspense>
  );
}

async function PanelDataLoader() {
  if (
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  ) {
    return (
      <main className="min-h-screen bg-paper p-6">
        <div className="mx-auto mt-20 max-w-lg rounded-2xl border border-[#e7c7b9] bg-[#fbf0e9] p-6 text-sm leading-6 text-[#845345]">
          Configura las variables de Supabase en `.env.local` para habilitar el panel privado.
        </div>
      </main>
    );
  }

  const { supabase, user, businessId, role } = await requireBusinessContext();
  const [
    businessResult,
    ingredientsResult,
    recipesResult,
    recipeLinesResult,
    productsResult,
    variantsResult,
    imagesResult,
    ordersResult,
    orderItemsResult,
    customersResult,
    paymentsResult,
  ] = await Promise.all([
    supabase.from("businesses").select("name, owner_name, whatsapp_phone, whatsapp_phone_number_id").eq("id", businessId).single(),
    supabase.from("ingredients").select("*").eq("business_id", businessId).order("name"),
    supabase.from("recipes").select("*").eq("business_id", businessId).eq("active", true).order("name"),
    supabase.from("recipe_ingredients").select("*").eq("business_id", businessId),
    supabase.from("products").select("*").eq("business_id", businessId).order("name"),
    supabase.from("product_variants").select("*").eq("business_id", businessId).order("name"),
    supabase.from("product_images").select("*").eq("business_id", businessId).order("sort_order"),
    supabase.from("orders").select("*").eq("business_id", businessId).order("delivery_at"),
    supabase.from("order_items").select("*").eq("business_id", businessId),
    supabase.from("customers").select("*").eq("business_id", businessId).order("name"),
    supabase.from("payments").select("*").eq("business_id", businessId).order("paid_at"),
  ]);

  const failures = [
    businessResult,
    ingredientsResult,
    recipesResult,
    recipeLinesResult,
    productsResult,
    variantsResult,
    imagesResult,
    ordersResult,
    orderItemsResult,
    customersResult,
    paymentsResult,
  ].filter((result) => result.error);
  if (failures.length > 0) {
    throw new Error(`No se pudieron cargar los datos del panel: ${failures[0].error?.message}`);
  }
  if (!businessResult.data) {
    throw new Error("No se encontró el negocio asociado a esta cuenta.");
  }

  let administrators: PanelData["administrators"] = [];
  let administratorError = "";
  const hasAdminServiceKey = Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY);
  const userManagementConfigured =
    hasAdminServiceKey && Boolean(process.env.NEXT_PUBLIC_SITE_URL);

  if (role === "owner" && hasAdminServiceKey) {
    const adminSupabase = createSupabaseAdminClient();
    const [membersResult, authUsersResult] = await Promise.all([
      adminSupabase
        .from("business_members")
        .select("user_id, role, created_at")
        .eq("business_id", businessId)
        .eq("role", "admin")
        .order("created_at", { ascending: true }),
      adminSupabase.auth.admin.listUsers({ page: 1, perPage: 1000 }),
    ]);

    if (membersResult.error || authUsersResult.error) {
      administratorError = "No se pudo cargar la lista de administradores. Revisa la migración de roles y la clave privada del servidor.";
    } else {
      const emailByUserId = new Map(
        authUsersResult.data.users.map((authUser) => [
          authUser.id,
          authUser.email ?? "Correo no disponible",
        ]),
      );
      administrators = membersResult.data.map((member) => ({
        id: member.user_id,
        email: emailByUserId.get(member.user_id) ?? "Correo no disponible",
        createdAt: member.created_at,
      }));
    }
  }

  const ingredientById = new Map(
    (ingredientsResult.data ?? []).map((ingredient) => [ingredient.id, ingredient]),
  );
  const recipes = (recipesResult.data ?? []).map((recipe) => ({
    id: recipe.id,
    name: recipe.name,
    yieldQuantity: Number(recipe.yield_quantity),
    yieldUnit: recipe.yield_unit,
    wasteRate: Number(recipe.waste_rate),
    extraCost: Number(recipe.extra_cost),
    targetMargin: Number(recipe.target_margin),
    ingredients: (recipeLinesResult.data ?? [])
      .filter((line) => line.recipe_id === recipe.id)
      .map((line) => {
        const ingredient = ingredientById.get(line.ingredient_id);
        return {
          id: line.ingredient_id,
          name: ingredient?.name ?? "Insumo eliminado",
          amount: Number(line.quantity_base),
          unit: ingredient?.base_unit ?? "un",
          packagePrice: Number(ingredient?.purchase_price ?? 0),
          packageQuantity: Number(ingredient?.package_quantity_base ?? 1),
        };
      }),
  }));
  const products: PanelData["products"] = (productsResult.data ?? []).map((product) => {
    const image = (imagesResult.data ?? []).find((item) => item.product_id === product.id);
    return {
      id: product.id,
      name: product.name,
      category: product.category,
      published: product.published,
      leadTimeHours: product.lead_time_hours,
      imageUrl: image
        ? supabase.storage.from("product-images").getPublicUrl(image.storage_path).data.publicUrl
        : null,
      variants: (variantsResult.data ?? [])
        .filter((variant) => variant.product_id === product.id && variant.active)
        .map((variant) => ({
          id: variant.id,
          name: variant.name,
          price: Number(variant.price),
          portions: variant.portion_estimate ?? "",
        })),
    };
  });
  const customerById = new Map(
    (customersResult.data ?? []).map((customer) => [customer.id, customer]),
  );
  const paymentsByOrder = new Map<string, number>();
  for (const payment of paymentsResult.data ?? []) {
    paymentsByOrder.set(
      payment.order_id,
      (paymentsByOrder.get(payment.order_id) ?? 0) + Number(payment.amount),
    );
  }

  const data: PanelData = {
    businessName: businessResult.data.name,
    ownerName: businessResult.data.owner_name,
    ownerEmail: user.email ?? "",
    whatsappPhone: businessResult.data.whatsapp_phone ?? "",
    whatsappPhoneNumberId: businessResult.data.whatsapp_phone_number_id ?? "",
    role,
    administrators,
    userManagementConfigured,
    administratorError,
    today: new Intl.DateTimeFormat("sv-SE", {
      timeZone: "America/Santiago",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date()),
    ingredients: (ingredientsResult.data ?? []).map((ingredient) => ({
      id: ingredient.id,
      name: ingredient.name,
      category: ingredient.category,
      price: Number(ingredient.purchase_price),
      packageQuantity: Number(ingredient.package_quantity_base),
      unit: ingredient.base_unit,
      updatedAt: ingredient.updated_at,
    })),
    recipes,
    products,
    orders: (ordersResult.data ?? []).map((order) => {
      const customer = customerById.get(order.customer_id ?? "");
      const paid = paymentsByOrder.get(order.id) ?? 0;
      return {
        id: order.id,
        customerName: customer?.name ?? "Cliente",
        phone: customer?.phone ?? "",
        product: (orderItemsResult.data ?? [])
          .filter((item) => item.order_id === order.id)
          .map((item) => `${item.product_name_snapshot}${item.detail ? ` · ${item.detail}` : ""}`)
          .join(" / ") || "Pedido de pastelería",
        date: order.delivery_at,
        status: order.status,
        channel: order.channel,
        fulfillment: order.fulfillment,
        total: Number(order.total),
        paid,
        balance: Math.max(0, Number(order.total) - paid),
      };
    }),
  };

  return <PanelDashboard data={data} />;
}

function PanelLoading() {
  return (
    <main className="min-h-screen bg-paper p-6">
      <div className="mx-auto mt-20 max-w-lg text-center">
        <p className="serif text-3xl text-[#714239]">DeliciasNegrita</p>
        <p className="mt-2 text-xs text-[#8f8980]">Validando el acceso al negocio…</p>
      </div>
    </main>
  );
}
