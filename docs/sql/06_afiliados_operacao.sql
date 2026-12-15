-- =====================================================================
-- 06_afiliados_operacao.sql  ·  Consultas do dia a dia (NÃO rode inteiro)
-- ONDE: Supabase da BrooStore (gyepvrzkwesohbagpgfa)
-- Selecione só o bloco que quer e clique em Run.
-- =====================================================================

-- A) Saques para pagar esta semana (faça o Pix para a chave mostrada)
select * from public.afl_saques_pendentes;

-- B) Depois de fazer o Pix: marque como pago (troque o 123 pelo saque_id)
select public.afl_admin_saque_pago(123, 'Pix feito em dd/mm');

-- C) Recusar um saque (as comissões voltam para o saldo do afiliado)
select public.afl_admin_saque_recusar(123, 'Chave Pix inválida, corrija no painel');

-- D) Reembolso de uma venda: marque a cobrança; a comissão retida é cancelada sozinha
update public.cobrancas set status = 'refunded' where external_reference = 'COLE-AQUI';

-- E) Vendas por afiliado (visão geral)
select a.codigo, a.nome, a.status,
       count(c.*) filter (where c.status <> 'cancelada')             as vendas,
       coalesce(sum(c.valor) filter (where c.status = 'retida'), 0)   as a_liberar_ou_disponivel,
       coalesce(sum(c.valor) filter (where c.status = 'em_saque'), 0) as em_saque,
       coalesce(sum(c.valor) filter (where c.status = 'paga'), 0)     as pago
  from public.afiliados a
  left join public.comissoes c on c.afiliado_user_id = a.user_id
 group by a.codigo, a.nome, a.status
 order by vendas desc;

-- F) Bloquear um afiliado (deixa de gerar comissão nova; o link continua funcionando)
update public.afiliados set status = 'bloqueado' where codigo = 'CODIGO';

-- G) Percentual especial para um produto (sobrepõe 30% / 20%)
insert into public.afiliados_regras (produto_id, percentual, obs) values (123, 40, 'lançamento')
on conflict (produto_id) do update set percentual = excluded.percentual, obs = excluded.obs;

-- H) Mudar as regras gerais
update public.afiliados_config set pct_padrao = 30, pct_virejogo = 20, dias_retencao = 7, saque_minimo = 50 where id = 1;
