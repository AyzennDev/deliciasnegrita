create extension if not exists pgcrypto;

create table public.businesses (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  owner_name text not null default 'Kim',
  timezone text not null default 'America/Santiago',
  currency text not null default 'CLP',
  whatsapp_phone text unique,
  whatsapp_phone_number_id text unique,
  created_at timestamptz not null default now()
);

create table public.business_members (
  business_id uuid not null references public.businesses(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'owner' check (role in ('owner', 'admin', 'staff')),
  created_at timestamptz not null default now(),
  primary key (business_id, user_id)
);

create or replace function public.is_business_owner(target_business_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.business_members
    where business_id = target_business_id
      and user_id = auth.uid()
      and role = 'owner'
  );
$$;

revoke all on function public.is_business_owner(uuid) from public, anon;
grant execute on function public.is_business_owner(uuid) to authenticated;

create or replace function public.is_business_admin(target_business_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.business_members
    where business_id = target_business_id
      and user_id = auth.uid()
      and role in ('owner', 'admin')
  );
$$;

revoke all on function public.is_business_admin(uuid) from public, anon;
grant execute on function public.is_business_admin(uuid) to authenticated;

create table public.ingredients (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  name text not null,
  category text not null default 'Otros',
  purchase_price numeric(12, 2) not null check (purchase_price >= 0),
  package_quantity_base numeric(14, 3) not null check (package_quantity_base > 0),
  base_unit text not null check (base_unit in ('g', 'ml', 'un')),
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (business_id, id)
);

create table public.recipes (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  name text not null,
  yield_quantity numeric(12, 3) not null check (yield_quantity > 0),
  yield_unit text not null,
  waste_rate numeric(5, 4) not null default 0 check (waste_rate >= 0 and waste_rate < 1),
  extra_cost numeric(12, 2) not null default 0 check (extra_cost >= 0),
  target_margin numeric(5, 4) not null default 0.65 check (target_margin >= 0 and target_margin < 1),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (business_id, id)
);

create table public.recipe_ingredients (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  recipe_id uuid not null,
  ingredient_id uuid not null,
  quantity_base numeric(14, 3) not null check (quantity_base > 0),
  created_at timestamptz not null default now(),
  foreign key (business_id, recipe_id) references public.recipes(business_id, id) on delete cascade,
  foreign key (business_id, ingredient_id) references public.ingredients(business_id, id),
  unique (recipe_id, ingredient_id)
);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  name text not null,
  slug text not null,
  category text not null default 'Otros',
  description text not null default '',
  published boolean not null default false,
  lead_time_hours integer not null default 48 check (lead_time_hours >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (business_id, id),
  unique (business_id, slug)
);

create table public.product_variants (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  product_id uuid not null,
  recipe_id uuid,
  name text not null,
  portion_estimate text,
  price numeric(12, 2) not null check (price >= 0),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  foreign key (business_id, product_id) references public.products(business_id, id) on delete cascade,
  foreign key (business_id, recipe_id) references public.recipes(business_id, id),
  unique (product_id, name),
  unique (business_id, id)
);

create table public.product_images (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  product_id uuid not null,
  storage_path text not null,
  alt_text text not null default '',
  sort_order integer not null default 0,
  foreign key (business_id, product_id) references public.products(business_id, id) on delete cascade,
  unique (business_id, storage_path)
);

create table public.customers (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  name text not null,
  phone text,
  social_handle text,
  notes text not null default '',
  created_at timestamptz not null default now(),
  unique (business_id, id),
  unique (business_id, phone)
);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  customer_id uuid,
  channel text not null check (channel in ('WhatsApp', 'Instagram', 'Catálogo web')),
  fulfillment text not null check (fulfillment in ('Retiro', 'Despacho')),
  status text not null default 'Cotización'
    check (status in ('Cotización', 'Confirmado', 'En producción', 'Listo', 'Entregado', 'Cancelado')),
  delivery_at timestamptz,
  total numeric(12, 2) not null default 0 check (total >= 0),
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (business_id, customer_id) references public.customers(business_id, id),
  unique (business_id, id)
);

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  order_id uuid not null,
  product_id uuid,
  variant_id uuid,
  product_name_snapshot text not null,
  variant_name_snapshot text not null default '',
  detail text not null default '',
  quantity numeric(12, 3) not null check (quantity > 0),
  unit_price_snapshot numeric(12, 2) not null check (unit_price_snapshot >= 0),
  unit_cost_snapshot numeric(12, 2) check (unit_cost_snapshot is null or unit_cost_snapshot >= 0),
  foreign key (business_id, order_id) references public.orders(business_id, id) on delete cascade,
  foreign key (business_id, product_id) references public.products(business_id, id),
  foreign key (business_id, variant_id) references public.product_variants(business_id, id)
);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  order_id uuid not null,
  amount numeric(12, 2) not null check (amount > 0),
  method text not null default 'Otro',
  paid_at timestamptz not null default now(),
  reference text not null default '',
  foreign key (business_id, order_id) references public.orders(business_id, id) on delete cascade
);

