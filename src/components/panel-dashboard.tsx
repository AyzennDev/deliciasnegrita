"use client";

import {
  CalendarDays,
  ChefHat,
  CircleDollarSign,
  ImagePlus,
  LogOut,
  Package,
  Settings,
  Plus,
  ShoppingBag,
  WalletCards,
} from "lucide-react";
import Link from "next/link";
import Image from "next/image";
import { useActionState, useEffect, useRef, useState } from "react";
import { logout } from "@/app/actions/auth";
import {
  type AccountActionState,
  advanceOrder,
  confirmQuote,
  createIngredient,
  createOrder,
  createProduct,
  createRecipe,
  inviteBusinessAdmin,
  registerPayment,
  removeBusinessAdmin,
  updateOwnerEmail,
  updateOwnerPassword,
  updateBusinessSettings,
  updateIngredientPrice,
} from "@/app/actions/panel";

type PanelIngredient = {
  id: string;
  name: string;
  category: string;
  price: number;
  packageQuantity: number;
  unit: string;
  updatedAt: string;
};

type PanelRecipe = {
  id: string;
  name: string;
  yieldQuantity: number;
  yieldUnit: string;
  wasteRate: number;
  extraCost: number;
  targetMargin: number;
  ingredients: {
    id: string;
    name: string;
    amount: number;
    unit: string;
    packagePrice: number;
    packageQuantity: number;
  }[];
};

type PanelProduct = {
  id: string;
  name: string;
  category: string;
  published: boolean;
  leadTimeHours: number;
  imageUrl: string | null;
  variants: { id: string; name: string; price: number; portions: string }[];
};

type PanelOrder = {
  id: string;
  customerName: string;
  phone: string;
  product: string;
  date: string | null;
  status: string;
  channel: string;
  fulfillment: string;
  total: number;
  paid: number;
  balance: number;
};

type PanelAdministrator = {
  id: string;
  email: string;
  createdAt: string;
};

export type PanelData = {
  businessName: string;
  ownerName: string;
  ownerEmail: string;
  whatsappPhone: string;
  whatsappPhoneNumberId: string;
  role: string;
  administrators: PanelAdministrator[];
  userManagementConfigured: boolean;
  administratorError: string;
  today: string;
  ingredients: PanelIngredient[];
  recipes: PanelRecipe[];
  products: PanelProduct[];
  orders: PanelOrder[];
};

type Section = "Resumen" | "Escandallo" | "Pedidos" | "Catálogo" | "Cuenta";
const sections: { name: Section; icon: typeof CalendarDays }[] = [
  { name: "Resumen", icon: CalendarDays },
  { name: "Escandallo", icon: ChefHat },
  { name: "Pedidos", icon: WalletCards },
  { name: "Catálogo", icon: ShoppingBag },
  { name: "Cuenta", icon: Settings },
];

function money(value: number) {
  return new Intl.NumberFormat("es-CL", {
    style: "currency",
    currency: "CLP",
    maximumFractionDigits: 0,
  }).format(value);
}

