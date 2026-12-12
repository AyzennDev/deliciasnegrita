"use server";

import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type LoginState = { error?: string };

export async function login(
  _previousState: LoginState,
  formData: FormData,
): Promise<LoginState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");

  if (!email || !password || !email.includes("@")) {
    return { error: "Ingresa un correo y contraseña válidos." };
  }
  if (
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  ) {
    return { error: "Supabase no está configurado. Revisa las variables de entorno." };
  }

  const supabase = await createSupabaseServerClient(true);
  const { error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) return { error: "Correo o contraseña incorrectos." };

  redirect("/panel");
}

export async function logout() {
  const supabase = await createSupabaseServerClient(true);
  const { error } = await supabase.auth.signOut();
  if (error) throw new Error("No se pudo cerrar la sesión.");
  redirect("/login");
}
