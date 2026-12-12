import "server-only";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function requireBusinessContext() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError) throw new Error("No se pudo validar la sesión.");
  if (!user) redirect("/login");

  const { data: membership, error: membershipError } = await supabase
    .from("business_members")
    .select("business_id, role")
    .eq("user_id", user.id)
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();

  if (membershipError) throw new Error("No se pudo validar el acceso al negocio.");
  if (!membership) redirect("/sin-acceso");
  if (!["owner", "admin"].includes(membership.role)) redirect("/sin-acceso");

  return {
    supabase,
    user,
    businessId: membership.business_id,
    role: membership.role,
  };
}

export function requireConfiguredSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) {
    throw new Error("Supabase no está configurado. Revisa las variables de entorno.");
  }
}
