"use client";

import { useActionState } from "react";
import { completeInvitedAdminPassword } from "@/app/actions/panel";

export default function NewAdminPasswordForm() {
  const [state, action, pending] = useActionState(
    completeInvitedAdminPassword,
    {},
  );

  return (
    <form action={action} className="mt-6 space-y-4">
      <label className="block text-xs font-medium text-[#71685f]">
        Nueva contraseña
        <input
          required
          minLength={12}
          name="password"
          type="password"
          autoComplete="new-password"
          className="form-input mt-1.5"
        />
      </label>
      <label className="block text-xs font-medium text-[#71685f]">
        Repite la contraseña
        <input
          required
          minLength={12}
          name="confirm_password"
          type="password"
          autoComplete="new-password"
          className="form-input mt-1.5"
        />
      </label>
      {state.error && <p role="alert" className="text-xs text-[#a15f56]">{state.error}</p>}
      <button
        disabled={pending}
        className="h-11 w-full rounded-full bg-berry text-xs font-semibold text-white transition hover:bg-berry-dark disabled:opacity-60"
      >
        {pending ? "Guardando…" : "Guardar contraseña e ingresar"}
      </button>
    </form>
  );
}
