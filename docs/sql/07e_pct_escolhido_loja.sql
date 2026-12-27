-- 07e · BrooStore (gyepvrzkwesohbagpgfa) · comissão escolhida também nos produtos da loja
-- Antes: produto da conta da loja ignorava o percentual escolhido no painel e pagava 30%.
-- Agora: se o produto tiver percentual escolhido (maior que 0), vale ele.
-- Produtos antigos (0) continuam no padrão: 30%, ou 20% no Vire Jogo.
-- A regra do administrador (afiliados_regras) continua mandando em tudo.
-- Pode rodar de novo sem problema.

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
  select afiliado_pct into v from public.products where id = p_produto_id;
  -- 2) produto de criador: o que ele escolheu
  if not public.afl_eh_da_loja(p_produto_id) then
    return coalesce(v, 0);
  end if;
  -- 3) produto da loja com percentual escolhido no painel
  if coalesce(v, 0) > 0 then return v; end if;
  -- 4) produto da loja sem escolha: Vire Jogo 20%, o resto 30%
  if to_regclass('public.planos_assinatura') is not null then
    if exists (select 1 from public.planos_assinatura
                where produto_id = p_produto_id and app = 'virejogo') then
      return c.pct_virejogo;
    end if;
  end if;
  return c.pct_padrao;
end $$;
revoke execute on function public.afl_percentual(bigint) from public, anon, authenticated;

-- CONFERENCIA: o produto dos 50 prompts deve aparecer com percentual 20 e ganho 5,58
select produto_id, titulo, preco, taxa_loja, percentual, ganho
  from public.afl_comissoes_publicas()
 where titulo ilike '%prompts%';