function dateLabel(value: string | null) {
  if (!value) return "Fecha por coordinar";
  return new Intl.DateTimeFormat("es-CL", {
    timeZone: "America/Santiago",
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

function statusClass(status: string) {
  if (status === "Entregado") return "bg-[#efeee9] text-[#7b796e]";
  if (status === "Listo") return "bg-[#e9efec] text-[#557665]";
  if (status === "En producción") return "bg-[#f6e9df] text-[#a35f3f]";
  if (status === "Confirmado") return "bg-[#edf0e9] text-[#617254]";
  if (status === "Cancelado") return "bg-[#f4e9e7] text-[#a15f56]";
  return "bg-[#f4efe6] text-[#92734b]";
}

function costPerUnit(line: PanelRecipe["ingredients"][number]) {
  if (line.packageQuantity <= 0) return 0;
  return line.packagePrice / line.packageQuantity;
}

function recipeBatchCost(recipe: PanelRecipe) {
  const ingredientCost = recipe.ingredients.reduce(
    (total, line) => total + line.amount * costPerUnit(line),
    0,
  );
  return ingredientCost / (1 - recipe.wasteRate) + recipe.extraCost;
}

function recipeUnitCost(recipe: PanelRecipe) {
  return recipeBatchCost(recipe) / recipe.yieldQuantity;
}

function suggestedPrice(recipe: PanelRecipe) {
  return recipeUnitCost(recipe) / (1 - recipe.targetMargin);
}

export default function PanelDashboard({ data }: { data: PanelData }) {
  const [section, setSection] = useState<Section>("Resumen");
  const liveOrders = data.orders.filter(
    (order) => !["Entregado", "Cancelado"].includes(order.status),
  );
  const totalBalance = liveOrders.reduce((sum, order) => sum + order.balance, 0);
  const todaysOrders = liveOrders.filter(
    (order) =>
      order.date !== null &&
      new Intl.DateTimeFormat("sv-SE", {
        timeZone: "America/Santiago",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(new Date(order.date)) === data.today,
  );

  return (
    <main className="min-h-screen bg-paper pb-24 lg:pb-10">
      <header className="sticky top-0 z-20 border-b border-line bg-[#f7f5f0]/95 backdrop-blur-md">
        <div className="mx-auto flex h-[68px] max-w-[1440px] items-center justify-between px-5 sm:px-8">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex size-9 items-center justify-center rounded-[13px] bg-[#eee4d9] text-berry">
              <span className="serif text-[23px]">d</span>
            </span>
            <span>
              <span className="serif block text-[16px] leading-5 text-[#302822]">DeliciasNegrita</span>
              <span className="text-[9px] text-[#958b7e]">{data.businessName}</span>
            </span>
          </Link>
          <div className="flex items-center gap-3">
            <span className="hidden text-right sm:block">
              <span className="block text-[11px] font-medium text-[#51483f]">{data.ownerName}</span>
            <span className="block text-[9px] text-[#9b9389]">{data.role === "owner" ? "Dueña" : "Administradora"}</span>
            </span>
            <form action={logout}>
              <button aria-label="Cerrar sesión" title="Cerrar sesión" className="flex size-9 items-center justify-center rounded-full border border-[#e4ded5] text-[#82796f] transition hover:bg-[#eee9e1]">
                <LogOut size={15} />
              </button>
            </form>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-[1440px] px-5 pt-7 sm:px-8 sm:pt-9">
        <div className="mb-7 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#9a8d7e]">Panel privado · datos protegidos</p>
            <h1 className="serif text-[34px] leading-none text-[#302822] sm:text-[40px]">
              {section === "Resumen" ? "Tu cocina, en orden." : section}
            </h1>
            <p className="mt-3 text-xs text-[#89837a]">
              {section === "Resumen"
                ? "Pedidos, costos y productos de tu negocio en un solo lugar."
                : "Cambios guardados de forma segura en tu cuenta."}
            </p>
          </div>
          <div className="hidden items-center gap-1 rounded-full bg-[#eeebe4] p-1 sm:flex">
            {sections.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.name}
                  onClick={() => setSection(item.name)}
                  className={`flex items-center gap-2 rounded-full px-3 py-2 text-[10px] transition ${
                    section === item.name
                      ? "bg-white font-semibold text-[#4c4037] shadow-sm"
                      : "text-[#81796f] hover:text-[#4c4037]"
                  }`}
                >
                  <Icon size={13} /> {item.name}
                </button>
              );
            })}
          </div>
        </div>

        {section === "Resumen" && (
          <SummarySection
            data={data}
            liveOrderCount={liveOrders.length}
            pendingBalance={totalBalance}
            todaysOrders={todaysOrders}
            onNavigate={setSection}
          />
        )}
        {section === "Escandallo" && (
          <CostSection ingredients={data.ingredients} recipes={data.recipes} />
        )}
        {section === "Pedidos" && (
          <OrdersSection orders={data.orders} today={data.today} />
        )}
        {section === "Catálogo" && (
          <ProductsSection products={data.products} />
        )}
        {section === "Cuenta" && (
          <AccountSection
            email={data.ownerEmail}
            whatsappPhone={data.whatsappPhone}
            whatsappPhoneNumberId={data.whatsappPhoneNumberId}
            administrators={data.administrators}
            canManageUsers={data.role === "owner"}
            userManagementConfigured={data.userManagementConfigured}
            administratorError={data.administratorError}
          />
        )}
      </div>

      <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-line bg-[#fffefa]/95 px-2 pb-[max(env(safe-area-inset-bottom),8px)] pt-2 backdrop-blur-lg sm:hidden">
        {sections.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.name}
              onClick={() => setSection(item.name)}
              className={`flex min-h-[48px] flex-col items-center justify-center gap-1 text-[10px] ${
                section === item.name ? "font-semibold text-berry" : "text-[#958e84]"
              }`}
            >
              <Icon size={19} /> {item.name}
            </button>
          );
        })}
      </nav>
    </main>
  );
}

