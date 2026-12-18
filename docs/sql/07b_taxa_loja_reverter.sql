-- =====================================================================
-- 07b_taxa_loja_reverter.sql  ·  Desfaz o 07 (volta às regras do 05)
-- ONDE: Supabase da BrooStore (gyepvrzkwesohbagpgfa), no computador.
--
-- Volta: percentual fixo (30% / Vire Jogo 20%) sobre o preço cheio, painel
-- do afiliado sem a lista de produtos, e remove autor_repasse.
-- Mantém as colunas novas (products.afiliado_pct, comissoes.taxa_loja e as
-- da configuração) para nada que já esteja no ar quebrar; elas só deixam de
-- ser usadas. As comissões já gravadas não mudam.
-- =====================================================================

drop function if exists public.autor_repasse();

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


drop function if exists public.afl_taxa_loja(bigint, timestamptz);
drop function if exists public.afl_eh_da_loja(bigint);

revoke execute on function public.afl_percentual(bigint)     from public, anon, authenticated;
revoke execute on function public.afl_tg_cobranca_comissao() from public, anon, authenticated;
revoke execute on function public.afiliado_painel()          from public, anon;
grant  execute on function public.afiliado_painel()          to authenticated;

select 'revertido: comissão volta a ' || pct_padrao || '% / Vire Jogo ' || pct_virejogo || '% sobre o preço cheio' as resultado
  from public.afiliados_config where id = 1;