create table public.whatsapp_inbox (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  order_id uuid not null,
  message_id text not null unique,
  sender_phone text not null,
  sender_name text not null default '',
  message_body text not null,
  received_at timestamptz not null,
  created_at timestamptz not null default now(),
  foreign key (business_id, order_id) references public.orders(business_id, id) on delete cascade
);

create or replace function public.create_order_with_payment(
  target_business_id uuid,
  customer_name text,
  customer_phone text,
  order_channel text,
  fulfillment_mode text,
  local_delivery_time timestamp without time zone,
  order_total numeric,
  product_name text,
  product_detail text,
  amount_paid numeric default 0
)
returns uuid
language plpgsql
set search_path = public
as $$
declare
  new_customer_id uuid;
  new_order_id uuid;
begin
  if length(trim(customer_name)) < 2
    or order_total < 0
    or amount_paid < 0
    or amount_paid > order_total
    or local_delivery_time is null
    or length(trim(product_name)) < 2 then
    raise exception 'Revisa los datos del pedido.';
  end if;

  insert into public.customers (business_id, name, phone)
  values (target_business_id, trim(customer_name), nullif(trim(customer_phone), ''))
  returning id into new_customer_id;

  insert into public.orders (
    business_id, customer_id, channel, fulfillment, status, delivery_at, total
  )
  values (
    target_business_id,
    new_customer_id,
    order_channel,
    fulfillment_mode,
    'Confirmado',
    local_delivery_time at time zone 'America/Santiago',
    order_total
  )
  returning id into new_order_id;

  insert into public.order_items (
    business_id, order_id, product_name_snapshot, detail, quantity, unit_price_snapshot
  )
  values (
    target_business_id,
    new_order_id,
    trim(product_name),
    coalesce(product_detail, ''),
    1,
    order_total
  );

  if amount_paid > 0 then
    insert into public.payments (business_id, order_id, amount, method)
    values (target_business_id, new_order_id, amount_paid, 'Otro');
  end if;

  return new_order_id;
end;
$$;

revoke all on function public.create_order_with_payment(uuid, text, text, text, text, timestamp without time zone, numeric, text, text, numeric) from public, anon;
grant execute on function public.create_order_with_payment(uuid, text, text, text, text, timestamp without time zone, numeric, text, text, numeric) to authenticated;

create or replace function public.confirm_quote_with_payment(
  target_order_id uuid,
  local_delivery_time timestamp without time zone,
  fulfillment_mode text,
  quote_total numeric,
  amount_paid numeric default 0
)
returns void
language plpgsql
set search_path = public
as $$
declare
  target_business_id uuid;
begin
  select business_id
    into target_business_id
    from public.orders
    where id = target_order_id
      and status = 'Cotización'
    for update;

  if target_business_id is null then
    raise exception 'Cotización no encontrada o ya confirmada.';
  end if;
  if local_delivery_time is null
    or fulfillment_mode not in ('Retiro', 'Despacho')
    or quote_total < 0
    or amount_paid < 0
    or amount_paid > quote_total then
    raise exception 'Revisa fecha, modalidad, total y abono.';
  end if;

  update public.orders
    set delivery_at = local_delivery_time at time zone 'America/Santiago',
        fulfillment = fulfillment_mode,
        total = quote_total,
        status = 'Confirmado'
    where id = target_order_id
      and business_id = target_business_id;

  update public.order_items
    set unit_price_snapshot = quote_total
    where order_id = target_order_id
      and business_id = target_business_id;

  if amount_paid > 0 then
    insert into public.payments (business_id, order_id, amount, method)
    values (target_business_id, target_order_id, amount_paid, 'Otro');
  end if;
