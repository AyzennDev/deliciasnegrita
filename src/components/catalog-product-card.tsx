"use client";

import { useMemo, useState } from "react";
import { MessageCircle, Plus, Minus, Clock3 } from "lucide-react";

export type CatalogProduct = {
  id: string;
  name: string;
  category: string;
  description: string;
  leadTimeHours: number;
  whatsappPhone: string;
  variants: {
    id: string;
    name: string;
    portion_estimate: string | null;
    price: number;
  }[];
  image?: { url: string; alt: string } | undefined;
};

function money(value: number) {
  return new Intl.NumberFormat("es-CL", {
    style: "currency",
    currency: "CLP",
    maximumFractionDigits: 0,
  }).format(value);
}

function leadTimeLabel(hours: number) {
  if (hours === 0) return "Consultar disponibilidad";
  if (hours % 24 === 0) return `${hours / 24} días de anticipación`;
  return `${hours} h de anticipación`;
}

export default function CatalogProductCard({ product }: { product: CatalogProduct }) {
  const [variantId, setVariantId] = useState(product.variants[0]?.id ?? "");
  const [quantity, setQuantity] = useState(1);
  const [flavor, setFlavor] = useState("");
  const [date, setDate] = useState("");
  const selected = product.variants.find((variant) => variant.id === variantId);
  const message = useMemo(
    () =>
      [
        `Hola! Me interesa pedir ${product.name}.`,
        selected ? `Tamaño: ${selected.name}${selected.portion_estimate ? ` (${selected.portion_estimate})` : ""}` : "",
        `Cantidad: ${quantity}`,
        flavor ? `Sabor o relleno: ${flavor}` : "",
        date ? `Fecha tentativa: ${date}` : "",
        selected ? `Precio referencial: ${money(selected.price)}.` : "",
        "¿Tienen disponibilidad?",
      ]
        .filter(Boolean)
        .join("\n"),
    [date, flavor, product.name, quantity, selected],
  );
  const normalizedPhone = product.whatsappPhone.replace(/\D/g, "");
  const whatsappUrl = `https://wa.me/${normalizedPhone}?text=${encodeURIComponent(message)}`;

  return (
    <article className="overflow-hidden rounded-[20px] border border-[#e9e5dd] bg-[#fffefa]">
      <div
        className="h-[210px] bg-[#eee7dd] bg-cover bg-center"
        role="img"
        aria-label={product.image?.alt || product.name}
        style={product.image ? { backgroundImage: `url('${product.image.url}')` } : undefined}
      />
      <div className="p-5">
        <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-[#a48c78]">{product.category}</p>
        <h3 className="serif mt-1 text-[23px] text-[#382f29]">{product.name}</h3>
        <p className="mt-2 min-h-10 text-[11px] leading-5 text-[#898178]">{product.description}</p>
        {product.variants.length > 0 ? (
          <div className="mt-4 grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3">
            <label>
              <span className="mb-1.5 block text-[10px] text-[#81796f]">Tamaño</span>
              <select value={variantId} onChange={(event) => setVariantId(event.target.value)} className="form-input">
                {product.variants.map((variant) => (
                  <option key={variant.id} value={variant.id}>
                    {variant.name}{variant.portion_estimate ? ` · ${variant.portion_estimate}` : ""}
                  </option>
                ))}
              </select>
            </label>
            <div className="pb-2 text-right">
              <span className="text-[9px] text-[#9a9187]">Desde</span>
              <p className="text-sm font-semibold text-[#714239]">{money(selected?.price ?? 0)}</p>
            </div>
          </div>
        ) : (
          <p className="mt-4 text-xs text-[#9a5c4b]">Consulta tamaños y precio por WhatsApp.</p>
        )}
        <div className="mt-3 grid grid-cols-2 gap-3">
          <label>
            <span className="mb-1.5 block text-[10px] text-[#81796f]">Cantidad</span>
            <span className="flex h-10 items-center justify-between rounded-xl border border-[#e8e3da] px-2">
              <button type="button" aria-label="Restar cantidad" onClick={() => setQuantity((value) => Math.max(1, value - 1))} className="flex size-7 items-center justify-center rounded-full bg-[#f4f1eb] text-[#776c60]"><Minus size={13} /></button>
              <span className="text-xs font-semibold">{quantity}</span>
              <button type="button" aria-label="Sumar cantidad" onClick={() => setQuantity((value) => value + 1)} className="flex size-7 items-center justify-center rounded-full bg-[#f4f1eb] text-[#776c60]"><Plus size={13} /></button>
            </span>
          </label>
          <label>
            <span className="mb-1.5 block text-[10px] text-[#81796f]">Fecha tentativa</span>
            <input type="date" value={date} onChange={(event) => setDate(event.target.value)} className="form-input" />
          </label>
        </div>
        <label className="mt-3 block">
          <span className="mb-1.5 block text-[10px] text-[#81796f]">Sabor o nota especial (opcional)</span>
          <input value={flavor} onChange={(event) => setFlavor(event.target.value)} placeholder="Ej. Manjar y frambuesa" className="form-input" />
        </label>
        <div className="mt-3 flex items-center gap-1.5 text-[10px] text-[#938b80]">
          <Clock3 size={12} /> {leadTimeLabel(product.leadTimeHours)}
        </div>
        <a
          href={whatsappUrl}
          target="_blank"
          rel="noreferrer"
          className="mt-4 flex h-10 w-full items-center justify-center gap-2 rounded-full bg-[#6b8061] text-xs font-semibold text-white transition hover:bg-[#596f50]"
        >
          <MessageCircle size={15} /> Consultar por WhatsApp
        </a>
        <p className="mt-2 text-center text-[9px] text-[#a39b91]">La disponibilidad se confirma en el chat.</p>
      </div>
    </article>
  );
}
