-- =====================================================================
-- 08_apps_jogos_criadores.sql  ·  Apps e jogos de criadores na BrooStore
-- ---------------------------------------------------------------------
-- ONDE RODAR: Supabase da BrooStore  →  projeto gyepvrzkwesohbagpgfa
--             SQL Editor, NO COMPUTADOR (o editor do celular estraga o texto).
--
-- O QUE FAZ (tudo aditivo; o que vende hoje não muda):
--   products   + forma de entrega (pdf | arquivo | chave), plataformas,
--                arquivo enviado e arquivo APROVADO, configuração da chave,
--                revisão (status, nota, data) e
--                "liberado" (já aprovado alguma vez = pode vender).
--   produtos   + entrega, arquivo_path (cópia que o checkout usa).
--   downloads  link pessoal de download por compra (token guardado só como hash).
--   produto_revisoes  histórico de envios e decisões.
--   Gatilho em products: o autor não aprova o próprio produto; app/jogo só fica
--                ativo depois de aprovado; arquivo novo volta para revisão
--                (o aprovado continua à venda).
--   Gatilho em cobrancas: reembolso/estorno revoga a chave e os downloads.
--   Bucket privado apps-arquivos (até 200 MB; o autor só envia na pasta dele).
--   Funções do painel do autor: autor_chaves, autor_revogar_chave,
--                autor_liberar_aparelhos.
--   Produtos que já existem ficam: entrega = 'pdf', revisão 'aprovado', liberado.
--
-- Pode rodar de novo sem problema. Reverter: 08b_apps_jogos_reverter.sql
-- =====================================================================

-- 0) TRAVA ----------------------------------------------------------------
do $$
begin
  if to_regclass('public.products') is null or to_regclass('public.produtos') is null
     or to_regclass('public.cobrancas') is null or to_regclass('public.chaves_licenca') is null then
    raise exception 'Projeto errado? Faltam products/produtos/cobrancas/chaves_licenca. Confira se está no Supabase da BrooStore (gyepvrzkwesohbagpgfa).';
  end if;
end $$;

-- 1) PRODUCTS (o que o autor cadastra) ------------------------------------
alter table public.products
  add column if not exists link               text,
  add column if not exists entrega            text        not null default 'pdf',
  add column if not exists plataformas        text[]      not null default '{}',
  add column if not exists arquivo_path       text,
  add column if not exists arquivo_nome       text,
  add column if not exists arquivo_bytes      bigint,
  add column if not exists arquivo_sha256     text,
  add column if not exists versao             text,
  add column if not exists arquivo_aprovado_path   text,
  add column if not exists arquivo_aprovado_nome   text,
  add column if not exists arquivo_aprovado_sha256 text,
  add column if not exists arquivo_aprovado_bytes  bigint,
  add column if not exists versao_aprovada    text,
  add column if not exists chave_dias         integer,
  add column if not exists chave_aparelhos    integer     not null default 1,
  add column if not exists chave_prefixo      text        not null default 'BROO',
  add column if not exists requisitos         text,
  add column if not exists suporte_email      text,
  add column if not exists revisao_status     text        not null default 'aprovado',
  add column if not exists revisao_nota       text,
  add column if not exists revisado_em        timestamptz,
  add column if not exists liberado           boolean     not null default true;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'products_entrega_valida') then
    alter table public.products add constraint products_entrega_valida
      check (entrega in ('pdf','arquivo','chave'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'products_revisao_valida') then
    alter table public.products add constraint products_revisao_valida
      check (revisao_status in ('rascunho','em_revisao','aprovado','reprovado'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'products_chave_config') then
    alter table public.products add constraint products_chave_config
      check (chave_aparelhos between 1 and 5
             and (chave_dias is null or chave_dias between 1 and 3650)
             and chave_prefixo ~ '^[A-Z0-9]{2,8}$');
  end if;
  if not exists (select 1 from pg_constraint where conname = 'products_textos_curtos') then
    alter table public.products add constraint products_textos_curtos
      check (coalesce(length(requisitos), 0) <= 400
             and coalesce(length(versao), 0) <= 30
             and plataformas <@ array['web','android','windows','mac','linux']::text[]);
  end if;
end $$;

-- 2) PRODUTOS (cópia que o checkout e o worker usam) ----------------------
alter table public.produtos
  add column if not exists entrega      varchar(20),
  add column if not exists arquivo_path varchar(500);

-- 3) DOWNLOADS E HISTÓRICO DE REVISÃO -------------------------------------
create table if not exists public.downloads (
  id            serial primary key,
  cobranca_id   integer not null unique,
  produto_id    integer not null,
  token_hash    varchar(64) not null unique,
  expira_em     timestamp not null,
  usos          integer not null default 0,
  max_usos      integer not null default 5,
  revogado      boolean not null default false,
  criado_em     timestamp not null default (now() at time zone 'utc'),
  ultimo_uso_em timestamp
);
create index if not exists downloads_produto_idx on public.downloads (produto_id);
alter table public.downloads enable row level security;

