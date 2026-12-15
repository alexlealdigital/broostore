# Programa de afiliados da BrooStore

Regras (mudam em `afiliados_config`, sem deploy): **30%** nos digitais, **20%** no Vire Jogo,
comissão retida **7 dias** (garantia), saque a partir de **R$ 50**, Pix manual **1x por semana**.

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
   - `https://broostore.netlify.app/afiliados`
   - `https://broostore.netlify.app/afiliados/nova-senha`
   (e as mesmas com o domínio próprio, se houver).
3. **Deploy** — subir o repositório (Netlify do site e Render da API).

## Teste ponta a ponta (Pix de R$ 1)

1. Em aba anônima, crie uma conta em `/afiliados` com um e-mail SEU DE TESTE (não o que vai comprar) e o código `TESTE1`.
2. Abra `https://broostore.netlify.app/produto/<id do produto de R$ 1>?ref=teste1`.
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