function SummarySection({
  data,
  liveOrderCount,
  pendingBalance,
  todaysOrders,
  onNavigate,
}: {
  data: PanelData;
  liveOrderCount: number;
  pendingBalance: number;
  todaysOrders: PanelOrder[];
  onNavigate: (section: Section) => void;
}) {
  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Metric icon={CalendarDays} label="Pedidos activos" value={String(liveOrderCount)} note="Por preparar o entregar" />
        <Metric icon={WalletCards} label="Por cobrar" value={money(pendingBalance)} note="Saldo de pedidos activos" />
        <Metric icon={Package} label="Insumos" value={String(data.ingredients.length)} note="Costos registrados" />
        <Metric icon={CircleDollarSign} label="Recetas" value={String(data.recipes.length)} note="Con costo actualizado" />
      </div>
      <div className="mt-5 grid gap-5 xl:grid-cols-[1.3fr_0.7fr]">
        <section className="rounded-[20px] border border-line bg-surface p-5 sm:p-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="serif text-[23px] text-[#342c25]">Entregas de hoy</h2>
              <p className="mt-1 text-[11px] text-[#938d84]">{todaysOrders.length} pedidos para coordinar</p>
            </div>
            <button onClick={() => onNavigate("Pedidos")} className="text-xs font-semibold text-berry">Ver pedidos →</button>
          </div>
          {todaysOrders.length ? (
            <div className="mt-4 divide-y divide-[#f0ede7]">
              {todaysOrders.map((order) => <OrderLine key={order.id} order={order} />)}
            </div>
          ) : (
            <EmptyState title="Día despejado" text="No tienes entregas agendadas para hoy." />
          )}
        </section>
        <section className="rounded-[20px] border border-line bg-surface p-5 sm:p-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="serif text-[23px] text-[#342c25]">Accesos rápidos</h2>
              <p className="mt-1 text-[11px] text-[#938d84]">Tareas frecuentes</p>
            </div>
            <Plus size={17} className="text-[#9b6b55]" />
          </div>
          <div className="mt-4 grid gap-2">
            {[
              ["Nuevo pedido", "Pedidos"],
              ["Actualizar costo de insumo", "Escandallo"],
              ["Publicar producto", "Catálogo"],
            ].map(([label, target]) => (
              <button
                key={label}
                onClick={() => onNavigate(target as Section)}
                className="flex items-center justify-between rounded-xl bg-[#f6f3ed] px-4 py-3 text-left text-xs font-medium text-[#5b5148] transition hover:bg-[#eee8df]"
              >
                {label}<span className="text-[#a77a64]">→</span>
              </button>
            ))}
          </div>
        </section>
      </div>
    </>
  );
}

function Metric({
  icon: Icon,
  label,
  value,
  note,
}: {
  icon: typeof CalendarDays;
  label: string;
  value: string;
  note: string;
}) {
  return (
    <div className="rounded-[18px] border border-line bg-surface p-4 sm:p-[18px]">
      <div className="flex items-center justify-between">
        <span className="text-[11px] text-[#89837a]">{label}</span>
        <span className="flex size-8 items-center justify-center rounded-[11px] bg-[#f3e9e3] text-[#955b49]"><Icon size={16} /></span>
      </div>
      <p className="mt-3 text-[24px] font-semibold tracking-[-0.06em] text-[#302822]">{value}</p>
      <p className="mt-1 text-[10px] text-[#aaa399]">{note}</p>
    </div>
  );
}

function CostSection({
  ingredients,
  recipes,
}: {
  ingredients: PanelIngredient[];
  recipes: PanelRecipe[];
}) {
  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1.3fr)_minmax(300px,0.7fr)]">
      <section className="rounded-[20px] border border-line bg-surface p-5 sm:p-6">
        <div>
          <h2 className="serif text-[24px] text-[#342c25]">Insumos y costos</h2>
          <p className="mt-1 text-xs text-[#938d84]">Edita el precio del formato; el costo de receta se recalcula al recargar.</p>
        </div>
        <form action={createIngredient} className="mt-5 grid gap-2 rounded-2xl bg-[#f7f5f0] p-3 sm:grid-cols-2 xl:grid-cols-6">
          <input required name="name" placeholder="Nombre del insumo" className="form-input xl:col-span-2" />
          <input name="category" placeholder="Categoría" className="form-input" />
          <input required min="0" step="1" type="number" name="purchase_price" placeholder="Precio $" className="form-input" />
          <input required min="0.001" step="any" type="number" name="package_quantity_base" placeholder="Cantidad" className="form-input" />
          <select name="base_unit" className="form-input">
            <option value="g">g</option><option value="ml">ml</option><option value="un">un</option>
          </select>
          <button className="flex h-10 items-center justify-center gap-1.5 rounded-xl bg-berry text-xs font-semibold text-white transition hover:bg-berry-dark sm:col-span-2 xl:col-span-6">
            <Plus size={14} /> Guardar insumo
          </button>
        </form>
        <div className="mt-4 space-y-2">
          {ingredients.map((ingredient) => (
            <div key={ingredient.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-[#efebe5] p-3">
              <div className="min-w-[140px] flex-1">
                <p className="text-xs font-semibold text-[#51483f]">{ingredient.name}</p>
                <p className="mt-1 text-[10px] text-[#9a9187]">
                  {ingredient.category} · {ingredient.packageQuantity} {ingredient.unit}
                </p>
              </div>
              <form action={updateIngredientPrice} className="flex items-center gap-2">
                <input type="hidden" name="id" value={ingredient.id} />
                <span className="text-[10px] text-[#91897f]">$</span>
                <input
                  aria-label={`Precio de compra ${ingredient.name}`}
                  required min="0" step="1" type="number" name="purchase_price"
                  defaultValue={ingredient.price}
                  className="form-input w-[110px] text-right"
                />
                <button className="rounded-full bg-[#f1ece5] px-3 py-2 text-[10px] font-semibold text-[#75483d] hover:bg-[#e9ddd2]">Guardar</button>
              </form>
              <p className="w-full text-right text-[10px] text-[#a39b91]">
                {money(ingredient.price / ingredient.packageQuantity)} / {ingredient.unit}
              </p>
            </div>
          ))}
          {ingredients.length === 0 && <EmptyState title="Aún no hay insumos" text="Registra harina, chocolate, empaques y otros formatos de compra." />}
        </div>
      </section>

      <div className="space-y-5">
        <RecipeList recipes={recipes} />
        <RecipeForm ingredients={ingredients} />
      </div>
    </div>
  );
}

