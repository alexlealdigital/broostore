-- =====================================================================
-- 05_afiliados.sql  ·  Programa de afiliados da BrooStore
-- ---------------------------------------------------------------------
-- ONDE RODAR: Supabase da BrooStore  →  projeto gyepvrzkwesohbagpgfa
--             https://supabase.com/dashboard/project/gyepvrzkwesohbagpgfa/sql
--             (confira o nome do projeto no topo antes de colar)
--
-- O QUE FAZ (tudo aditivo; nenhuma tabela existente perde coluna):
--   1. Trava: aborta se faltar cobrancas / vendedores / produtos.
--   2. afiliados_config   → regras em 1 linha (30%, 20% Vire Jogo, 7 dias, saque mín. R$ 50).
--   3. afiliados          → cadastro do afiliado (ligado ao login do Supabase Auth).
--      O código do afiliado também entra em "vendedores", que a API já usa
--      para gravar cobrancas.vendedor_codigo.
--   4. afiliados_regras   → percentual por produto (opcional, sobrepõe o padrão).
--   5. comissoes          → 1 linha por cobrança paga com afiliado (idempotente).
--   6. saques_afiliado    → pedidos de saque (Pix manual, 1x por semana).
--   7. Gatilho em cobrancas: pagou → grava comissão retida 7 dias;
--      reembolso/chargeback/cancelada → cancela a comissão ainda retida.
--      Se o gatilho falhar, ele só avisa no log: NUNCA trava o pagamento.
--   8. Funções do painel (só usuário logado): afiliado_painel,
--      afiliado_cadastrar, afiliado_pedir_saque.
--   9. Funções do administrador (só você, no SQL Editor):
--      afl_admin_saque_pago, afl_admin_saque_recusar e a view afl_saques_pendentes.
--
-- Pode rodar de novo sem problema (idempotente).
-- Reverter: docs/sql/05b_afiliados_reverter.sql
-- =====================================================================

-- 1) TRAVA ------------------------------------------------------------
do $$
begin
  if to_regclass('public.cobrancas') is null
     or to_regclass('public.vendedores') is null
     or to_regclass('public.produtos') is null then
    raise exception 'Projeto errado? Faltam cobrancas/vendedores/produtos. Confira se está no Supabase da BrooStore (gyepvrzkwesohbagpgfa).';
  end if;
  if not exists (select 1 from information_schema.columns
                  where table_schema='public' and table_name='cobrancas' and column_name='vendedor_codigo') then
    raise exception 'cobrancas.vendedor_codigo não existe. Pare e me avise antes de seguir.';
  end if;
end $$;

-- 2) CONFIGURAÇÃO (1 linha) -------------------------------------------
create table if not exists public.afiliados_config (
  id             smallint primary key default 1 check (id = 1),
  pct_padrao     numeric(5,2) not null default 30,   -- digitais (e-books, guias, apps)
  pct_virejogo   numeric(5,2) not null default 20,   -- produtos do app "virejogo"
  dias_retencao  integer      not null default 7,    -- garantia de reembolso
  saque_minimo   numeric(10,2) not null default 50
);
insert into public.afiliados_config (id) values (1) on conflict (id) do nothing;

-- 3) AFILIADOS ---------------------------------------------------------
create table if not exists public.afiliados (
  user_id         uuid primary key references auth.users(id) on delete cascade,
  codigo          varchar(50) not null unique
                    references public.vendedores(codigo_ranking) on update cascade,
  nome            text not null,
  email           text not null,
  pix_chave       text,
  status          text not null default 'ativo' check (status in ('ativo','bloqueado')),
  aceite_termos_em timestamptz not null default now(),
  criado_em       timestamptz not null default now()
);

-- 4) REGRA POR PRODUTO (opcional) -------------------------------------
create table if not exists public.afiliados_regras (
  produto_id  integer primary key,
  percentual  numeric(5,2) not null check (percentual >= 0 and percentual <= 90),
  obs         text
);

-- 6) SAQUES (antes de comissoes, por causa da FK) ---------------------
create table if not exists public.saques_afiliado (
  id               bigserial primary key,
  afiliado_user_id uuid not null references public.afiliados(user_id) on delete restrict,
  valor            numeric(12,2) not null check (valor > 0),
  pix_chave        text not null,
  status           text not null default 'pendente' check (status in ('pendente','pago','recusado')),
  criado_em        timestamptz not null default now(),
  resolvido_em     timestamptz,
  obs              text
);
create index if not exists saques_afiliado_user_idx on public.saques_afiliado (afiliado_user_id, criado_em desc);
-- no máximo 1 saque pendente por afiliado
create unique index if not exists saques_afiliado_um_pendente
  on public.saques_afiliado (afiliado_user_id) where status = 'pendente';