create table if not exists public.produto_revisoes (
  id          bigserial primary key,
  produto_id  bigint not null,
  versao      text,
  arquivo_path text,
  sha256      text,
  status      text not null check (status in ('enviado','aprovado','reprovado')),
  nota        text,
  revisor     text,
  criado_em   timestamptz not null default now()
);
create index if not exists produto_revisoes_produto_idx on public.produto_revisoes (produto_id, criado_em desc);
alter table public.produto_revisoes enable row level security;
revoke all on public.downloads, public.produto_revisoes from anon, authenticated;

-- 4) GUARDA DOS PRODUTOS ---------------------------------------------------
-- Vale só para quem chega com login de usuário (o autor). O servidor (service
-- role) e o SQL Editor passam direto: é por eles que a aprovação acontece.
create or replace function public.prod_tg_guarda_revisao()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_autor boolean := auth.uid() is not null;
  v_mudou_entrega boolean;
begin
  if v_autor then
    -- campos que só o administrador mexe
    if tg_op = 'UPDATE' then
      new.revisao_nota            := old.revisao_nota;
      new.revisado_em             := old.revisado_em;
      new.liberado                := old.liberado;
      new.arquivo_aprovado_path   := old.arquivo_aprovado_path;
      new.arquivo_aprovado_nome   := old.arquivo_aprovado_nome;
      new.arquivo_aprovado_sha256 := old.arquivo_aprovado_sha256;
      new.arquivo_aprovado_bytes  := old.arquivo_aprovado_bytes;
      new.versao_aprovada         := old.versao_aprovada;
    else
      new.revisao_nota := null; new.revisado_em := null;
      new.arquivo_aprovado_path := null; new.arquivo_aprovado_nome := null;
      new.arquivo_aprovado_sha256 := null; new.arquivo_aprovado_bytes := null;
      new.versao_aprovada := null;
      new.liberado := (new.entrega = 'pdf');
    end if;

    if new.entrega = 'pdf' then
      new.revisao_status := 'aprovado';
      if tg_op = 'UPDATE' and old.entrega <> 'pdf' then new.liberado := false; end if;
    else
      -- o autor só escolhe entre rascunho e "enviar para revisão"
      if new.revisao_status not in ('rascunho','em_revisao') then
        new.revisao_status := case when tg_op = 'UPDATE' then old.revisao_status else 'em_revisao' end;
      end if;
      if tg_op = 'UPDATE' then
        v_mudou_entrega := new.entrega is distinct from old.entrega;
        if v_mudou_entrega or new.arquivo_sha256 is distinct from old.arquivo_sha256
           or new.versao is distinct from old.versao
           or new.chave_dias is distinct from old.chave_dias
           or new.chave_aparelhos is distinct from old.chave_aparelhos then
          if new.revisao_status <> 'rascunho' then new.revisao_status := 'em_revisao'; end if;
        end if;
        -- trocou a forma de entrega: o que foi aprovado antes não vale mais
        if v_mudou_entrega then new.liberado := false; end if;
      end if;
    end if;
  end if;

  -- app/jogo só aparece na vitrine se já foi aprovado alguma vez
  if new.entrega <> 'pdf' and not new.liberado then
    new.active := false;
  end if;
  return new;
end $$;

drop trigger if exists prod_guarda_revisao on public.products;
create trigger prod_guarda_revisao
  before insert or update on public.products
  for each row execute function public.prod_tg_guarda_revisao();

-- 5) REEMBOLSO: revoga chave e downloads ----------------------------------
create or replace function public.cob_tg_revoga_entrega()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  begin
    if new.status in ('refunded','charged_back','cancelled')
       and old.status is distinct from new.status then
      update public.chaves_licenca set revogada = true where cobranca_id = new.id;
      update public.downloads set revogado = true where cobranca_id = new.id;
    end if;
  exception when others then
    raise warning '[apps] revogação não aplicada na cobrança %: %', new.id, sqlerrm;
  end;
  return new;
end $$;

drop trigger if exists cob_revoga_entrega on public.cobrancas;
create trigger cob_revoga_entrega
  after update of status on public.cobrancas
  for each row execute function public.cob_tg_revoga_entrega();

