# seed_planos_virejogo.py
# ---------------------------------------------------------------------------
# Cadastra na loja os PLANOS do Vire Jogo (app "virejogo", modelo conta + e-mail).
# Reaproveita seed_planos_app.main: mesma regra, só a lista é específica.
#
# Onde: painel do Render, aba "Shell", a partir de apps/api:
#     python scripts/seed_planos_virejogo.py
#
# Idempotente: rodar de novo só atualiza preço, dias e rótulo (pelo nome).
# Anote os ids impressos: são os ?produto= do checkout (comprar.html).
#
# O RÓTULO vira o campo "plano" no espelho (tabela licenses do Supabase do
# Vire Jogo) e diz o que foi comprado:
#   pacote:<slug-da-data>  -> 1 campanha daquela data
#   combo:bf-natal-2026    -> Black Friday + Natal
#   anual / master         -> créditos para o ano
#   pacote:teste           -> SÓ para o teste de pagamento real de R$ 1.
#                             O Vire Jogo não deve gerar crédito para ele.
# Os dias só controlam o acesso ao painel; a validade dos créditos é do Vire Jogo.
# ---------------------------------------------------------------------------
import sys
from pathlib import Path

_RAIZ = str(Path(__file__).resolve().parent.parent)
if _RAIZ not in sys.path:
    sys.path.insert(0, _RAIZ)

from scripts import seed_planos_app  # noqa: E402

SLUG = "virejogo"

# (nome do produto na loja, preço R$, dias de acesso ao painel, rótulo)
PLANOS = [
    ("Vire Jogo — Teste de pagamento",           1.00,   1, "pacote:teste"),
    ("Vire Jogo — Pacote Black Friday 2026",   167.00,  60, "pacote:black-friday-2026"),
    ("Vire Jogo — Pacote Natal 2026",          167.00,  60, "pacote:natal-2026"),
    ("Vire Jogo — Combo Black Friday + Natal", 267.00,  90, "combo:bf-natal-2026"),
    ("Vire Jogo — Anual",                      590.00, 420, "anual"),
    ("Vire Jogo — Master",                     790.00, 420, "master"),
]


def main(planos=None, app=None):
    return seed_planos_app.main(SLUG, PLANOS if planos is None else planos, app)


if __name__ == "__main__":
    main()
