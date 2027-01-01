-- AURIX Lifetime launch pricing: first 10 distinct buyers pay 999 Stars; later buyers pay 1500 Stars.
create table if not exists public.aurix_lifetime_campaign (
  id smallint primary key check (id = 1),
  starts_at timestamptz not null default now()
);
insert into public.aurix_lifetime_campaign (id) values (1) on conflict (id) do nothing;
alter table public.aurix_lifetime_campaign enable row level security;
revoke all on public.aurix_lifetime_campaign from public, anon, authenticated;
grant all on public.aurix_lifetime_campaign to service_role;

create or replace function public.aurix_create_star_order(
  p_payload text, p_user_id uuid, p_telegram_id bigint, p_plan text
) returns integer
language plpgsql security definer set search_path = ''
as $$
declare v_amount integer; v_buyers integer; v_campaign_start timestamptz;
begin
  if p_plan not in ('premium','lifetime') then raise exception 'Unsupported AURIX plan'; end if;
  if p_payload is null or p_payload !~ '^aurix-(premium|lifetime)-[0-9a-f-]{36}$' then raise exception 'Invalid AURIX order payload'; end if;
  if p_user_id is null or p_telegram_id is null or p_telegram_id <= 0 then raise exception 'Invalid AURIX buyer'; end if;
  perform pg_advisory_xact_lock(hashtext('aurix-lifetime-intro-pricing'));
  if p_plan = 'premium' then v_amount := 99;
  else
    select starts_at into v_campaign_start from public.aurix_lifetime_campaign where id = 1;
    if v_campaign_start is null then raise exception 'Lifetime campaign is not configured'; end if;
    update public.aurix_star_orders set status='failed' where plan='lifetime' and status='pending' and expires_at<=now();
    select count(distinct telegram_id)::integer into v_buyers from public.aurix_star_orders
      where plan='lifetime' and created_at>=v_campaign_start and (status='paid' or (status='pending' and expires_at>now()));
    v_amount := case when coalesce(v_buyers,0)<10 then 999 else 1500 end;
  end if;
  insert into public.aurix_star_orders(payload,user_id,telegram_id,plan,currency,amount,status,expires_at)
    values(p_payload,p_user_id,p_telegram_id,p_plan,'XTR',v_amount,'pending',now()+interval '1 hour');
  return v_amount;
end;
$$;
revoke all on function public.aurix_create_star_order(text,uuid,bigint,text) from public,anon,authenticated;
grant execute on function public.aurix_create_star_order(text,uuid,bigint,text) to service_role;