function RecipeList({ recipes }: { recipes: PanelRecipe[] }) {
  return (
    <section className="rounded-[20px] border border-line bg-surface p-5 sm:p-6">
      <h2 className="serif text-[23px] text-[#342c25]">Costo por receta</h2>
      <p className="mt-1 text-[11px] text-[#938d84]">Se calcula con el precio actual de cada insumo.</p>
      <div className="mt-4 space-y-3">
        {recipes.map((recipe) => {
          const batchCost = recipeBatchCost(recipe);
          const unitCost = recipeUnitCost(recipe);
          const price = suggestedPrice(recipe);
          return (
            <article key={recipe.id} className="rounded-2xl bg-[#f7f5f0] p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-xs font-semibold text-[#51483f]">{recipe.name}</h3>
                  <p className="mt-1 text-[10px] text-[#9a9187]">Rinde {recipe.yieldQuantity} {recipe.yieldUnit}</p>
                </div>
                <span className="rounded-full bg-[#edf1e9] px-2 py-1 text-[9px] font-medium text-[#63795c]">
                  {Math.round(recipe.targetMargin * 100)}% margen
                </span>
              </div>
              <div className="mt-3 grid grid-cols-3 gap-2 border-t border-[#eae5dc] pt-3">
                <CostValue label="Lote" value={money(batchCost)} />
                <CostValue label="Unidad" value={money(unitCost)} />
                <CostValue label="Sugerido" value={money(price)} />
              </div>
              {recipe.ingredients.length === 0 && (
                <p className="mt-3 text-[10px] text-[#a35f3f]">Agrega insumos para completar el cálculo.</p>
              )}
            </article>
          );
        })}
        {recipes.length === 0 && <EmptyState title="Crea tu primera receta" text="Vincula insumos y rendimiento para calcular el costo unitario." />}
      </div>
    </section>
  );
}

function CostValue({ label, value }: { label: string; value: string }) {
  return <div><p className="text-[9px] text-[#9a9187]">{label}</p><p className="mt-1 text-[10px] font-semibold text-[#51483f]">{value}</p></div>;
}

function RecipeForm({ ingredients }: { ingredients: PanelIngredient[] }) {
  const [lines, setLines] = useState([{ key: 0 }]);
  return (
    <section className="rounded-[20px] border border-line bg-surface p-5 sm:p-6">
      <h2 className="serif text-[23px] text-[#342c25]">Nueva receta</h2>
      <form action={createRecipe} className="mt-4 space-y-3">
        <input required name="name" placeholder="Nombre de la receta" className="form-input" />
        <div className="grid grid-cols-2 gap-2">
          <input required type="number" min="0.001" step="any" name="yield_quantity" placeholder="Rendimiento" className="form-input" />
          <input required name="yield_unit" placeholder="porciones, tortas…" className="form-input" />
        </div>
        {lines.map((line) => (
          <div key={line.key} className="grid grid-cols-[minmax(0,1fr)_90px] gap-2">
            <select required name="ingredient_id" className="form-input" defaultValue="">
              <option value="" disabled>Elige un insumo</option>
              {ingredients.map((ingredient) => (
                <option key={ingredient.id} value={ingredient.id}>{ingredient.name} ({ingredient.unit})</option>
              ))}
            </select>
            <input required type="number" min="0.001" step="any" name="quantity_base" placeholder="Cantidad" className="form-input" />
          </div>
        ))}
        <button type="button" onClick={() => setLines((items) => [...items, { key: items.length }])} className="text-[10px] font-semibold text-berry">
          + Agregar ingrediente
        </button>
        <div className="grid grid-cols-3 gap-2">
          <label className="text-[9px] text-[#8d857b]">Margen %<input required type="number" min="0" max="99.99" step="0.1" name="target_margin" defaultValue="65" className="form-input mt-1" /></label>
          <label className="text-[9px] text-[#8d857b]">Merma %<input type="number" min="0" max="99.99" step="0.1" name="waste_rate" defaultValue="0" className="form-input mt-1" /></label>
          <label className="text-[9px] text-[#8d857b]">Extra lote $<input type="number" min="0" step="1" name="extra_cost" defaultValue="0" className="form-input mt-1" /></label>
        </div>
        <button disabled={ingredients.length === 0} className="flex h-10 w-full items-center justify-center rounded-full bg-berry text-xs font-semibold text-white hover:bg-berry-dark disabled:opacity-50">
          Guardar receta
        </button>
      </form>
    </section>
  );
}