-- 5) COMISSÕES ---------------------------------------------------------
create table if not exists public.comissoes (
  id               bigserial primary key,
  cobranca_id      bigint not null unique references public.cobrancas(id) on delete restrict,
  afiliado_user_id uuid not null references public.afiliados(user_id) on delete restrict,
  produto_id       bigint,
  valor_base       numeric(12,2) not null,
  percentual       numeric(5,2) not null,
  valor            numeric(12,2) not null,
  status           text not null default 'retida'
                     check (status in ('retida','em_saque','paga','cancelada')),
  libera_em        timestamptz not null,
  saque_id         bigint references public.saques_afiliado(id) on delete set null,
  criado_em        timestamptz not null default now(),
  cancelada_em     timestamptz
);
create index if not exists comissoes_user_idx on public.comissoes (afiliado_user_id, criado_em desc);
create index if not exists comissoes_saque_idx on public.comissoes (saque_id);

-- Ninguém de fora lê ou grava direto: só pelas funções abaixo.
alter table public.afiliados_config  enable row level security;
alter table public.afiliados         enable row level security;
alter table public.afiliados_regras  enable row level security;
alter table public.comissoes         enable row level security;
alter table public.saques_afiliado   enable row level security;
revoke all on public.afiliados_config, public.afiliados, public.afiliados_regras,
              public.comissoes, public.saques_afiliado from anon, authenticated;
revoke all on sequence public.comissoes_id_seq, public.saques_afiliado_id_seq from anon, authenticated;

-- 7) REGRAS DE CÁLCULO -------------------------------------------------
-- Base da comissão = o que o produto custou de fato (sem frete), já com cupom.
create or replace function public.afl_base_comissao(p_valor numeric, p_obs text)
returns numeric language plpgsql immutable set search_path = public as $$
begin
  return round(coalesce((p_obs::jsonb ->> 'subtotal_produto')::numeric, p_valor), 2);
exception when others then
  return round(coalesce(p_valor, 0), 2);
end $$;

-- bigint: em produção cobrancas.product_id e produtos.id são bigint (integer também funciona)
drop function if exists public.afl_percentual(integer);
create or replace function public.afl_percentual(p_produto_id bigint)
returns numeric language plpgsql stable security definer set search_path = public as $$
declare
  v numeric;
  c public.afiliados_config%rowtype;
begin
  select percentual into v from public.afiliados_regras where produto_id = p_produto_id;
  if found then return v; end if;
  select * into c from public.afiliados_config where id = 1;
  if to_regclass('public.planos_assinatura') is not null then
    if exists (select 1 from public.planos_assinatura
                where produto_id = p_produto_id and app = 'virejogo') then
      return c.pct_virejogo;
    end if;
  end if;
  return c.pct_padrao;
end $$;

-- Gatilho: nunca levanta erro (um problema aqui não pode travar a entrega).
create or replace function public.afl_tg_cobranca_comissao()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_af   public.afiliados%rowtype;
  v_cfg  public.afiliados_config%rowtype;
  v_base numeric;
  v_pct  numeric;
  v_val  numeric;
begin
  begin
    if new.status in ('approved','delivered') then
      if tg_op = 'UPDATE' and old.status in ('approved','delivered') then
        return new;
      end if;
      if new.vendedor_codigo is null then
        return new;
      end if;

      select * into v_af from public.afiliados where codigo = new.vendedor_codigo;
      if not found or v_af.status <> 'ativo' then
        return new;
      end if;
      -- autoindicação não gera comissão
      if lower(trim(v_af.email)) = lower(trim(coalesce(new.cliente_email, ''))) then
        return new;
      end if;

      select * into v_cfg from public.afiliados_config where id = 1;
      v_base := public.afl_base_comissao(new.valor::numeric, new.observacoes);
      v_pct  := public.afl_percentual(new.product_id);
      v_val  := round(v_base * v_pct / 100, 2);
      if v_val <= 0 then
        return new;
      end if;

      insert into public.comissoes
        (cobranca_id, afiliado_user_id, produto_id, valor_base, percentual, valor, libera_em)
      values
        (new.id, v_af.user_id, new.product_id, v_base, v_pct, v_val,
         now() + make_interval(days => coalesce(v_cfg.dias_retencao, 7)))
      on conflict (cobranca_id) do nothing;

    elsif tg_op = 'UPDATE' and new.status in ('refunded','charged_back','cancelled')
          and old.status is distinct from new.status then
      update public.comissoes
         set status = 'cancelada', cancelada_em = now()
       where cobranca_id = new.id and status = 'retida';
    end if;
  exception when others then
    raise warning '[afiliados] comissão não gravada para cobrança %: %', new.id, sqlerrm;
  end;
  return new;
end $$;

