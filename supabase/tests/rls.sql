-- Verifica isolamento entre contas e a regra "vence a edição mais recente". Roda em um Postgres com o esquema aplicado.
\set ON_ERROR_STOP on
begin;
insert into auth.users(id) values ('00000000-0000-0000-0000-0000000000aa'),('00000000-0000-0000-0000-0000000000bb');
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000aa","role":"authenticated"}';
insert into daily(id,updated_at,steps) values ('2026-01-01','2026-01-01T10:00Z',100);
insert into daily(id,updated_at,steps) values ('2026-01-01','2026-01-01T09:00Z',1) on conflict (user_id,id) do update set steps=excluded.steps, updated_at=excluded.updated_at;
do $$ begin assert (select steps from daily)=100, 'edição antiga venceu'; end $$;
insert into daily(id,updated_at,steps) values ('2026-01-01','2026-01-01T11:00Z',200) on conflict (user_id,id) do update set steps=excluded.steps, updated_at=excluded.updated_at;
do $$ begin assert (select steps from daily)=200, 'edição nova não gravou'; end $$;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000bb","role":"authenticated"}';
do $$ begin assert (select count(*) from daily)=0, 'B enxerga dados de A'; end $$;
update daily set steps=0, updated_at=now();
do $$ begin
  insert into daily(user_id,id,updated_at) values ('00000000-0000-0000-0000-0000000000aa','x',now()); raise exception 'B gravou como A';
exception when insufficient_privilege then null; end $$;
set local role anon;
do $$ begin perform 1 from daily; raise exception 'anônimo leu'; exception when insufficient_privilege then null; end $$;
reset role;
do $$ begin assert (select steps from daily where user_id='00000000-0000-0000-0000-0000000000aa')=200, 'B alterou A'; end $$;
rollback;
\echo OK: isolamento e conflitos
