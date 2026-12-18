-- BrooStore (Supabase gyepvrzkwesohbagpgfa) — SÓ LEITURA, não altera nada.
-- Cole tudo no SQL Editor e me mande o JSON que aparecer.
select json_build_object(
  'produtos_tipo', (select c.relkind::text from pg_class c join pg_namespace n on n.oid=c.relnamespace
                     where n.nspname='public' and c.relname='produtos'),
  'products_tipo', (select c.relkind::text from pg_class c join pg_namespace n on n.oid=c.relnamespace
                     where n.nspname='public' and c.relname='products'),
  'produtos_colunas', (select json_agg(column_name order by ordinal_position) from information_schema.columns
                        where table_schema='public' and table_name='produtos'),
  'products_colunas', (select json_agg(column_name order by ordinal_position) from information_schema.columns
                        where table_schema='public' and table_name='products'),
  'sales_colunas', (select json_agg(column_name order by ordinal_position) from information_schema.columns
                     where table_schema='public' and table_name='sales'),
  'ids_so_em_produtos', (select count(*) from public.produtos p
                          where not exists (select 1 from public.products x where x.id=p.id)),
  'ids_so_em_products', (select count(*) from public.products x
                          where not exists (select 1 from public.produtos p where p.id=x.id)),
  'autores', (select json_agg(a) from (
                 select coalesce(u.email,'(sem autor)') as email, count(*) as produtos,
                        min(x.price) as menor_preco, max(x.price) as maior_preco
                   from public.products x left join auth.users u on u.id = x.author_id
                  group by 1 order by 2 desc) a),
  'tem_payment_requests', to_regclass('public.payment_requests') is not null
) as diagnostico;
