-- 07e_limite_comissao_30.sql · Comissão de afiliado escolhida pelo autor: de 0 a 30%
-- ONDE: Supabase da BrooStore (gyepvrzkwesohbagpgfa). Pode rodar de novo.
-- O site promete "até 30%"; o banco passa a recusar qualquer valor acima disso.
update public.products set afiliado_pct = 30 where afiliado_pct > 30;
alter table public.products drop constraint if exists products_afiliado_pct_faixa;
alter table public.products add constraint products_afiliado_pct_faixa
  check (afiliado_pct >= 0 and afiliado_pct <= 30);
select max(afiliado_pct) as maior_percentual, count(*) as produtos from public.products;