end;
$$;

revoke all on function public.confirm_quote_with_payment(uuid, timestamp without time zone, text, numeric, numeric) from public, anon;
grant execute on function public.confirm_quote_with_payment(uuid, timestamp without time zone, text, numeric, numeric) to authenticated;

create or replace function public.ingest_whatsapp_message(
  target_business_id uuid,
  incoming_message_id text,
  incoming_phone text,
  incoming_name text,
  incoming_body text,
  incoming_at timestamptz
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  existing_order_id uuid;
  new_customer_id uuid;
  new_order_id uuid;
begin
  if auth.role() <> 'service_role' then
    raise exception 'No autorizado.';
  end if;
  if incoming_message_id is null
    or length(incoming_message_id) > 256
    or incoming_phone is null
    or length(regexp_replace(incoming_phone, '[^0-9]', '', 'g')) not between 8 and 15
    or incoming_body is null
    or length(trim(incoming_body)) = 0
    or length(incoming_body) > 4000
    or incoming_at is null then
    raise exception 'Mensaje de WhatsApp inválido.';
  end if;

  begin
    insert into public.customers (business_id, name, phone)
    values (
      target_business_id,
      coalesce(nullif(trim(incoming_name), ''), 'Cliente WhatsApp'),
      incoming_phone
    )
    on conflict (business_id, phone)
    do update set name = excluded.name
    returning id into new_customer_id;

    insert into public.orders (
      business_id, customer_id, channel, fulfillment, status, delivery_at, total, notes
    )
    values (
      target_business_id,
      new_customer_id,
      'WhatsApp',
      'Retiro',
      'Cotización',
      null,
      0,
      incoming_body
    )
    returning id into new_order_id;

    insert into public.order_items (
      business_id, order_id, product_name_snapshot, detail, quantity, unit_price_snapshot
    )
    values (
      target_business_id,
      new_order_id,
      'Consulta recibida por WhatsApp',
      incoming_body,
      1,
      0
    );

    insert into public.whatsapp_inbox (
      business_id, order_id, message_id, sender_phone, sender_name, message_body, received_at
    )
    values (
      target_business_id,
      new_order_id,
      incoming_message_id,
      incoming_phone,
      coalesce(incoming_name, ''),
      incoming_body,
      incoming_at
    );

    return new_order_id;
  exception when unique_violation then
    select order_id
      into existing_order_id
      from public.whatsapp_inbox
      where message_id = incoming_message_id;
    if existing_order_id is null then
      raise;
    end if;
    return existing_order_id;
  end;
end;
$$;

revoke all on function public.ingest_whatsapp_message(uuid, text, text, text, text, timestamptz) from public, anon, authenticated;
grant execute on function public.ingest_whatsapp_message(uuid, text, text, text, text, timestamptz) to service_role;

create index ingredients_business_updated_idx
  on public.ingredients (business_id, updated_at desc);
create index recipes_business_active_idx
  on public.recipes (business_id, active);
create index products_public_catalog_idx
  on public.products (business_id, published, category);
create index orders_business_delivery_idx
  on public.orders (business_id, delivery_at);
create index payments_business_order_idx
  on public.payments (business_id, order_id);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger ingredients_updated_at
before update on public.ingredients
for each row execute function public.set_updated_at();

create trigger recipes_updated_at
before update on public.recipes
for each row execute function public.set_updated_at();

create trigger products_updated_at
before update on public.products
for each row execute function public.set_updated_at();

create trigger orders_updated_at
before update on public.orders
for each row execute function public.set_updated_at();

create policy "business admins can read businesses"
on public.businesses for select to authenticated
using (public.is_business_admin(id));

grant usage on schema public to anon, authenticated;
grant select, update on public.businesses to authenticated;
grant select on public.business_members to authenticated;
grant usage on schema public to service_role;
grant select, insert, delete on public.business_members to service_role;
grant select, insert, update, delete on public.ingredients,
  public.recipes,
  public.recipe_ingredients,
  public.products,
  public.product_variants,
  public.product_images,
  public.customers,
  public.orders,
  public.order_items,
  public.payments
to authenticated;
grant select on public.products, public.product_variants, public.product_images to anon;

create or replace function public.get_public_business_contacts(target_business_ids uuid[])
returns table (business_id uuid, whatsapp_phone text)
language sql
stable
security definer
set search_path = public
as $$
  select businesses.id, businesses.whatsapp_phone
  from public.businesses
  where businesses.id = any(target_business_ids)
    and exists (
      select 1
      from public.products
      where products.business_id = businesses.id
        and products.published = true
    );
$$;

revoke all on function public.get_public_business_contacts(uuid[]) from public;
grant execute on function public.get_public_business_contacts(uuid[]) to anon, authenticated;

create policy "business admins can update business contact"
on public.businesses for update to authenticated
using (public.is_business_admin(id))
with check (public.is_business_admin(id));

create policy "users can read own membership"
on public.business_members for select to authenticated
using (user_id = auth.uid());

do $$
declare
  table_name text;
begin
  foreach table_name in array array[
    'ingredients',
    'recipes',
    'recipe_ingredients',
    'products',
    'product_variants',
    'product_images',
    'customers',
    'orders',
    'order_items',
    'payments',
    'whatsapp_inbox'
  ]
  loop
    execute format('alter table public.%I enable row level security', table_name);
    execute format(
      'create policy "business admins manage rows" on public.%I for all to authenticated using (public.is_business_admin(business_id)) with check (public.is_business_admin(business_id))',
      table_name
    );
  end loop;
end;
$$;

alter table public.businesses enable row level security;
alter table public.business_members enable row level security;

create policy "public can view published products"
on public.products for select to anon, authenticated
using (published = true);

create policy "public can view active variants of published products"
on public.product_variants for select to anon, authenticated
using (
  active = true
  and exists (
    select 1
    from public.products
    where products.id = product_variants.product_id
      and products.business_id = product_variants.business_id
      and products.published = true
  )
);

create policy "public can view images of published products"
on public.product_images for select to anon, authenticated
using (
  exists (
    select 1
    from public.products
    where products.id = product_images.product_id
      and products.business_id = product_images.business_id
      and products.published = true
  )
);

insert into storage.buckets (id, name, public)
values ('product-images', 'product-images', true)
on conflict (id) do nothing;

create policy "public can view product images"
on storage.objects for select to anon, authenticated
using (bucket_id = 'product-images');

create policy "business admins can upload product images"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'product-images'
  and public.is_business_admin((storage.foldername(name))[1]::uuid)
);

