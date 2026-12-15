-- =====================================================================
-- 05b_afiliados_reverter.sql  ·  Desfaz o 05_afiliados.sql
-- ONDE: Supabase da BrooStore (gyepvrzkwesohbagpgfa)
-- ATENÇÃO: apaga comissões e saques registrados. Use só se for desistir do
-- programa. Os códigos criados em "vendedores" ficam (o histórico de
-- cobrancas.vendedor_codigo aponta para eles).
-- =====================================================================
drop trigger  if exists afl_cobranca_comissao on public.cobrancas;
drop view     if exists public.afl_saques_pendentes;
drop function if exists public.afiliado_pedir_saque();
drop function if exists public.afiliado_cadastrar(text, text, text, boolean);
drop function if exists public.afiliado_painel();
drop function if exists public.afl_admin_saque_pago(bigint, text);
drop function if exists public.afl_admin_saque_recusar(bigint, text);
drop function if exists public.afl_tg_cobranca_comissao();
drop function if exists public.afl_percentual(integer);
drop function if exists public.afl_base_comissao(numeric, text);
drop table    if exists public.comissoes;
drop table    if exists public.saques_afiliado;
drop table    if exists public.afiliados_regras;
drop table    if exists public.afiliados;
drop table    if exists public.afiliados_config;
select 'programa de afiliados removido' as resultado;