drop trigger if exists afl_cobranca_comissao on public.cobrancas;
create trigger afl_cobranca_comissao
  after insert or update of status on public.cobrancas
  for each row execute function public.afl_tg_cobranca_comissao();

-- 8) FUNÇÕES DO PAINEL (usuário logado) -------------------------------
create or replace function public.afiliado_painel()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_af  public.afiliados%rowtype;
  v_cfg public.afiliados_config%rowtype;
begin
  if v_uid is null then
    raise exception 'nao_autenticado';
  end if;
  select * into v_cfg from public.afiliados_config where id = 1;
  select * into v_af from public.afiliados where user_id = v_uid;

  return jsonb_build_object(
    'regras', jsonb_build_object(
      'pct_padrao', v_cfg.pct_padrao, 'pct_virejogo', v_cfg.pct_virejogo,
      'dias_retencao', v_cfg.dias_retencao, 'saque_minimo', v_cfg.saque_minimo),
    'cadastro', case when v_af.user_id is null then null else jsonb_build_object(
      'codigo', v_af.codigo, 'nome', v_af.nome, 'email', v_af.email,
      'pix_chave', v_af.pix_chave, 'status', v_af.status, 'criado_em', v_af.criado_em) end,
    'resumo', (
      select jsonb_build_object(
        'retido',     coalesce(sum(valor) filter (where status = 'retida' and libera_em >  now()), 0),
        'disponivel', coalesce(sum(valor) filter (where status = 'retida' and libera_em <= now()), 0),
        'em_saque',   coalesce(sum(valor) filter (where status = 'em_saque'), 0),
        'pago',       coalesce(sum(valor) filter (where status = 'paga'), 0),
        'vendas',     count(*) filter (where status <> 'cancelada'))
      from public.comissoes where afiliado_user_id = v_uid),
    'comissoes', coalesce((
      select jsonb_agg(x order by x.criado_em desc) from (
        select c.id, c.criado_em, c.valor_base, c.percentual, c.valor, c.libera_em,
               case when c.status = 'retida' and c.libera_em <= now() then 'disponivel'
                    else c.status end as status,
               coalesce(p.nome, 'Produto #' || c.produto_id) as produto
          from public.comissoes c
          left join public.produtos p on p.id = c.produto_id
         where c.afiliado_user_id = v_uid
         order by c.criado_em desc
         limit 50) x), '[]'::jsonb),
    'saques', coalesce((
      select jsonb_agg(s order by s.criado_em desc) from (
        select id, valor, status, criado_em, resolvido_em
          from public.saques_afiliado
         where afiliado_user_id = v_uid
         order by criado_em desc
         limit 20) s), '[]'::jsonb)
  );
end $$;

create or replace function public.afiliado_cadastrar(
  p_nome text, p_codigo text, p_pix text, p_aceite boolean)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_uid    uuid := auth.uid();
  v_email  text;
  v_nome   text := trim(coalesce(p_nome, ''));
  v_codigo text := upper(trim(coalesce(p_codigo, '')));
  v_pix    text := nullif(trim(coalesce(p_pix, '')), '');
begin
  if v_uid is null then raise exception 'nao_autenticado'; end if;
  if length(v_nome) < 2 or length(v_nome) > 80 then raise exception 'nome_invalido'; end if;
  if v_pix is not null and length(v_pix) > 140 then raise exception 'pix_invalido'; end if;

  -- já é afiliado: só atualiza nome e Pix (o código não muda, para não quebrar links)
  if exists (select 1 from public.afiliados where user_id = v_uid) then
    update public.afiliados set nome = v_nome, pix_chave = v_pix where user_id = v_uid;
    return public.afiliado_painel();
  end if;

  if coalesce(p_aceite, false) is not true then raise exception 'aceite_obrigatorio'; end if;
  if v_codigo !~ '^[A-Z0-9]{3,20}$' then raise exception 'codigo_invalido'; end if;
  if exists (select 1 from public.vendedores where upper(codigo_ranking) = v_codigo) then
    raise exception 'codigo_em_uso';
  end if;

  select email into v_email from auth.users where id = v_uid;
  if v_email is null then raise exception 'nao_autenticado'; end if;

  insert into public.vendedores (codigo_ranking, nome_vendedor) values (v_codigo, v_nome);
  insert into public.afiliados (user_id, codigo, nome, email, pix_chave)
  values (v_uid, v_codigo, v_nome, lower(v_email), v_pix);

  return public.afiliado_painel();
end $$;

create or replace function public.afiliado_pedir_saque()
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_uid  uuid := auth.uid();
  v_af   public.afiliados%rowtype;
  v_cfg  public.afiliados_config%rowtype;
  v_total numeric;
  v_saque bigint;
