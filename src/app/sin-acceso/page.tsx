import Link from "next/link";
import { logout } from "@/app/actions/auth";

export default function NoAccessPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-paper p-5">
      <div className="max-w-md rounded-[24px] border border-line bg-surface p-7 text-center">
        <h1 className="serif text-3xl text-[#342c25]">Tu cuenta aún no tiene acceso</h1>
        <p className="mt-3 text-sm leading-6 text-[#81796f]">
          Pide al administrador del negocio que te agregue como miembro.
        </p>
        <form action={logout} className="mt-5">
          <button className="text-xs font-semibold text-berry">Cerrar sesión</button>
        </form>
        <Link href="/" className="mt-3 block text-xs text-[#948b81]">Ir al catálogo</Link>
      </div>
    </main>
  );
}
