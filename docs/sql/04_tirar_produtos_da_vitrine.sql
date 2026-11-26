-- =============================================================================
-- 04_tirar_produtos_da_vitrine.sql
-- Projeto Supabase da BrooStore: gyepvrzkwesohbagpgfa
-- (https://supabase.com/dashboard/project/gyepvrzkwesohbagpgfa/sql/new)
--
-- Tira da loja (vitrine, busca e página do produto) estes três produtos:
--   1) Física Geral - Teoria do Tudo
--   2) TESTE - Pagamento R$ 1,00 (id 98), que aparecia na capa
--   3) Videogame - Da nostalgia ao futuro (livro do Leal, em reedição)
--
-- NÃO APAGA NADA: só marca active = false. Avaliações, vendas e cobranças
-- continuam intactas e o produto volta com um único UPDATE (ver o fim).
-- Pode rodar mais de uma vez: quem já está inativo não muda.
-- A loja lê o Supabase direto, então some na hora (sem deploy).
-- =============================================================================

-- PASSO 1 (opcional, só leitura): rode SOZINHO antes, para conferir o que será
-- atingido. Selecione só estas linhas e clique em Run.
-- select id, title, price, tipo, active
-- from public.products
-- where id = 98
--    or title ilike '%f_sica geral%'
--    or title ilike '%teoria do tudo%'
--    or title ilike '%nostalgia ao futuro%'
--    or title ilike '%vide_game%nostalgia%'
-- order by id;

-- PASSO 2: tira da vitrine
update public.products
set active = false
where active is distinct from false
  and (
       id = 98
    or title ilike '%f_sica geral%'
    or title ilike '%teoria do tudo%'
    or title ilike '%nostalgia ao futuro%'
    or title ilike '%vide_game%nostalgia%'
  );

-- PASSO 3: conferência (o SQL Editor mostra só este resultado).
-- Esperado: 3 linhas, todas com active = false.
select id, title, price, tipo, active
from public.products
where id = 98
   or title ilike '%f_sica geral%'
   or title ilike '%teoria do tudo%'
   or title ilike '%nostalgia ao futuro%'
   or title ilike '%vide_game%nostalgia%'
order by id;

-- ---------- VOLTAR um produto para a loja (ex.: quando a reedição ficar pronta) ----------
-- update public.products set active = true where id = <ID>;
