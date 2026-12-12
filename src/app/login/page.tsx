import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import LoginForm from "./login-form";

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#f7f5f0]" />}>
      <LoginCard />
    </Suspense>
  );
}

async function LoginCard() {
  await connection();
  const configured = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  );

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f7f5f0] px-5 py-10">
      <div className="w-full max-w-[410px] rounded-[26px] border border-line bg-surface p-6 shadow-[0_20px_70px_rgba(52,42,32,0.07)] sm:p-8">
        <Link href="/" className="inline-flex items-center gap-2.5">
          <span className="flex size-10 items-center justify-center rounded-[14px] bg-[#eee4d9] text-berry">
            <span className="serif text-[24px]">d</span>
          </span>
          <span className="serif text-[19px] text-[#302822]">DeliciasNegrita</span>
        </Link>
        <p className="mt-8 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#9a8d7e]">Espacio privado</p>
        <h1 className="serif mt-1 text-[31px] text-[#342c25]">Qué bueno verte.</h1>
        <p className="mt-2 text-xs leading-5 text-[#8b8379]">
          Ingresa para ver recetas, costos y pedidos de tu negocio.
        </p>
        <LoginForm configured={configured} />
        <Link href="/" className="mt-5 block text-center text-[11px] font-medium text-[#8a6a57] hover:text-berry">
          Volver al catálogo
        </Link>
      </div>
    </main>
  );
}