function OrdersSection({ orders, today }: { orders: PanelOrder[]; today: string }) {
  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1.1fr)_minmax(300px,0.9fr)]">
      <section className="rounded-[20px] border border-line bg-surface p-5 sm:p-6">
        <h2 className="serif text-[24px] text-[#342c25]">Agenda de pedidos</h2>
        <p className="mt-1 text-xs text-[#938d84]">Fechas, estados y saldos consultados desde la base de datos.</p>
        <div className="mt-4 space-y-3">
          {orders.map((order) => (
            <article key={order.id} className="rounded-2xl border border-[#efebe5] p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-[#51483f]">{order.customerName} · {order.product}</p>
                  <p className="mt-1 text-[10px] text-[#928a80]">{dateLabel(order.date)} · {order.fulfillment} · {order.channel}</p>
                </div>
                <span className={`rounded-full px-2.5 py-1 text-[9px] font-medium ${statusClass(order.status)}`}>{order.status}</span>
              </div>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#f0ede7] pt-3">
                <p className="text-[10px] text-[#81796f]">Total <b className="text-[#51483f]">{money(order.total)}</b> · Abonado <b className="text-[#51483f]">{money(order.paid)}</b> · Saldo <b className="text-[#a06b49]">{money(order.balance)}</b></p>
                <div className="flex gap-2">
                  {order.status === "Cotización" && <ConfirmQuoteForm order={order} today={today} />}
                  {order.balance > 0 && !["Cotización", "Cancelado", "Entregado"].includes(order.status) && <PaymentForm orderId={order.id} />}
                  {["Confirmado", "En producción", "Listo"].includes(order.status) && <AdvanceForm order={order} />}
                </div>
              </div>
            </article>
          ))}
          {orders.length === 0 && <EmptyState title="Aún no hay pedidos" text="Registra los que llegan por WhatsApp, Instagram o el catálogo." />}
        </div>
      </section>

      <section className="rounded-[20px] border border-line bg-surface p-5 sm:p-6">
        <h2 className="serif text-[24px] text-[#342c25]">Registrar pedido</h2>
        <p className="mt-1 text-xs text-[#938d84]">El pedido y su primer abono se guardan en una sola operación.</p>
        <form action={createOrder} className="mt-4 space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <input required name="customer_name" placeholder="Nombre cliente" className="form-input" />
            <input name="phone" type="tel" placeholder="Teléfono" className="form-input" />
          </div>
          <input required name="product_name" placeholder="Producto, sabor y tamaño" className="form-input" />
          <input name="detail" placeholder="Dedicatoria o nota especial" className="form-input" />
          <div className="grid grid-cols-2 gap-2">
            <label className="text-[9px] text-[#8d857b]">Fecha<input required name="delivery_date" type="date" defaultValue={today} className="form-input mt-1" /></label>
            <label className="text-[9px] text-[#8d857b]">Hora<input required name="delivery_time" type="time" defaultValue="16:00" className="form-input mt-1" /></label>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <select name="channel" className="form-input"><option>WhatsApp</option><option>Instagram</option><option>Catálogo web</option></select>
            <select name="fulfillment" className="form-input"><option>Retiro</option><option>Despacho</option></select>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <label className="text-[9px] text-[#8d857b]">Total CLP<input required name="total" type="number" min="0" step="1" defaultValue="0" className="form-input mt-1" /></label>
            <label className="text-[9px] text-[#8d857b]">Abono CLP<input name="paid" type="number" min="0" step="1" defaultValue="0" className="form-input mt-1" /></label>
          </div>
          <button className="flex h-10 w-full items-center justify-center rounded-full bg-berry text-xs font-semibold text-white transition hover:bg-berry-dark">Guardar pedido</button>
        </form>
      </section>
    </div>
  );
}

function PaymentForm({ orderId }: { orderId: string }) {
  return (
    <form action={registerPayment} className="flex items-center gap-1">
      <input type="hidden" name="order_id" value={orderId} />
      <input required name="amount" type="number" min="1" step="1" placeholder="Abono $" className="form-input h-8 w-[85px] px-2 text-[10px]" />
      <button className="rounded-full bg-[#f1ece5] px-2.5 py-2 text-[9px] font-semibold text-[#75483d]">Abonar</button>
    </form>
  );
}

function ConfirmQuoteForm({ order, today }: { order: PanelOrder; today: string }) {
  return (
    <details className="w-full">
      <summary className="cursor-pointer rounded-full bg-[#f1ece5] px-3 py-2 text-center text-[9px] font-semibold text-[#75483d]">
        Completar y confirmar cotización
      </summary>
      <form action={confirmQuote} className="mt-3 grid gap-2 rounded-xl bg-[#f7f5f0] p-3 sm:grid-cols-2">
        <input type="hidden" name="order_id" value={order.id} />
        <label className="text-[9px] text-[#8d857b]">Fecha<input required name="delivery_date" type="date" defaultValue={today} className="form-input mt-1" /></label>
        <label className="text-[9px] text-[#8d857b]">Hora<input required name="delivery_time" type="time" defaultValue="16:00" className="form-input mt-1" /></label>
        <label className="text-[9px] text-[#8d857b]">Total CLP<input required name="total" type="number" min="0" step="1" defaultValue="0" className="form-input mt-1" /></label>
        <label className="text-[9px] text-[#8d857b]">Abono CLP<input name="paid" type="number" min="0" step="1" defaultValue="0" className="form-input mt-1" /></label>
        <select name="fulfillment" className="form-input sm:col-span-2"><option>Retiro</option><option>Despacho</option></select>
        <button className="h-9 rounded-full bg-berry text-[10px] font-semibold text-white sm:col-span-2">Confirmar pedido</button>
      </form>
    </details>
  );
}

function AdvanceForm({ order }: { order: PanelOrder }) {
  const nextStatus: Record<string, string> = {
    Confirmado: "En producción",
    "En producción": "Listo",
    Listo: "Entregado",
  };
  return (
    <form action={advanceOrder}>
      <input type="hidden" name="id" value={order.id} />
      <input type="hidden" name="status" value={nextStatus[order.status]} />
      <button className="rounded-full bg-[#f1ece5] px-2.5 py-2 text-[9px] font-semibold text-[#75483d]">
        → {nextStatus[order.status]}
      </button>
    </form>
  );
}

