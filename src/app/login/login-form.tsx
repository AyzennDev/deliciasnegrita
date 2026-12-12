"use client";

import { useActionState } from "react";
import { login, type LoginState } from "@/app/actions/auth";

const initialState: LoginState = {};

export default function LoginForm({ configured }: { configured: boolean }) {
  const [state, action, pending] = useActionState(login, initialState);

  return (
    <form action={action} className="mt-7 space-y-4">
      {!configured && (
        <div role="alert" className="rounded-xl border border-[#e7c7b9] bg-[#fbf0e9] p-3 text-xs leading-5 text-[#845345]">
          Falta configurar Supabase. Completa `.env.local` con las variables de `.env.example` y reinicia el servidor.
        </div>
      )}
      {state.error && (
        <div role="alert" className="rounded-xl border border-[#e7c7b9] bg-[#fbf0e9] p-3 text-xs text-[#845345]">
          {state.error}
        </div>
      )}
      <label className="block">
        <span className="mb-1.5 block text-xs font-medium text-[#71685f]">Correo</span>
        <input
          required
          type="email"
          name="email"
          autoComplete="email"
          placeholder="tu@pasteleria.cl"
          className="form-input"
        />
      </label>
      <label className="block">
        <span className="mb-1.5 block text-xs font-medium text-[#71685f]">Contraseña</span>
        <input
          required
          type="password"
          name="password"
          autoComplete="current-password"
          className="form-input"
        />
      </label>
      <button
        disabled={!configured || pending}
        className="flex h-11 w-full items-center justify-center rounded-full bg-berry text-xs font-semibold text-white transition hover:bg-berry-dark disabled:cursor-not-allowed disabled:opacity-50"
      >
        {pending ? "Ingresando…" : "Ingresar al panel"}
      </button>
      <p className="text-center text-[10px] leading-5 text-[#9a9187]">
        Acceso privado para Kim y administradoras invitadas. Los clientes pueden consultar el catálogo sin una cuenta.
      </p>
    </form>
  );
}
