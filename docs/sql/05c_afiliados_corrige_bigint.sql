-- =====================================================================
-- 05c_afiliados_corrige_bigint.sql  ·  Correção do 05_afiliados.sql
-- ONDE: Supabase da BrooStore (gyepvrzkwesohbagpgfa)
--
-- O problema: em produção cobrancas.product_id é bigint, e a função
-- afl_percentual foi criada recebendo integer. O gatilho dava erro ao
-- chamá-la e (como foi feito para nunca travar o pagamento) só avisava no log,
-- sem gravar a comissão.
--
-- O que faz: troca a função para bigint, ajusta as colunas da tabela comissoes
-- e gera as comissões que ficaram para trás (vendas pagas com afiliado cadastrado
-- e sem comissão). Pode rodar de novo sem problema.
-- =====================================================================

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
revoke execute on function public.afl_percentual(bigint) from public, anon, authenticated;

alter table public.comissoes alter column cobranca_id type bigint;
alter table public.comissoes alter column produto_id  type bigint;

-- Comissões que ficaram para trás (mesmas regras do gatilho)
insert into public.comissoes
  (cobranca_id, afiliado_user_id, produto_id, valor_base, percentual, valor, libera_em)
select b.id, a.user_id, b.product_id,
       public.afl_base_comissao(b.valor::numeric, b.observacoes),
       public.afl_percentual(b.product_id),
       round(public.afl_base_comissao(b.valor::numeric, b.observacoes) * public.afl_percentual(b.product_id) / 100, 2),
       now() + make_interval(days => (select dias_retencao from public.afiliados_config where id = 1))
  from public.cobrancas b
  join public.afiliados a on a.codigo = b.vendedor_codigo and a.status = 'ativo'
 where b.status in ('approved','delivered')
   and b.data_criacao >= a.criado_em - interval '1 day'
   and lower(trim(a.email)) <> lower(trim(coalesce(b.cliente_email, '')))
   and not exists (select 1 from public.comissoes c where c.cobranca_id = b.id)
   and round(public.afl_base_comissao(b.valor::numeric, b.observacoes) * public.afl_percentual(b.product_id) / 100, 2) > 0;

-- CONFERÊNCIA: a última venda e a comissão dela
select b.id, b.status, b.vendedor_codigo, c.valor, c.status as comissao, c.libera_em,
       lower(trim(a.email)) = lower(trim(b.cliente_email)) as autoindicacao
  from public.cobrancas b
  left join public.comissoes c on c.cobranca_id = b.id
  left join public.afiliados a on a.codigo = b.vendedor_codigo
 order by b.id desc limit 1;
