-- 09_broostock_vitrine_preco.sql · BrooStock: preço novo e card na vitrine
-- ONDE RODAR: Supabase da BROOSTORE (gyepvrzkwesohbagpgfa), SQL Editor, NO COMPUTADOR.
--
-- O que faz (pode rodar de novo; não apaga nada):
--   1) Acha os planos do BrooStock pela tabela planos_assinatura (app = 'broostock',
--      30 e 365 dias). Não depende de saber os ids.
--   2) Preço novo: mensal R$ 39,90 · anual R$ 358,80 (R$ 29,90/mês).
--   3) Coloca os dois planos na vitrine (tabela products), como produto da loja
--      (author_id vazio = sem taxa de autor), tipo 'assinatura'.
--   4) Comissão de afiliado: 20% nos dois planos.
-- O checkout lê o preço de products: a partir daqui, a loja e o próprio BrooStock
-- cobram o valor novo.

-- 0) A regra de products.tipo aceitava só 'digital' e 'fisico'; o código da loja usa também
--    ebook, game, app e assinatura. Ampliar não afeta nenhum produto existente.
alter table public.products drop constraint if exists products_tipo_check;
alter table public.products add constraint products_tipo_check
  check (tipo = any (array['digital','fisico','ebook','game','app','assinatura']));

do $$
declare
  v_mensal integer; v_anual integer;
begin
  select produto_id into v_mensal from public.planos_assinatura where app = 'broostock' and dias = 30  order by produto_id limit 1;
  select produto_id into v_anual  from public.planos_assinatura where app = 'broostock' and dias = 365 order by produto_id limit 1;
  if v_mensal is null or v_anual is null then
    raise exception 'Não achei os planos do BrooStock em planos_assinatura (app = broostock, 30 e 365 dias). Nada foi alterado.';
  end if;

  update public.produtos set preco = 39.90,  nome = 'BrooStock · Plano Mensal' where id = v_mensal;
  update public.produtos set preco = 358.80, nome = 'BrooStock · Plano Anual'  where id = v_anual;

  insert into public.products (id, title, author, price, original_price, image_url, category, descricao,
                               active, classificacao, tipo, entrega, author_id)
  values
   (v_mensal, 'BrooStock · Plano Mensal', 'Broo Technology', 39.90, null,
    'https://broostore.com.br/capas/broostock-mensal.webp', 'Gestão',
    'Controle de estoque e lucro real para MEI e pequeno negócio, no celular e no computador. ' ||
    'O lucro já sai com as taxas do cartão e do Pix, o custo dos produtos e as suas despesas descontados. ' ||
    'Acompanha o limite anual do MEI, lembra o DAS e mostra o faturamento pronto para a declaração anual. ' ||
    'Alertas de estoque baixo e catálogo online para seus clientes. ' ||
    'Como ativar: depois do pagamento, crie sua conta em brootechstock.netlify.app com o MESMO e-mail da compra. A liberação é automática. Renova a cada 30 dias.',
    true, 'L', 'assinatura', 'pdf', null),
   (v_anual, 'BrooStock · Plano Anual', 'Broo Technology', 358.80, 478.80,
    'https://broostore.com.br/capas/broostock-anual.webp', 'Gestão',
    'Tudo do plano mensal por R$ 29,90 por mês, em uma cobrança única de R$ 358,80 por 12 meses (parcele no cartão). ' ||
    'Controle de estoque e lucro real para MEI: taxas, custo e despesas descontados, limite do MEI, lembrete do DAS e faturamento para a declaração. ' ||
    'Como ativar: depois do pagamento, crie sua conta em brootechstock.netlify.app com o MESMO e-mail da compra. A liberação é automática.',
    true, 'L', 'assinatura', 'pdf', null)
  on conflict (id) do update set
    title = excluded.title, author = excluded.author, price = excluded.price, original_price = excluded.original_price,
    image_url = excluded.image_url, category = excluded.category, descricao = excluded.descricao,
    active = true, tipo = 'assinatura';

  -- a vitrine numera produtos novos sozinha: garante que o próximo número não bata nos planos
  if pg_get_serial_sequence('public.products', 'id') is not null then
    perform setval(pg_get_serial_sequence('public.products', 'id'),
                   greatest((select max(id) from public.products), 1));
  end if;

  insert into public.afiliados_regras (produto_id, percentual, obs)
  values (v_mensal, 20, 'BrooStock: produto da loja, 20%'), (v_anual, 20, 'BrooStock: produto da loja, 20%')
  on conflict (produto_id) do update set percentual = excluded.percentual, obs = excluded.obs;
end $$;

-- CONFERÊNCIA (o SQL Editor mostra só este resultado)
select p.id, p.title, p.price as preco_vitrine, q.preco as preco_checkout, pa.dias,
       r.percentual as comissao_afiliado, p.active as na_vitrine
  from public.planos_assinatura pa
  join public.produtos q on q.id = pa.produto_id
  left join public.products p on p.id = pa.produto_id
  left join public.afiliados_regras r on r.produto_id = pa.produto_id
 where pa.app = 'broostock'
 order by pa.dias;
