-- 07c_marcar_conta_loja.sql · liga a regra nova (taxa 15% para criadores)
-- ONDE: Supabase da BrooStore (gyepvrzkwesohbagpgfa), no computador.
-- Marca a(s) conta(s) da loja. Os produtos dessas contas ficam com taxa 0
-- e comissão de 30%; os de outros autores passam a usar a regra nova.
update public.afiliados_config
   set autores_loja = array(select id from auth.users where lower(email) in ('profalexleal@gmail.com', 'pdjkleber@gmail.com', 'virtuosis.d@gmail.com', 'lisianaferraz@yahoo.com.br'))
 where id = 1;

select coalesce(u.email, '(sem autor)') as autor, count(*) as produtos,
       bool_or(public.afl_eh_da_loja(x.id)) as conta_como_loja
  from public.products x left join auth.users u on u.id = x.author_id
 group by u.email order by 2 desc;
