"use client";

import { useEffect } from "react";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Error al cargar DeliciasNegrita:", error);
  }, [error]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-paper p-5">
      <section className="max-w-md rounded-[24px] border border-line bg-surface p-7 text-center">
        <h1 className="serif text-3xl text-[#342c25]">No pudimos cargar esta vista.</h1>
        <p className="mt-3 text-xs leading-5 text-[#81796f]">
          Revisa tu conexión y la configuración de Supabase. Si el problema continúa, contacta al administrador.
        </p>
        <button
          onClick={reset}
          className="mt-5 rounded-full bg-berry px-5 py-3 text-xs font-semibold text-white hover:bg-berry-dark"
        >
          Intentar de nuevo
        </button>
      </section>
    </main>
  );
}
