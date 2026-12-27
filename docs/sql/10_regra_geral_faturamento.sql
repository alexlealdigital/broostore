-- =====================================================================
-- 10_regra_geral_faturamento.sql · BrooStore (gyepvrzkwesohbagpgfa)
-- Regra geral, igual para todo produto da vitrine (inclusive os da loja):
--   loja fica com 15% · afiliado ganha o percentual escolhido sobre o que sobra · autor recebe o resto.
-- E grava, em cada venda paga, a divisão: empresa · afiliado · autor (base do controle de faturamento).
-- Vendas antigas não mudam: a regra geral vale a partir de agora (regra_geral_desde).
-- Itens que só existem no checkout (apps, Vire Jogo) seguem sem taxa.
-- Pode rodar de novo sem problema. Rodar em duas partes, na ordem.
-- =====================================================================

-- ======================== PARTE 1 de 2 ========================
do $$
begin
  if to_regprocedure('public.afl_taxa_loja(bigint, timestamptz)') is null or to_regclass('public.cobrancas') is null then
    raise exception 'Projeto errado? Confira se está no Supabase da BrooStore (gyepvrzkwesohbagpgfa).';
  end if;
end $$;

alter table public.afiliados_config add column if not exists regra_geral_desde timestamptz;
update public.afiliados_config set regra_geral_desde = now() where id = 1 and regra_geral_desde is null;

-- Produtos da loja sem percentual escolhido: grava o que pagam hoje, para continuarem no programa
update public.products x set afiliado_pct = least(public.afl_percentual(x.id), 30)
 where x.afiliado_pct = 0 and public.afl_eh_da_loja(x.id)
   and not exists (select 1 from public.afiliados_regras r where r.produto_id = x.id);

create or replace function public.afl_taxa_loja(p_produto_id bigint, p_quando timestamptz default now())
returns numeric language sql stable security definer set search_path = public as $$
  select case
    when not exists (select 1 from public.products x where x.id = p_produto_id) then 0
    when public.afl_eh_da_loja(p_produto_id) then
      case when c.regra_geral_desde is not null and p_quando >= c.regra_geral_desde then c.taxa_loja else 0 end
    when p_quando < c.taxa_nova_desde then c.taxa_antiga
    else c.taxa_loja end
    from public.afiliados_config c where c.id = 1
$$;

create or replace function public.afl_percentual(p_produto_id bigint)
returns numeric language plpgsql stable security definer set search_path = public as $$
declare
  v numeric;
  c public.afiliados_config%rowtype;
begin
  select percentual into v from public.afiliados_regras where produto_id = p_produto_id;
  if found then return v; end if;
  select afiliado_pct into v from public.products where id = p_produto_id;
  if found then return coalesce(v, 0); end if;  -- 0 = não participa
  select * into c from public.afiliados_config where id = 1;
  if to_regclass('public.planos_assinatura') is not null then
    if exists (select 1 from public.planos_assinatura where produto_id = p_produto_id and app = 'virejogo') then
      return c.pct_virejogo;
    end if;
  end if;
  return c.pct_padrao;
end $$;
revoke execute on function public.afl_taxa_loja(bigint, timestamptz) from public, anon, authenticated;
revoke execute on function public.afl_percentual(bigint) from public, anon, authenticated;

-- CONFERENCIA 1: prompts (25) ganho 4,74 · O Guardião (10) ganho 10,17
select produto_id, titulo, taxa_loja, percentual, ganho
  from public.afl_comissoes_publicas() where produto_id in (10, 25) order by produto_id;

-- ======================== PARTE 2 de 2 ========================
create table if not exists public.venda_divisao (
  cobranca_id    bigint primary key references public.cobrancas(id) on delete restrict,
  produto_id     bigint,
  autor_id       uuid,
  valor_bruto    numeric(12,2) not null,
  taxa_pct       numeric(5,2)  not null,
  valor_empresa  numeric(12,2) not null,
  valor_afiliado numeric(12,2) not null default 0,
  valor_autor    numeric(12,2) not null default 0,
  status         text not null default 'valida' check (status in ('valida', 'cancelada')),
  criado_em      timestamptz not null default now()
);
alter table public.venda_divisao enable row level security;
revoke all on public.venda_divisao from anon, authenticated;

-- Roda depois do gatilho da comissão (nome em ordem alfabética), para já saber quanto foi ao afiliado
create or replace function public.fat_tg_venda_divisao()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_bruto numeric; v_taxa numeric; v_af numeric; v_autor uuid; v_emp numeric; v_aut numeric;
begin
  begin
    if new.status in ('approved', 'delivered') then
      if tg_op = 'UPDATE' and old.status in ('approved', 'delivered') then return new; end if;
      v_bruto := public.afl_base_comissao(new.valor::numeric, new.observacoes);
      v_taxa  := public.afl_taxa_loja(new.product_id);
      select author_id into v_autor from public.products where id = new.product_id;
      select coalesce(sum(valor), 0) into v_af from public.comissoes
       where cobranca_id = new.id and status <> 'cancelada';
      if v_autor is null then          -- produto sem autor: tudo que sobra é da empresa
        v_aut := 0;
        v_emp := v_bruto - v_af;
      else
        v_emp := round(v_bruto * v_taxa / 100, 2);
        v_aut := v_bruto - v_emp - v_af;
      end if;
      insert into public.venda_divisao (cobranca_id, produto_id, autor_id, valor_bruto, taxa_pct, valor_empresa, valor_afiliado, valor_autor)
      values (new.id, new.product_id, v_autor, v_bruto, v_taxa, v_emp, v_af, v_aut)
      on conflict (cobranca_id) do nothing;
    elsif tg_op = 'UPDATE' and new.status in ('refunded', 'charged_back', 'cancelled') and old.status is distinct from new.status then
      update public.venda_divisao set status = 'cancelada' where cobranca_id = new.id;
    end if;
  exception when others then
    raise warning '[faturamento] divisão não gravada para cobrança %: %', new.id, sqlerrm;
  end;
  return new;
end $$;
revoke execute on function public.fat_tg_venda_divisao() from public, anon, authenticated;

drop trigger if exists zz_fat_venda_divisao on public.cobrancas;
create trigger zz_fat_venda_divisao
  after insert or update of status on public.cobrancas
  for each row execute function public.fat_tg_venda_divisao();

-- Relatório por mês: empresa x autores x afiliados (só pelo SQL Editor)
create or replace view public.faturamento_mensal with (security_invoker = true) as
select date_trunc('month', criado_em at time zone 'America/Sao_Paulo')::date as mes,
       count(*) as vendas,
       sum(valor_bruto) as bruto, sum(valor_empresa) as empresa,
       sum(valor_autor) as autores, sum(valor_afiliado) as afiliados
  from public.venda_divisao where status = 'valida'
 group by 1 order by 1 desc;
revoke all on public.faturamento_mensal from anon, authenticated;

-- CONFERENCIA 2: tabela_1 = 1, gatilho_1 = 1, relatorio_1 = 1
select (select count(*) from information_schema.tables where table_schema = 'public' and table_name = 'venda_divisao') as tabela_1,
       (select count(*) from pg_trigger where tgname = 'zz_fat_venda_divisao') as gatilho_1,
       (select count(*) from information_schema.views where table_schema = 'public' and table_name = 'faturamento_mensal') as relatorio_1;