create policy "business admins can update product images"
on storage.objects for update to authenticated
using (
  bucket_id = 'product-images'
  and public.is_business_admin((storage.foldername(name))[1]::uuid)
)
with check (
  bucket_id = 'product-images'
  and public.is_business_admin((storage.foldername(name))[1]::uuid)
);

create policy "business admins can delete product images"
on storage.objects for delete to authenticated
using (
  bucket_id = 'product-images'
  and public.is_business_admin((storage.foldername(name))[1]::uuid)
);

create or replace function public.register_order_payment(
  target_order_id uuid,
  payment_amount numeric,
  payment_method text default 'Otro',
  payment_reference text default ''
)
returns void
language plpgsql
set search_path = public
as $$
declare
  current_total numeric(12, 2);
  current_paid numeric(12, 2);
  target_business_id uuid;
begin
  if payment_amount <= 0 then
    raise exception 'El abono debe ser mayor que cero.';
  end if;

  select business_id, total
    into target_business_id, current_total
    from public.orders
    where id = target_order_id
    for update;

  if target_business_id is null then
    raise exception 'Pedido no encontrado o sin acceso.';
  end if;

  select coalesce(sum(amount), 0)
    into current_paid
    from public.payments
    where order_id = target_order_id;

  if current_paid + payment_amount > current_total then
    raise exception 'El abono supera el saldo pendiente.';
  end if;

  insert into public.payments (business_id, order_id, amount, method, reference)
  values (
    target_business_id,
    target_order_id,
    payment_amount,
    coalesce(nullif(payment_method, ''), 'Otro'),
    coalesce(payment_reference, '')
  );
end;
$$;

revoke all on function public.register_order_payment(uuid, numeric, text, text) from public, anon;
grant execute on function public.register_order_payment(uuid, numeric, text, text) to authenticated;
