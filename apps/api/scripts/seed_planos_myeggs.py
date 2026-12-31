# seed_planos_myeggs.py
# ---------------------------------------------------------------------------
# Planos do myEggs Anúncios (app "myeggs" em apps_config.APPS), no padrão
# "conta + e-mail" do BrooStock e do Vire Jogo. Usa o seed_planos_app.py.
#
# Onde: painel do Render, aba "Shell", a partir de apps/api:
#     python scripts/seed_planos_myeggs.py
#
# Idempotente: rodar de novo só atualiza preço e duração. Anote os ids que ele
# mostra: os ids dos planos de 30 dias e anual vão em ANUNCIOS.planoMensal e
# ANUNCIOS.planoAnual, no config.js do myEggs.
# ---------------------------------------------------------------------------
import sys
from pathlib import Path

_AQUI = Path(__file__).resolve().parent
if str(_AQUI) not in sys.path:
    sys.path.insert(0, str(_AQUI))
if str(_AQUI.parent) not in sys.path:
    sys.path.insert(0, str(_AQUI.parent))

import seed_planos_app  # noqa: E402

PLANOS_MYEGGS = [
    # (nome do produto na loja, preço R$, dias, rótulo)
    ("myEggs Anúncios — 30 dias", 29.90, 30, "mensal"),
    ("myEggs Anúncios — Anual", 299.00, 365, "anual"),
]

if __name__ == "__main__":
    seed_planos_app.main("myeggs", planos=PLANOS_MYEGGS)
