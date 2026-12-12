import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import NewAdminPasswordForm from "./new-admin-password-form";
import { requireBusinessContext } from "@/lib/auth";

export default function NewAdminPasswordPage() {
  return (
    <Suspense fallback={<PasswordPageLoading />}>
      <NewAdminPasswordContent />
    </Suspense>
  );
}

async function NewAdminPasswordContent() {
  const { role } = await requireBusinessContext();
  if (role !== "admin") redirect("/panel");

  return (
    <main className="flex min-h-screen items-center justify-center bg-paper px-5 py-10">
      <section className="w-full max-w-md rounded-[24px] border border-line bg-surface p-6 shadow-sm sm:p-8">
        <Link href="/" className="serif text-xl text-[#714239]">DeliciasNegrita</Link>
        <p className="mt-7 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#9a8d7e]">Invitación de administradora</p>
        <h1 className="serif mt-2 text-3xl text-[#302822]">Crea tu contraseña</h1>
        <p className="mt-2 text-xs leading-5 text-[#89837a]">Elige una contraseña segura de al menos 12 caracteres para entrar al panel.</p>
        <NewAdminPasswordForm />
      </section>
    </main>
  );
}

function PasswordPageLoading() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-paper px-5">
      <p className="serif text-2xl text-[#714239]">Validando la invitación…</p>
    </main>
  );
}
