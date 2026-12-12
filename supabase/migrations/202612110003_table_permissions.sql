grant usage on schema public to anon, authenticated;

grant select, update on public.businesses to authenticated;
grant select on public.business_members to authenticated;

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
