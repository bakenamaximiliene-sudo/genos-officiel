create table if not exists public.creator_monetization_terms (
 user_id uuid primary key references auth.users(id) on delete cascade,
 commission_rate numeric(5,4) not null default 0.1500 check (commission_rate=0.1500),
 accepted_at timestamptz not null default now(),
 terms_version text not null default 'commission-15-v1'
);
alter table public.creator_monetization_terms enable row level security;
drop policy if exists "Creator reads own commission terms" on public.creator_monetization_terms;
create policy "Creator reads own commission terms" on public.creator_monetization_terms for select to authenticated using ((select auth.uid())=user_id);
grant select on public.creator_monetization_terms to authenticated;
create or replace function public.accept_creator_monetization_terms()
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 insert into public.creator_monetization_terms(user_id,commission_rate,accepted_at,terms_version) values(auth.uid(),0.1500,now(),'commission-15-v1')
 on conflict(user_id) do update set commission_rate=0.1500,accepted_at=now(),terms_version='commission-15-v1';
 return jsonb_build_object('accepted',true,'commissionRate',15);
end; $$;
revoke all on function public.accept_creator_monetization_terms() from public,anon;
grant execute on function public.accept_creator_monetization_terms() to authenticated;
create or replace function private.require_creator_commission_acceptance()
returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
begin
 if new.status='active' and not exists(select 1 from public.creator_monetization_terms where user_id=new.user_id and commission_rate=0.1500) then
  raise exception 'Acceptation de la commission GENOS de 15 %% obligatoire avant activation.';
 end if;
 return new;
end; $$;
drop trigger if exists creator_monetization_commission_consent on public.creator_monetization_accounts;
create trigger creator_monetization_commission_consent before insert or update of status on public.creator_monetization_accounts for each row execute function private.require_creator_commission_acceptance();
create table if not exists public.creator_revenue_ledger (
 id bigint generated always as identity primary key,
 creator_user_id uuid not null references auth.users(id) on delete restrict,
 source text not null, source_reference text not null,
 currency text not null check(currency ~ '^[A-Z]{3}$'),
 gross_amount numeric(18,2) not null check(gross_amount>0),
 commission_rate numeric(5,4) not null default 0.1500 check(commission_rate=0.1500),
 commission_amount numeric(18,2) generated always as (round(gross_amount*commission_rate,2)) stored,
 net_amount numeric(18,2) generated always as (gross_amount-round(gross_amount*commission_rate,2)) stored,
 payout_status text not null default 'available' check(payout_status in ('available','processing','paid','reversed')),
 created_at timestamptz not null default now(), unique(source,source_reference)
);
create index if not exists creator_revenue_ledger_creator_created_idx on public.creator_revenue_ledger(creator_user_id,created_at desc);
alter table public.creator_revenue_ledger enable row level security;
drop policy if exists "Creator reads own net revenue" on public.creator_revenue_ledger;
create policy "Creator reads own net revenue" on public.creator_revenue_ledger for select to authenticated using ((select auth.uid())=creator_user_id);
grant select on public.creator_revenue_ledger to authenticated;
revoke insert,update,delete on public.creator_revenue_ledger from anon,authenticated;
create or replace function public.get_creator_earnings_summary()
returns jsonb language plpgsql stable security definer set search_path=public,pg_temp as $$
declare v_user uuid:=auth.uid(); v_currency text; v_gross numeric(18,2); v_commission numeric(18,2); v_net numeric(18,2);
begin
 if v_user is null then raise exception 'Authentication required'; end if;
 select min(currency),coalesce(sum(gross_amount),0),coalesce(sum(commission_amount),0),coalesce(sum(net_amount),0)
 into v_currency,v_gross,v_commission,v_net from public.creator_revenue_ledger where creator_user_id=v_user and payout_status<>'reversed';
 return jsonb_build_object('currency',coalesce(v_currency,'XAF'),'grossAmount',v_gross,'commissionAmount',v_commission,'netAmount',v_net,'commissionRate',15,
 'availableNet',coalesce((select sum(net_amount) from public.creator_revenue_ledger where creator_user_id=v_user and payout_status='available'),0),
 'processingNet',coalesce((select sum(net_amount) from public.creator_revenue_ledger where creator_user_id=v_user and payout_status='processing'),0),
 'paidNet',coalesce((select sum(net_amount) from public.creator_revenue_ledger where creator_user_id=v_user and payout_status='paid'),0));
end; $$;
revoke all on function public.get_creator_earnings_summary() from public,anon;
grant execute on function public.get_creator_earnings_summary() to authenticated;
