-- =====================================================================
-- 07_taxa_loja_afiliados.sql  ·  Taxa da loja (15%) + comissão escolhida pelo dono
-- ---------------------------------------------------------------------
-- ONDE RODAR: Supabase da BrooStore  →  projeto gyepvrzkwesohbagpgfa
--             https://supabase.com/dashboard/project/gyepvrzkwesohbagpgfa/sql
--             Rode NO COMPUTADOR (o editor do celular estraga os parênteses).
--
-- A REGRA (modelo Hotmart):
--   1. A loja tira a taxa dela do preço pago (15% para criadores; 0% nos
--      produtos da própria loja).
--   2. Do que sobra, sai a comissão do afiliado, no percentual que o DONO
--      do produto escolheu (products.afiliado_pct: 0, 10, 20, 30…).
--   3. O resto é do dono.
--   Produtos da loja: e-books 30%, Vire Jogo 20% (como hoje).
--   afiliados_regras continua mandando em tudo (ex.: lotes do Vire Jogo a 0%).
--
-- O QUE FAZ (tudo aditivo):
--   - afiliados_config: taxa_loja (15), taxa_antiga (25) e taxa_nova_desde
--     (agora). Vendas de autores ANTES de hoje continuam com 25%, como diziam
--     os termos aceitos na época.
--   - afiliados_config.autores_loja: contas cujos produtos são da loja.
--   - products.afiliado_pct (0–50, padrão 0) — o autor escolhe na área dele.
--   - comissoes.taxa_loja — registra a taxa usada em cada comissão.
--   - Gatilho: base da comissão = preço pago − taxa da loja.
--   - afiliado_painel: devolve também a lista de produtos que pagam comissão.
--   - autor_repasse(): o painel do autor passa a ler daqui o que ele tem a
--     receber (preço − taxa − comissões de afiliados).
--
-- Pode rodar de novo sem problema. Reverter: 07b_taxa_loja_reverter.sql
-- =====================================================================

-- 0) TRAVA -------------------------------------------------------------
do $$
begin
  if to_regclass('public.afiliados_config') is null or to_regclass('public.comissoes') is null then
    raise exception 'Rode antes o 05_afiliados.sql (ou você está no projeto errado).';
  end if;
  if to_regclass('public.products') is null or to_regclass('public.sales') is null then
    raise exception 'Projeto errado? Faltam products/sales. Confira se está no Supabase da BrooStore (gyepvrzkwesohbagpgfa).';
  end if;
end $$;

-- 1) CONFIGURAÇÃO --------------------------------------------------------
alter table public.afiliados_config
  add column if not exists taxa_loja       numeric(5,2) not null default 15,
  add column if not exists taxa_antiga     numeric(5,2) not null default 25,
  add column if not exists taxa_nova_desde timestamptz  not null default now(),
  add column if not exists pct_maximo      numeric(5,2) not null default 30,
  add column if not exists autores_loja    uuid[]       not null default '{}';

-- Contas da loja (os produtos delas têm taxa 0 e comissão de 30%).
-- Enquanto esta lista estiver VAZIA, nada muda: todo produto conta como da
-- loja (30% sobre o preço cheio, como antes). A regra nova liga quando você
-- marcar a sua conta (07c_marcar_conta_loja.sql).

-- 2) COMISSÃO ESCOLHIDA PELO DONO ---------------------------------------
alter table public.products
  add column if not exists afiliado_pct numeric(5,2) not null default 0;
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'products_afiliado_pct_faixa') then
    alter table public.products add constraint products_afiliado_pct_faixa
      check (afiliado_pct >= 0 and afiliado_pct <= 50);
  end if;
end $$;

alter table public.comissoes add column if not exists taxa_loja numeric(5,2) not null default 0;

-- 3) QUEM É DA LOJA, QUAL A TAXA, QUAL O PERCENTUAL -----------------------
create or replace function public.afl_eh_da_loja(p_produto_id bigint)
returns boolean language sql stable security definer set search_path = public as $$
  select case
    when (select coalesce(array_length(autores_loja, 1), 0) from public.afiliados_config where id = 1) = 0 then true  -- regra nova ainda desligada
    when not exists (select 1 from public.products x where x.id = p_produto_id) then true  -- só no checkout (Vire Jogo, apps)
    else exists (select 1 from public.products x, public.afiliados_config c
                  where x.id = p_produto_id and c.id = 1
                    and (x.author_id is null or x.author_id = any(c.autores_loja)))
  end
$$;

create or replace function public.afl_taxa_loja(p_produto_id bigint, p_quando timestamptz default now())
returns numeric language sql stable security definer set search_path = public as $$
  select case when public.afl_eh_da_loja(p_produto_id) then 0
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
  -- 1) regra do administrador manda em tudo
  select percentual into v from public.afiliados_regras where produto_id = p_produto_id;
  if found then return v; end if;
  select * into c from public.afiliados_config where id = 1;
  -- 2) produto de criador: o que ele escolheu
  if not public.afl_eh_da_loja(p_produto_id) then
    select afiliado_pct into v from public.products where id = p_produto_id;
    return coalesce(v, 0);
  end if;
  -- 3) produto da loja: Vire Jogo 20%, o resto 30%
  if to_regclass('public.planos_assinatura') is not null then
    if exists (select 1 from public.planos_assinatura
                where produto_id = p_produto_id and app = 'virejogo') then
      return c.pct_virejogo;
    end if;
  end if;
  return c.pct_padrao;
end $$;

