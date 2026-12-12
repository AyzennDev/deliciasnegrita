do $$
declare
  owner_user_id uuid;
  new_business_id uuid;
begin
  select id
    into owner_user_id
    from auth.users
    where lower(email) = lower('kimcornejo2000@gmail.com')
    limit 1;

  if owner_user_id is null then
    raise exception 'Crea primero la cuenta de Kim en Supabase Auth y reemplaza su correo en este script.';
  end if;

  insert into public.businesses (name, owner_name, timezone, currency)
  values ('DeliciasNegrita', 'Kim', 'America/Santiago', 'CLP')
  returning id into new_business_id;

  insert into public.business_members (business_id, user_id, role)
  values (new_business_id, owner_user_id, 'owner');
end;
$$;