function OrderLine({ order }: { order: PanelOrder }) {
  return (
    <div className="flex items-center gap-3 py-3">
      <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[#f1e8df] text-[10px] font-semibold text-[#916956]">
        {order.customerName.split(" ").slice(0, 2).map((part) => part[0]).join("").toUpperCase()}
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-xs font-semibold text-[#403931]">{order.customerName} · {order.product}</p>
        <p className="mt-1 text-[10px] text-[#8c857b]">{dateLabel(order.date)}</p>
      </div>
      <span className={`rounded-full px-2 py-1 text-[9px] font-medium ${statusClass(order.status)}`}>{order.status}</span>
    </div>
  );
}

function ProductsSection({
  products,
}: {
  products: PanelProduct[];
}) {
  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(320px,0.8fr)]">
      <section className="rounded-[20px] border border-line bg-surface p-5 sm:p-6">
        <h2 className="serif text-[24px] text-[#342c25]">Productos publicados</h2>
        <p className="mt-1 text-xs text-[#938d84]">Los productos publicados aparecen en el catálogo público.</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {products.map((product) => (
            <article key={product.id} className="overflow-hidden rounded-2xl border border-[#efebe5]">
              {product.imageUrl ? (
                <div className="h-32 bg-cover bg-center" style={{ backgroundImage: `url('${product.imageUrl}')` }} />
              ) : (
                <div className="flex h-32 items-center justify-center bg-[#f3eee6] text-[#a77a64]"><ShoppingBag size={24} /></div>
              )}
              <div className="p-3.5">
                <div className="flex justify-between gap-2">
                  <h3 className="truncate text-xs font-semibold text-[#51483f]">{product.name}</h3>
                  <span className={`text-[9px] ${product.published ? "text-[#63795c]" : "text-[#a35f3f]"}`}>{product.published ? "Publicado" : "Oculto"}</span>
                </div>
                <p className="mt-1 text-[10px] text-[#938b80]">{product.category} · {product.leadTimeHours} h anticipación</p>
                {product.variants.map((variant) => <p key={variant.id} className="mt-2 text-[10px] text-[#75483d]">{variant.name} · {variant.portions} · {money(variant.price)}</p>)}
              </div>
            </article>
          ))}
          {products.length === 0 && <EmptyState title="La vitrina aún está vacía" text="Agrega un producto y se publicará en el catálogo." />}
        </div>
      </section>
      <section className="rounded-[20px] border border-line bg-surface p-5 sm:p-6">
        <h2 className="serif text-[24px] text-[#342c25]">Publicar producto</h2>
        <p className="mt-1 text-xs text-[#938d84]">La foto se valida en servidor y se guarda en Storage.</p>
        <form action={createProduct} className="mt-4 space-y-3">
          <input required name="name" placeholder="Nombre (ej. Torta frambuesa)" className="form-input" />
          <div className="grid grid-cols-2 gap-2">
            <input required name="category" placeholder="Categoría" className="form-input" />
            <input required name="lead_time_hours" type="number" min="0" max="8760" step="1" defaultValue="48" placeholder="Anticipación (h)" className="form-input" />
          </div>
          <textarea name="description" rows={3} placeholder="Descripción breve" className="form-input resize-y" />
          <div className="grid grid-cols-2 gap-2">
            <input required name="variant_name" placeholder="Tamaño (ej. 20 cm)" className="form-input" />
            <input required name="portion_estimate" placeholder="Porciones (ej. 10–12)" className="form-input" />
          </div>
          <label className="block text-[10px] text-[#81796f]">Precio CLP<input required name="price" type="number" min="0" step="1" className="form-input mt-1" /></label>
          <ProductPhotoPicker />
          <button className="flex h-10 w-full items-center justify-center rounded-full bg-berry text-xs font-semibold text-white transition hover:bg-berry-dark">Publicar en catálogo</button>
        </form>
      </section>
    </div>
  );
}

