alter table public.businesses
  add column if not exists owner_name text not null default 'Kim';

update public.businesses
set name = 'DeliciasNegrita',
    owner_name = 'Kim';

drop policy if exists "public can view business contact for published catalog"
  on public.businesses;
drop policy if exists "members can read own businesses" on public.businesses;
drop policy if exists "owners can read own businesses" on public.businesses;
create policy "owners can read own businesses"
  on public.businesses for select to authenticated
  using (public.is_business_owner(id));

drop policy if exists "members can read memberships" on public.business_members;
drop policy if exists "users can read own membership" on public.business_members;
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
    execute format(
      'drop policy if exists "business members manage rows" on public.%I',
      table_name
    );
    execute format(
      'drop policy if exists "business owners manage rows" on public.%I',
      table_name
    );
    execute format(
      'create policy "business owners manage rows" on public.%I for all to authenticated using (public.is_business_owner(business_id)) with check (public.is_business_owner(business_id))',
      table_name
    );
  end loop;
end;
$$;

drop policy if exists "business members can upload product images" on storage.objects;
drop policy if exists "business members can update product images" on storage.objects;
drop policy if exists "business members can delete product images" on storage.objects;
drop policy if exists "business owners can upload product images" on storage.objects;
drop policy if exists "business owners can update product images" on storage.objects;
drop policy if exists "business owners can delete product images" on storage.objects;

drop function if exists public.is_business_member(uuid);

create policy "business owners can upload product images"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'product-images'
  and public.is_business_owner((storage.foldername(name))[1]::uuid)
);

create policy "business owners can update product images"
on storage.objects for update to authenticated
using (
  bucket_id = 'product-images'
  and public.is_business_owner((storage.foldername(name))[1]::uuid)
)
with check (
  bucket_id = 'product-images'
  and public.is_business_owner((storage.foldername(name))[1]::uuid)
);

create policy "business owners can delete product images"
on storage.objects for delete to authenticated
using (
  bucket_id = 'product-images'
  and public.is_business_owner((storage.foldername(name))[1]::uuid)
);
