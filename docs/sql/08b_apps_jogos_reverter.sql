-- 08b_apps_jogos_reverter.sql · Desfaz o 08 (Supabase da BrooStore, gyepvrzkwesohbagpgfa)
-- Tira os gatilhos e as funções do autor. MANTÉM as colunas, as tabelas downloads
-- e produto_revisoes e o bucket (nada do que já foi vendido se perde).
-- Atenção: sem o gatilho, app/jogo não aprovado pode ficar ativo se alguém ativar.
drop trigger if exists prod_guarda_revisao on public.products;
drop trigger if exists cob_revoga_entrega on public.cobrancas;
drop function if exists public.prod_tg_guarda_revisao();
drop function if exists public.cob_tg_revoga_entrega();
drop function if exists public.autor_liberar_aparelhos(integer);
drop function if exists public.autor_revogar_chave(integer, boolean);
drop function if exists public.autor_chaves(bigint);
drop function if exists public.autor_dono(bigint);
drop policy if exists "apps_arquivos_autor_envia" on storage.objects;
drop policy if exists "apps_arquivos_autor_apaga" on storage.objects;
select 'revertido: gatilhos e funções do 08 removidos' as resultado;