begin
  if v_uid is null then raise exception 'nao_autenticado'; end if;
  select * into v_af from public.afiliados where user_id = v_uid for update;
  if not found then raise exception 'nao_afiliado'; end if;
  if v_af.status <> 'ativo' then raise exception 'bloqueado'; end if;
  if v_af.pix_chave is null then raise exception 'sem_pix'; end if;
  if exists (select 1 from public.saques_afiliado
              where afiliado_user_id = v_uid and status = 'pendente') then
    raise exception 'saque_pendente';
  end if;

  select * into v_cfg from public.afiliados_config where id = 1;
  perform 1 from public.comissoes
    where afiliado_user_id = v_uid and status = 'retida' and libera_em <= now()
    for update;
  select coalesce(sum(valor), 0) into v_total from public.comissoes
    where afiliado_user_id = v_uid and status = 'retida' and libera_em <= now();
  if v_total < v_cfg.saque_minimo then raise exception 'abaixo_minimo'; end if;

  insert into public.saques_afiliado (afiliado_user_id, valor, pix_chave)
  values (v_uid, v_total, v_af.pix_chave)
  returning id into v_saque;

  update public.comissoes set status = 'em_saque', saque_id = v_saque
   where afiliado_user_id = v_uid and status = 'retida' and libera_em <= now();

  return public.afiliado_painel();
end $$;

-- 9) ADMINISTRAÇÃO (só no SQL Editor) ---------------------------------
create or replace function public.afl_admin_saque_pago(p_saque_id bigint, p_obs text default null)
returns text language plpgsql security definer set search_path = public as $$
begin
  update public.saques_afiliado set status = 'pago', resolvido_em = now(), obs = p_obs
   where id = p_saque_id and status = 'pendente';
  if not found then return 'Saque ' || p_saque_id || ' não está pendente.'; end if;
  update public.comissoes set status = 'paga' where saque_id = p_saque_id and status = 'em_saque';
  return 'Saque ' || p_saque_id || ' marcado como pago.';
end $$;

create or replace function public.afl_admin_saque_recusar(p_saque_id bigint, p_obs text default null)
returns text language plpgsql security definer set search_path = public as $$
begin
  update public.saques_afiliado set status = 'recusado', resolvido_em = now(), obs = p_obs
   where id = p_saque_id and status = 'pendente';
  if not found then return 'Saque ' || p_saque_id || ' não está pendente.'; end if;
  -- as comissões voltam a ficar disponíveis
  update public.comissoes set status = 'retida', saque_id = null
   where saque_id = p_saque_id and status = 'em_saque';
  return 'Saque ' || p_saque_id || ' recusado; comissões voltaram ao saldo.';
end $$;

create or replace view public.afl_saques_pendentes as
  select s.id as saque_id, s.criado_em, a.nome, a.email, a.codigo,
         s.pix_chave, s.valor,
         (select count(*) from public.comissoes c where c.saque_id = s.id) as vendas
    from public.saques_afiliado s
    join public.afiliados a on a.user_id = s.afiliado_user_id
   where s.status = 'pendente'
   order by s.criado_em;

-- Permissões: o Supabase libera funções novas para todos por padrão. Fecha tudo
-- e abre só o que o painel precisa, e só para quem está logado.
revoke all on public.afl_saques_pendentes from anon, authenticated;
revoke execute on function public.afl_base_comissao(numeric, text)        from public, anon, authenticated;
revoke execute on function public.afl_percentual(bigint)                  from public, anon, authenticated;
revoke execute on function public.afl_tg_cobranca_comissao()              from public, anon, authenticated;
revoke execute on function public.afl_admin_saque_pago(bigint, text)      from public, anon, authenticated;
revoke execute on function public.afl_admin_saque_recusar(bigint, text)   from public, anon, authenticated;
revoke execute on function public.afiliado_painel()                       from public, anon;
revoke execute on function public.afiliado_cadastrar(text, text, text, boolean) from public, anon;
revoke execute on function public.afiliado_pedir_saque()                  from public, anon;
grant  execute on function public.afiliado_painel()                       to authenticated;
grant  execute on function public.afiliado_cadastrar(text, text, text, boolean) to authenticated;
grant  execute on function public.afiliado_pedir_saque()                  to authenticated;

-- CONFERÊNCIA (o SQL Editor mostra só este resultado) -----------------
select
  (select count(*) from information_schema.tables
    where table_schema = 'public'
      and table_name in ('afiliados','afiliados_config','afiliados_regras','comissoes','saques_afiliado')) as tabelas_ok_5,
  (select count(*) from pg_trigger where tgname = 'afl_cobranca_comissao')                              as gatilho_ok_1,
  (select pct_padrao || '% / Vire Jogo ' || pct_virejogo || '% / ' || dias_retencao || ' dias / mín. R$ ' || saque_minimo
     from public.afiliados_config where id = 1)                                                        as regras;
