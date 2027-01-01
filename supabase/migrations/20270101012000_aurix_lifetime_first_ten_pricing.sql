create or replace function public.aurix_lifetime_price_quote()
returns integer
language sql
security definer
set search_path = ''
as $$
  select case when count(*) < 10 then 999 else 1500 end
  from public.aurix_star_orders
  where plan = 'lifetime'
    and (status = 'paid' or (status = 'pending' and expires_at > now()));
$$;
revoke all on function public.aurix_lifetime_price_quote() from public, anon;
grant execute on function public.aurix_lifetime_price_quote() to authenticated;

create or replace function public.aurix_reserve_lifetime_order(
  p_payload text,
  p_user_id uuid,
  p_telegram_id bigint,
  p_expires_at timestamptz,
  p_discount_percent integer default 0,
  p_promo_code text default null
)
returns table(amount integer, original_amount integer)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_slots integer;
  v_original integer;
  v_discount integer := greatest(0, least(99, coalesce(p_discount_percent,0)));
begin
  if p_payload is null or length(p_payload) < 10 or p_user_id is null or p_telegram_id <= 0 then
    raise exception 'Invalid lifetime reservation';
  end if;
  perform pg_advisory_xact_lock(hashtext('aurix_lifetime_price_slots'));
  select count(*) into v_slots
  from public.aurix_star_orders
  where plan='lifetime'
    and (status='paid' or (status='pending' and expires_at > now()));
  v_original := case when v_slots < 10 then 999 else 1500 end;
  insert into public.aurix_star_orders(
    payload,user_id,telegram_id,plan,currency,amount,original_amount,promo_code,discount_percent,status,expires_at
  ) values (
    p_payload,p_user_id,p_telegram_id,'lifetime','XTR',
    greatest(1,floor(v_original * (100-v_discount) / 100.0)::integer),
    v_original,p_promo_code,v_discount,'pending',p_expires_at
  );
  return query select greatest(1,floor(v_original * (100-v_discount) / 100.0)::integer),v_original;
end;
$$;
revoke all on function public.aurix_reserve_lifetime_order(text,uuid,bigint,timestamptz,integer,text) from public, anon, authenticated;
grant execute on function public.aurix_reserve_lifetime_order(text,uuid,bigint,timestamptz,integer,text) to service_role;

update public.aurix_star_orders
set status='failed', expires_at=now()
where plan='lifetime' and status='pending' and original_amount=1999;
