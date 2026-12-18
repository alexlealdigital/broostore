# Programa de afiliados da BrooStore

Regras (mudam em `afiliados_config`, sem deploy): comissão retida **7 dias** (garantia), saque a partir de
**R$ 50**, Pix manual **1x por semana**.

## Quem paga a comissão (desde 17/12/2026, migração `07_taxa_loja_afiliados.sql`)

Modelo Hotmart: **a loja tira a taxa dela, o afiliado recebe uma parte do que sobra, o resto é do dono.**

| Produto | Taxa da loja | Comissão do afiliado |
|---|---|---|
| Da loja (contas em `afiliados_config.autores_loja`, produtos sem autor, Vire Jogo e apps) | 0% | 30% (`pct_padrao`); Vire Jogo 20% (`pct_virejogo`) |
| De criador parceiro | 15% (`taxa_loja`) | o que o criador escolheu no produto (`products.afiliado_pct`: 0, 10, 20 ou 30; padrão 0) |

- Exemplo, livro de R$ 10 de criador com 20%: loja R$ 1,50 · afiliado R$ 1,70 (20% de R$ 8,50) · criador R$ 6,80.
- `afiliados_regras` (percentual por produto) continua mandando em tudo — ex.: lotes do Vire Jogo a 0%.
- Vendas de criadores **antes** de `taxa_nova_desde` usam `taxa_antiga` (25%, a dos termos da época).
- O painel do autor lê o repasse de `autor_repasse()` (preço − taxa − comissões não canceladas).
- Reverter: `07b_taxa_loja_reverter.sql` (mantém as colunas, volta as funções do 05).
- Transparência: `07d_comissao_publica.sql` cria `afl_comissoes_publicas()` (pública, só leitura). O site mostra a conta
  em cada página de produto e a tabela "Quanto cada produto paga" em `/afiliados`.

## Como funciona

1. O afiliado cria a conta em `/afiliados` (Supabase Auth da BrooStore, e-mail + senha) e escolhe o código.
   O código vai para `vendedores` (a API já usava essa tabela) e o cadastro para `afiliados`.
2. Link: qualquer página da loja com `?ref=CODIGO`. O site guarda o código por 30 dias (`localStorage`
   `broo_ref`, o último link vence) e o checkout manda `vendedor_codigo` no PIX e no cartão.
   O `comprar.html` (checkout dos apps, inclusive o modal do Vire Jogo) também aceita `&ref=CODIGO`.
3. A API grava `cobrancas.vendedor_codigo` (código inexistente é ignorado sem travar a compra).
4. O gatilho `afl_cobranca_comissao` cria a comissão quando a cobrança vira `approved`/`delivered`
   (1 por cobrança, idempotente). Autoindicação (mesmo e-mail) e afiliado bloqueado não geram comissão.
   Base = `subtotal_produto` das observações (sem frete), senão `valor`. Reembolso
   (`refunded`/`charged_back`/`cancelled`) cancela a comissão ainda retida.
5. Depois de 7 dias a comissão fica "disponível"; o afiliado pede o saque no painel
   (1 pendente por vez). Você paga o Pix e marca como pago (`docs/sql/06_afiliados_operacao.sql`).

## Instalação (uma vez)

1. **SQL** — Supabase da BrooStore (`gyepvrzkwesohbagpgfa`) → SQL Editor → colar `docs/sql/05_afiliados.sql`.
   Resultado esperado: `tabelas_ok_5 = 5`, `gatilho_ok_1 = 1`.
2. **Auth** — Authentication → URL Configuration → Redirect URLs, acrescentar:
   - `https://broostore.com.br/afiliados`
   - `https://broostore.com.br/afiliados/nova-senha`
   (e as mesmas com o domínio próprio, se houver).
3. **Deploy** — subir o repositório (Netlify do site e Render da API).

## Teste ponta a ponta (Pix de R$ 1)

1. Em aba anônima, crie uma conta em `/afiliados` com um e-mail SEU DE TESTE (não o que vai comprar) e o código `TESTE1`.
2. Abra `https://broostore.com.br/produto/<id do produto de R$ 1>?ref=teste1`.
3. Compre com OUTRO e-mail por Pix. No Supabase:
   `select status, vendedor_codigo from cobrancas order by id desc limit 1;` → `delivered | TESTE1`
   `select * from comissoes order by id desc limit 1;` → 1 linha `retida`, libera em 7 dias.
4. O painel do afiliado mostra "A liberar". Para testar o saque sem esperar 7 dias (só no teste):
   `update comissoes set libera_em = now() where afiliado_user_id = (select user_id from afiliados where codigo='TESTE1');`
   — o mínimo de R$ 50 vai bloquear; isso também é o comportamento certo.
5. Limpeza: `update cobrancas set status='refunded' where external_reference='...';` cancela a comissão de teste.

## Pendências conhecidas

- O site do Vire Jogo ainda não repassa `?ref=` ao checkout em modal. Para valer lá, o Vire Jogo
  precisa guardar o `ref` e acrescentar `&ref=CODIGO` à URL do `comprar.html` (o checkout já aceita).
- Pagamento de comissão a pessoa física: confirmar com o contador (MEI com nota ou RPA).