function ProductPhotoPicker() {
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [error, setError] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") setPreviewUrl(reader.result);
    };
    reader.onerror = () => setError("No se pudo mostrar la vista previa de la imagen.");
    reader.readAsDataURL(file);
    return () => {
      reader.onload = null;
      reader.onerror = null;
      if (reader.readyState === FileReader.LOADING) reader.abort();
    };
  }, [file]);

  function chooseFile(event: React.ChangeEvent<HTMLInputElement>) {
    const selected = event.currentTarget.files?.[0] ?? null;
    setError("");
    setPreviewUrl(null);

    if (
      selected &&
      !["image/jpeg", "image/png", "image/webp"].includes(selected.type)
    ) {
      setError("Elige una imagen JPG, PNG o WebP.");
      event.currentTarget.value = "";
      setFile(null);
      return;
    }
    if (selected && selected.size > 5 * 1024 * 1024) {
      setError("La imagen debe pesar 5 MB o menos.");
      event.currentTarget.value = "";
      setFile(null);
      return;
    }

    setFile(selected);
  }

  function removeFile() {
    if (inputRef.current) inputRef.current.value = "";
    setFile(null);
    setPreviewUrl(null);
    setError("");
  }

  return (
    <div>
      <p className="mb-1.5 text-[10px] font-medium text-[#81796f]">Foto del producto · opcional</p>
      <input
        ref={inputRef}
        id="product-image"
        name="image"
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={chooseFile}
        className="peer sr-only"
      />
      <label
        htmlFor="product-image"
        className="flex min-h-32 cursor-pointer items-center gap-4 rounded-2xl border border-dashed border-[#d9cfc2] bg-[#faf8f4] p-3 transition hover:border-[#a87862] hover:bg-[#f7f1e9] peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[#75483d]"
      >
        {previewUrl ? (
          <Image
            src={previewUrl}
            alt="Vista previa de la foto del producto"
            width={96}
            height={96}
            unoptimized
            className="size-24 shrink-0 rounded-xl object-cover"
          />
        ) : (
          <span className="flex size-24 shrink-0 items-center justify-center rounded-xl bg-[#eee6dc] text-[#916956]">
            <ImagePlus size={27} strokeWidth={1.6} />
          </span>
        )}
        <span className="min-w-0">
          <span className="block text-xs font-semibold text-[#51483f]">
            {file ? "Cambiar foto" : "Subir foto del producto"}
          </span>
          <span className="mt-1 block text-[10px] leading-4 text-[#938d84]">
            JPG, PNG o WebP · hasta 5 MB. Se guardará en Supabase Storage.
          </span>
          {file && (
            <span className="mt-1 block truncate text-[10px] text-[#75483d]">{file.name}</span>
          )}
        </span>
      </label>
      {file && (
        <button
          type="button"
          onClick={removeFile}
          className="mt-2 text-[10px] font-medium text-[#8a6254] underline underline-offset-2"
        >
          Quitar foto
        </button>
      )}
      {error && <p role="alert" className="mt-2 text-[10px] text-[#a15f56]">{error}</p>}
    </div>
  );
}

