"""Vire Jogo: registro do app, planos na loja e ausência de teste grátis."""
from broostore_api import apps_config
from broostore_api.models import Licenca, PlanoAssinatura, Produto
from scripts import seed_planos_virejogo


def test_virejogo_registrado_com_painel_e_cors():
    cfg = apps_config.obter_app("virejogo")
    assert cfg["nome"] == "Vire Jogo" and cfg["trial_dias"] == 0
    assert apps_config.url_painel("virejogo") == "https://virejogo.netlify.app/painel/"
    assert "https://virejogo.netlify.app" in apps_config.origens_cors()


def test_seed_planos_virejogo_cria_planos_e_e_idempotente(app):
    criados = seed_planos_virejogo.main(app=app)
    assert len(criados) == len(seed_planos_virejogo.PLANOS)
    seed_planos_virejogo.main(app=app)                        # reexecução não duplica
    with app.app_context():
        assert Produto.query.count() == len(seed_planos_virejogo.PLANOS)
        teste = Produto.query.filter_by(nome="Vire Jogo — Teste de pagamento").one()
        plano = PlanoAssinatura.query.get(teste.id)
        assert teste.preco == 1.0 and teste.tipo == "assinatura"
        assert plano.app_slug == "virejogo" and plano.rotulo == "pacote:teste" and plano.dias == 1
        rotulos = {p.rotulo for p in PlanoAssinatura.query.all()}
        assert {"pacote:black-friday-2026", "pacote:natal-2026", "combo:bf-natal-2026", "anual", "master"} <= rotulos


def test_status_virejogo_nao_oferece_teste(client):
    j = client.get("/api/licenca/status?email=loja@example.test&app=virejogo").get_json()
    assert j["ativa"] is False and j["pode_testar"] is False and j["app"] == "virejogo"


def test_trial_virejogo_bloqueado_sem_criar_nada(client, app, world):
    r = client.post("/api/licenca/trial", json={"email": "loja@example.test", "app": "virejogo"})
    assert r.status_code == 403 and r.get_json() == {"ok": False, "motivo": "sem_teste", "app": "virejogo"}
    assert world.smtp.messages() == []
    with app.app_context():
        assert Licenca.query.count() == 0


def test_broostock_continua_com_teste(client):
    j = client.get("/api/licenca/status?email=novo@example.test").get_json()
    assert j["pode_testar"] is True and j["app"] == "broostock"
