-- =====================================================================
-- 07d_comissao_publica.sql  ·  Comissão de cada produto, visível para todos
-- ONDE: Supabase da BrooStore (gyepvrzkwesohbagpgfa), no computador.
-- Precisa do 07_taxa_loja_afiliados.sql já rodado.
--
-- Cria afl_comissoes_publicas(): para cada produto ativo, devolve a taxa
-- da loja, o percentual do afiliado e quanto ele ganha numa venda pelo
-- preço de vitrine. Só leitura; não expõe autor, e-mail nem vendas.
-- O site usa na página do produto e na página de afiliados.
-- Pode rodar de novo sem problema.
-- =====================================================================

do $$
begin
  if to_regprocedure('public.afl_taxa_loja(bigint, timestamptz)') is null then
    raise exception 'Rode antes o 07_taxa_loja_afiliados.sql (ou você está no projeto errado).';
  end if;
end $$;

create or replace function public.afl_comissoes_publicas(p_ids bigint[] default null)
returns table (produto_id bigint, titulo text, tipo text, preco numeric,
               taxa_loja numeric, percentual numeric, ganho numeric)
language sql stable security definer set search_path = public as $$
  select x.id, x.title::text, x.tipo::text, x.price::numeric,
         t.taxa, p.pct,
         round(x.price::numeric * (1 - t.taxa / 100) * p.pct / 100, 2)
    from public.products x
    cross join lateral (select public.afl_taxa_loja(x.id) as taxa) t
    cross join lateral (select public.afl_percentual(x.id) as pct) p
   where coalesce(x.active, true)
     and x.price > 0
     and (p_ids is null or x.id = any(p_ids))
   order by 7 desc, 2
   limit 500
$$;

revoke execute on function public.afl_comissoes_publicas(bigint[]) from public;
grant  execute on function public.afl_comissoes_publicas(bigint[]) to anon, authenticated;

-- CONFERÊNCIA: os produtos e quanto cada um paga ao afiliado
select produto_id, titulo, preco, taxa_loja, percentual, ganho
  from public.afl_comissoes_publicas()
 limit 20;
