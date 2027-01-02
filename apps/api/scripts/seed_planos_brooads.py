# seed_planos_brooads.py
# ---------------------------------------------------------------------------
# Planos do BrooAds (app "brooads" em apps_config.APPS), no padrão "conta + e-mail"
# do BrooStock e do Vire Jogo. Usa o seed_planos_app.py.
#
# Onde: painel do Render, aba "Shell", a partir de apps/api:
#     python scripts/seed_planos_brooads.py
#
# Idempotente: rodar de novo só atualiza preço e duração. Os ids que ele mostra
# vão em planoMensal e planoAnual, no site/config.js do BrooAds.
# ---------------------------------------------------------------------------
import sys
from pathlib import Path

_AQUI = Path(__file__).resolve().parent
if str(_AQUI) not in sys.path:
    sys.path.insert(0, str(_AQUI))
if str(_AQUI.parent) not in sys.path:
    sys.path.insert(0, str(_AQUI.parent))

import seed_planos_app  # noqa: E402

PLANOS_BROOADS = [
    # (nome do produto na loja, preço R$, dias, rótulo)
    ("BrooAds — anúncio por 30 dias", 29.90, 30, "mensal"),
    ("BrooAds — anúncio por 1 ano", 299.00, 365, "anual"),
]

if __name__ == "__main__":
    seed_planos_app.main("brooads", planos=PLANOS_BROOADS)
