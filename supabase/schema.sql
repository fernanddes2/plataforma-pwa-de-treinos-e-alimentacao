-- Vitalog: cole este arquivo inteiro no SQL Editor do Supabase e clique em Run.
-- Pode ser executado de novo sem perder dados.

create sequence if not exists public.sync_rev;
revoke all on sequence public.sync_rev from public;

-- Colunas comuns: dono, id gerado no aparelho, controle de sincronização.
-- rev cresce a cada gravação: cada aparelho baixa apenas o que tem rev maior que o último visto.
create table if not exists public.profile (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  id text not null, updated_at timestamptz not null, deleted boolean not null default false,
  rev bigint not null default 0,
  sex text check (sex in ('m','f')), birth_date date,
  height_cm numeric check (height_cm > 0), weight_kg numeric check (weight_kg > 0),
  goal_kcal numeric, goal_protein numeric, goal_carbs numeric, goal_fat numeric,
  steps_base integer not null default 3000,
  primary key (user_id, id)
);
create table if not exists public.exercises (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  id text not null, updated_at timestamptz not null, deleted boolean not null default false,
  rev bigint not null default 0,
  name text not null, muscle text not null,
  primary key (user_id, id)
);
create table if not exists public.routines (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  id text not null, updated_at timestamptz not null, deleted boolean not null default false,
  rev bigint not null default 0,
  name text not null, notes text, position integer not null default 0,
  items jsonb not null default '[]',
  primary key (user_id, id)
);
create table if not exists public.workouts (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  id text not null, updated_at timestamptz not null, deleted boolean not null default false,
  rev bigint not null default 0,
  date date not null, name text not null, routine_id text,
  started_at timestamptz not null, finished_at timestamptz,
  kcal numeric, avg_hr numeric,
  entries jsonb not null default '[]',
  primary key (user_id, id)
);
create table if not exists public.foods (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  id text not null, updated_at timestamptz not null, deleted boolean not null default false,
  rev bigint not null default 0,
  name text not null, kcal numeric not null, protein numeric not null default 0,
  carbs numeric not null default 0, fat numeric not null default 0, fiber numeric not null default 0,
  portion_g numeric,
  primary key (user_id, id)
);
create table if not exists public.food_logs (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  id text not null, updated_at timestamptz not null, deleted boolean not null default false,
  rev bigint not null default 0,
  date date not null, meal text not null, food_id text, name text not null, grams numeric not null,
  kcal numeric not null, protein numeric not null, carbs numeric not null, fat numeric not null,
  fiber numeric not null default 0,
  primary key (user_id, id)
);
create table if not exists public.activities (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  id text not null, updated_at timestamptz not null, deleted boolean not null default false,
  rev bigint not null default 0,
  date date not null, type text not null, minutes numeric not null,
  distance_km numeric, kcal numeric, avg_hr numeric, notes text,
  source text not null default 'manual',
  primary key (user_id, id)
);
-- id = data (AAAA-MM-DD): uma linha por dia.
create table if not exists public.daily (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  id text not null, updated_at timestamptz not null, deleted boolean not null default false,
  rev bigint not null default 0,
  steps integer, weight_kg numeric,
  primary key (user_id, id)
);

-- Vence a edição mais recente; uma cópia antiga vinda de outro aparelho é ignorada.
create or replace function public.sync_stamp() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.updated_at < old.updated_at then
    return null;
  end if;
  new.rev := nextval('public.sync_rev');
  return new;
end $$;
revoke execute on function public.sync_stamp() from public;

do $$
declare t text;
begin
  foreach t in array array['profile','exercises','routines','workouts','foods','food_logs','activities','daily'] loop
    execute format('create index if not exists %I on public.%I (user_id, rev)', t || '_rev', t);
    execute format('drop trigger if exists sync_stamp on public.%I', t);
    execute format('create trigger sync_stamp before insert or update on public.%I for each row execute function public.sync_stamp()', t);
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists dono on public.%I', t);
    execute format('create policy dono on public.%I for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update on public.%I to authenticated', t);
    if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
       and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;