function AccountSection({
  email,
  whatsappPhone,
  whatsappPhoneNumberId,
  administrators,
  canManageUsers,
  userManagementConfigured,
  administratorError,
}: {
  email: string;
  whatsappPhone: string;
  whatsappPhoneNumberId: string;
  administrators: PanelAdministrator[];
  canManageUsers: boolean;
  userManagementConfigured: boolean;
  administratorError: string;
}) {
  const [businessState, businessAction, businessPending] = useActionState(
    updateBusinessSettings,
    {},
  );
  const [emailState, emailAction, emailPending] = useActionState(
    updateOwnerEmail,
    {},
  );
  const [passwordState, passwordAction, passwordPending] = useActionState(
    updateOwnerPassword,
    {},
  );
  const [inviteState, inviteAction, invitePending] = useActionState(
    inviteBusinessAdmin,
    {},
  );
  const [removeState, removeAction, removePending] = useActionState(
    removeBusinessAdmin,
    {},
  );

  return (
    <div className="grid gap-5 xl:grid-cols-2">
      <section className="rounded-[20px] border border-line bg-surface p-5 sm:p-6">
        <h2 className="serif text-[24px] text-[#342c25]">Contacto del negocio</h2>
        <p className="mt-1 text-xs text-[#938d84]">Este número aparece en el catálogo y recibe las consultas de clientes.</p>
        <form action={businessAction} className="mt-5 space-y-3">
          <label className="block text-[10px] font-medium text-[#81796f]">
            WhatsApp con código de país
            <input
              name="whatsapp_phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              defaultValue={whatsappPhone}
              placeholder="+56 9 1234 5678"
              className="form-input mt-1"
            />
          </label>
          <label className="block text-[10px] font-medium text-[#81796f]">
            ID de número de WhatsApp Business (Meta)
            <input
              name="whatsapp_phone_number_id"
              inputMode="numeric"
              defaultValue={whatsappPhoneNumberId}
              placeholder="Solo necesario para recibir mensajes automáticamente"
              className="form-input mt-1"
            />
          </label>
          <ActionFeedback state={businessState} />
          <button disabled={businessPending} className="h-10 w-full rounded-full bg-berry text-xs font-semibold text-white transition hover:bg-berry-dark disabled:opacity-60">
            {businessPending ? "Guardando…" : "Guardar WhatsApp"}
          </button>
        </form>
      </section>

      <section className="rounded-[20px] border border-line bg-surface p-5 sm:p-6">
        <h2 className="serif text-[24px] text-[#342c25]">Correo de acceso</h2>
        <p className="mt-1 text-xs text-[#938d84]">Tu correo actual es <span className="font-medium text-[#51483f]">{email || "no disponible"}</span>.</p>
        <form action={emailAction} className="mt-5 space-y-3">
          <label className="block text-[10px] font-medium text-[#81796f]">
            Nuevo correo
            <input required name="email" type="email" autoComplete="email" defaultValue={email} className="form-input mt-1" />
          </label>
          <label className="block text-[10px] font-medium text-[#81796f]">
            Confirma con tu contraseña actual
            <input required name="current_password" type="password" autoComplete="current-password" className="form-input mt-1" />
          </label>
          <ActionFeedback state={emailState} />
          <button disabled={emailPending} className="h-10 w-full rounded-full bg-[#eee8df] text-xs font-semibold text-[#75483d] transition hover:bg-[#e6dcd0] disabled:opacity-60">
            {emailPending ? "Enviando…" : "Solicitar cambio de correo"}
          </button>
          <p className="text-[10px] leading-4 text-[#938d84]">El cambio puede requerir confirmación desde el correo nuevo y el actual, según la configuración de Supabase.</p>
        </form>
      </section>

      <section className="rounded-[20px] border border-line bg-surface p-5 sm:p-6 xl:col-span-2">
        <h2 className="serif text-[24px] text-[#342c25]">Cambiar contraseña</h2>
        <p className="mt-1 text-xs text-[#938d84]">Usa una contraseña nueva de al menos 12 caracteres.</p>
        <form action={passwordAction} className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <label className="block text-[10px] font-medium text-[#81796f]">
            Contraseña actual
            <input required name="current_password" type="password" autoComplete="current-password" className="form-input mt-1" />
          </label>
          <label className="block text-[10px] font-medium text-[#81796f]">
            Nueva contraseña
            <input required minLength={12} name="new_password" type="password" autoComplete="new-password" className="form-input mt-1" />
          </label>
          <label className="block text-[10px] font-medium text-[#81796f]">
            Repite la contraseña nueva
            <input required minLength={12} name="confirm_password" type="password" autoComplete="new-password" className="form-input mt-1" />
          </label>
          <div className="flex flex-col justify-end gap-2">
            <ActionFeedback state={passwordState} />
            <button disabled={passwordPending} className="h-10 rounded-full bg-berry text-xs font-semibold text-white transition hover:bg-berry-dark disabled:opacity-60">
              {passwordPending ? "Actualizando…" : "Actualizar contraseña"}
            </button>
          </div>
        </form>
      </section>

      {canManageUsers && (
        <section className="rounded-[20px] border border-line bg-surface p-5 sm:p-6 xl:col-span-2">
          <h2 className="serif text-[24px] text-[#342c25]">Administradores</h2>
          <p className="mt-1 text-xs leading-5 text-[#938d84]">
            Kim puede invitar y quitar administradores. Las personas invitadas tendrán acceso completo al panel, pero no podrán administrar usuarios.
          </p>
          {!userManagementConfigured && (
            <p role="status" className="mt-4 rounded-xl bg-[#f7f1e9] p-3 text-[11px] leading-5 text-[#845345]">
              Para habilitar invitaciones configura <code>SUPABASE_SERVICE_ROLE_KEY</code> (solo servidor) y <code>NEXT_PUBLIC_SITE_URL</code>. No uses el prefijo <code>NEXT_PUBLIC_</code> para la clave secreta.
            </p>
          )}
          {administratorError && (
            <p role="alert" className="mt-4 text-[11px] text-[#a15f56]">{administratorError}</p>
          )}
          {administrators.length > 0 && (
            <div className="mt-4 divide-y divide-[#eee9e1] rounded-xl border border-[#eee9e1] px-3">
              {administrators.map((administrator) => (
                <div key={administrator.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-medium text-[#51483f]">{administrator.email}</p>
                    <p className="mt-1 text-[10px] text-[#938d84]">
                      Administradora · desde {new Intl.DateTimeFormat("es-CL", { dateStyle: "medium" }).format(new Date(administrator.createdAt))}
                    </p>
                  </div>
                  {userManagementConfigured && (
                    <form action={removeAction}>
                      <input type="hidden" name="user_id" value={administrator.id} />
                      <button disabled={removePending} className="rounded-full px-3 py-2 text-[10px] font-semibold text-[#a15f56] transition hover:bg-[#f8eeeb] disabled:opacity-50">
                        Quitar acceso
                      </button>
                    </form>
                  )}
                </div>
              ))}
            </div>
          )}
          {canManageUsers && userManagementConfigured && (
            <form action={inviteAction} className="mt-4 grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto]">
              <label className="sr-only" htmlFor="admin-invite-email">Correo de la nueva administradora</label>
              <input required id="admin-invite-email" name="email" type="email" autoComplete="email" placeholder="correo@ejemplo.cl" className="form-input" />
              <button disabled={invitePending} className="h-10 rounded-full bg-berry px-5 text-xs font-semibold text-white transition hover:bg-berry-dark disabled:opacity-60">
                {invitePending ? "Enviando…" : "Invitar administradora"}
              </button>
            </form>
          )}
          <div className="mt-3">
            <ActionFeedback state={inviteState} />
            <ActionFeedback state={removeState} />
          </div>
        </section>
      )}
    </div>
  );
}

function ActionFeedback({ state }: { state: AccountActionState }) {
  if (state.error) {
    return <p role="alert" className="text-[11px] leading-4 text-[#a15f56]">{state.error}</p>;
  }
  if (state.success) {
    return <p role="status" className="text-[11px] leading-4 text-[#557665]">{state.success}</p>;
  }
  return null;
}

function EmptyState({ title, text }: { title: string; text: string }) {
  return (
    <div className="rounded-2xl border border-dashed border-[#ded8ce] px-5 py-9 text-center">
      <p className="text-sm font-medium text-[#51483f]">{title}</p>
      <p className="mt-1 text-xs text-[#999187]">{text}</p>
    </div>
  );
}
