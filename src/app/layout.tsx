import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "DeliciasNegrita — Pastelería artesanal",
  description: "Costos, pedidos y producción en un solo lugar.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  );
}