-- 6) BUCKET PRIVADO DOS ARQUIVOS -------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit)
values ('apps-arquivos', 'apps-arquivos', false, 209715200)
on conflict (id) do update set public = false, file_size_limit = 209715200;

drop policy if exists "apps_arquivos_autor_envia" on storage.objects;
create policy "apps_arquivos_autor_envia" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'apps-arquivos' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "apps_arquivos_autor_apaga" on storage.objects;
create policy "apps_arquivos_autor_apaga" on storage.objects
  for delete to authenticated
  using (bucket_id = 'apps-arquivos' and (storage.foldername(name))[1] = auth.uid()::text);
-- sem política de leitura: só o servidor (service role) gera links de download

-- 7) FUNÇÕES DO PAINEL DO AUTOR --------------------------------------------
create or replace function public.autor_dono(p_produto bigint)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.products where id = p_produto and author_id = auth.uid())
$$;

create or replace function public.mascarar_email(p text)
returns text language sql immutable as $$
  select case when p is null or position('@' in p) = 0 then null
              else left(p, 1) || '***@' || split_part(p, '@', 2) end
$$;

create or replace function public.autor_chaves(p_produto bigint)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'nao_autenticado'; end if;
  if not public.autor_dono(p_produto) then raise exception 'nao_e_seu'; end if;
  return jsonb_build_object(
    'disponiveis', (select count(*) from public.chaves_licenca where produto_id = p_produto and not vendida),
    'vendidas',    (select count(*) from public.chaves_licenca where produto_id = p_produto and vendida),
    'itens', coalesce((
      select jsonb_agg(x order by x.vendida_em desc nulls last) from (
        select c.id, c.chave_serial as chave, c.vendida_em, c.expira_em, c.revogada,
               public.mascarar_email(c.cliente_email) as cliente,
               (select count(*) from public.ativacoes_licenca a where a.chave_id = c.id) as aparelhos
          from public.chaves_licenca c
         where c.produto_id = p_produto and c.vendida
         order by c.vendida_em desc nulls last
         limit 200) x), '[]'::jsonb));
end $$;

create or replace function public.autor_revogar_chave(p_chave integer, p_revogar boolean default true)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_prod bigint;
begin
  if auth.uid() is null then raise exception 'nao_autenticado'; end if;
  select produto_id into v_prod from public.chaves_licenca where id = p_chave;
  if v_prod is null or not public.autor_dono(v_prod) then raise exception 'nao_e_seu'; end if;
  update public.chaves_licenca set revogada = p_revogar where id = p_chave;
  return public.autor_chaves(v_prod);
end $$;

create or replace function public.autor_liberar_aparelhos(p_chave integer)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_prod bigint;
begin
  if auth.uid() is null then raise exception 'nao_autenticado'; end if;
  select produto_id into v_prod from public.chaves_licenca where id = p_chave;
  if v_prod is null or not public.autor_dono(v_prod) then raise exception 'nao_e_seu'; end if;
  delete from public.ativacoes_licenca where chave_id = p_chave;
  update public.chaves_licenca set ativa_no_app = false where id = p_chave;
  return public.autor_chaves(v_prod);
end $$;


-- 8) PERMISSÕES ------------------------------------------------------------
revoke execute on function public.prod_tg_guarda_revisao()   from public, anon, authenticated;
revoke execute on function public.cob_tg_revoga_entrega()    from public, anon, authenticated;
revoke execute on function public.autor_dono(bigint)         from public, anon, authenticated;
revoke execute on function public.autor_chaves(bigint)       from public, anon;
revoke execute on function public.autor_revogar_chave(integer, boolean) from public, anon;
revoke execute on function public.autor_liberar_aparelhos(integer)      from public, anon;
grant  execute on function public.autor_chaves(bigint)       to authenticated;
grant  execute on function public.autor_revogar_chave(integer, boolean) to authenticated;
grant  execute on function public.autor_liberar_aparelhos(integer)      to authenticated;

-- CONFERÊNCIA (o SQL Editor mostra só este resultado) ----------------------
select
  (select count(*) from public.products)                                         as produtos,
  (select count(*) from public.products where entrega = 'pdf' and liberado)     as pdf_liberados,
  (select count(*) from public.products where active)                            as ativos,
  (select count(*) from storage.buckets where id = 'apps-arquivos' and not public) as bucket_privado_ok,
  (select count(*) from pg_trigger where tgname in ('prod_guarda_revisao','cob_revoga_entrega')) as gatilhos_ok_2;