-- 4) GATILHO: base = preço pago − taxa da loja ---------------------------
create or replace function public.afl_tg_cobranca_comissao()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_af   public.afiliados%rowtype;
  v_cfg  public.afiliados_config%rowtype;
  v_bruto numeric;
  v_taxa numeric;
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
      v_bruto := public.afl_base_comissao(new.valor::numeric, new.observacoes);
      v_taxa  := public.afl_taxa_loja(new.product_id);
      v_base  := round(v_bruto * (1 - v_taxa / 100), 2);
      v_pct   := public.afl_percentual(new.product_id);
      v_val   := round(v_base * v_pct / 100, 2);
      if v_val <= 0 then
        return new;
      end if;

      insert into public.comissoes
        (cobranca_id, afiliado_user_id, produto_id, valor_base, percentual, valor, libera_em, taxa_loja)
      values
        (new.id, v_af.user_id, new.product_id, v_base, v_pct, v_val,
         now() + make_interval(days => coalesce(v_cfg.dias_retencao, 7)), v_taxa)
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

-- 5) PAINEL DO AFILIADO: + lista de produtos que pagam comissão -----------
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
      'pct_maximo', v_cfg.pct_maximo, 'taxa_loja', v_cfg.taxa_loja,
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
         limit 20) s), '[]'::jsonb),
    -- vitrine do afiliado: o que paga comissão e quanto ele ganha por venda
    'produtos', coalesce((
      select jsonb_agg(y order by y.ganho desc, y.titulo) from (
        select x.id, x.title as titulo, x.price as preco, pc.pct as percentual,
               round(x.price * (1 - public.afl_taxa_loja(x.id) / 100) * pc.pct / 100, 2) as ganho
          from public.products x
          cross join lateral (select public.afl_percentual(x.id) as pct) pc
         where coalesce(x.active, true) and x.price > 0 and pc.pct > 0
         order by 5 desc
         limit 60) y), '[]'::jsonb)
  );
end $$;

-- 6) REPASSE DO AUTOR (painel do autor) ----------------------------------
-- Por produto do autor logado: vendas, bruto, taxa da loja, comissões de
-- afiliados (as não canceladas) e o líquido que é dele.
create or replace function public.autor_repasse()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'nao_autenticado'; end if;
  return (
    with meus as (
      select id, title, price from public.products where author_id = v_uid
    ), vendas as (
      select s.product_id, s.amount::numeric as amount,
             public.afl_taxa_loja(s.product_id, s.created_at) as taxa
        from public.sales s
       where s.status in ('approved','paid')
         and (s.author_id = v_uid or s.product_id in (select id from meus))
    ), por_produto as (
      select v.product_id,
             count(*)                                    as vendas,
             round(sum(v.amount), 2)                     as bruto,
             round(sum(v.amount * v.taxa / 100), 2)      as taxa_loja
        from vendas v group by v.product_id
    ), afl as (
      select c.produto_id, round(sum(c.valor), 2) as comissao
        from public.comissoes c
       where c.status <> 'cancelada'
         and c.produto_id in (select product_id from por_produto)
       group by c.produto_id
    ), linhas as (
      select p.product_id as id,
             coalesce(m.title, 'Produto #' || p.product_id) as titulo,
             p.vendas, p.bruto, p.taxa_loja,
             coalesce(a.comissao, 0) as comissao_afiliados,
             greatest(0, p.bruto - p.taxa_loja - coalesce(a.comissao, 0)) as liquido
        from por_produto p
        left join meus m on m.id = p.product_id
        left join afl a on a.produto_id = p.product_id
    )
    select jsonb_build_object(
      'taxa_loja', (select taxa_loja from public.afiliados_config where id = 1),
      'produtos', coalesce((select jsonb_agg(l order by l.bruto desc) from linhas l), '[]'::jsonb),
      'total', jsonb_build_object(
        'vendas', coalesce((select sum(vendas) from linhas), 0),
        'bruto', coalesce((select sum(bruto) from linhas), 0),
        'taxa_loja', coalesce((select sum(taxa_loja) from linhas), 0),
        'comissao_afiliados', coalesce((select sum(comissao_afiliados) from linhas), 0),
        'liquido', coalesce((select sum(liquido) from linhas), 0)))
  );
end $$;

-- 7) PERMISSÕES ----------------------------------------------------------
revoke execute on function public.afl_eh_da_loja(bigint)               from public, anon, authenticated;
revoke execute on function public.afl_taxa_loja(bigint, timestamptz)   from public, anon, authenticated;
revoke execute on function public.afl_percentual(bigint)               from public, anon, authenticated;
revoke execute on function public.afl_tg_cobranca_comissao()           from public, anon, authenticated;
revoke execute on function public.afiliado_painel()                    from public, anon;
revoke execute on function public.autor_repasse()                      from public, anon;
grant  execute on function public.afiliado_painel()                    to authenticated;
grant  execute on function public.autor_repasse()                      to authenticated;

-- CONFERÊNCIA (o SQL Editor mostra só este resultado) --------------------
-- Uma linha por autor. Me diga qual e-mail é o seu.
select coalesce(u.email, '(sem autor)')                                    as autor,
       count(*)                                                           as produtos,
       bool_or(public.afl_eh_da_loja(x.id))                               as conta_como_loja,
       (select case when coalesce(array_length(autores_loja,1),0) = 0
                    then 'regra nova DESLIGADA (falta marcar a sua conta)'
                    else 'regra nova LIGADA' end
          from public.afiliados_config where id = 1)                      as situacao
  from public.products x
  left join auth.users u on u.id = x.author_id
 group by u.email
 order by 2 desc;
