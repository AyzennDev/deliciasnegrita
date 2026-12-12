alter table public.business_members
  drop constraint if exists business_members_role_check;

alter table public.business_members
  add constraint business_members_role_check
  check (role in ('owner', 'admin', 'staff'));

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

drop policy if exists "owners can read own businesses" on public.businesses;
drop policy if exists "business admins can read businesses" on public.businesses;
create policy "business admins can read businesses"
  on public.businesses for select to authenticated
  using (public.is_business_admin(id));

drop policy if exists "owners can update business contact" on public.businesses;
drop policy if exists "business admins can update business contact" on public.businesses;
create policy "business admins can update business contact"
  on public.businesses for update to authenticated
  using (public.is_business_admin(id))
  with check (public.is_business_admin(id));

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
    execute format('drop policy if exists "business members manage rows" on public.%I', table_name);
    execute format('drop policy if exists "business owners manage rows" on public.%I', table_name);
    execute format('drop policy if exists "business admins manage rows" on public.%I', table_name);
    execute format(
      'create policy "business admins manage rows" on public.%I for all to authenticated using (public.is_business_admin(business_id)) with check (public.is_business_admin(business_id))',
      table_name
    );
  end loop;
end;
$$;

drop policy if exists "business owners can upload product images" on storage.objects;
drop policy if exists "business owners can update product images" on storage.objects;
drop policy if exists "business owners can delete product images" on storage.objects;
drop policy if exists "business admins can upload product images" on storage.objects;
drop policy if exists "business admins can update product images" on storage.objects;
drop policy if exists "business admins can delete product images" on storage.objects;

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

grant usage on schema public to service_role;
grant select, insert, delete on public.business_members to service_role;
