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


def test_nome_plano_amigavel_e_padrao_antigo():
    assert apps_config.nome_plano("virejogo", "pacote:black-friday-2026") == "Pacote Black Friday 2026"
    assert apps_config.nome_plano("virejogo", "pacote:novo-sem-nome") == "Pacote:novo-sem-nome"
    assert apps_config.nome_plano("broostock", "mensal") == "Mensal"          # BrooStock igual
    assert apps_config.nome_plano("broostock", None) == "Assinatura"


def test_email_licenca_mostra_nome_amigavel(app, world):
    from datetime import datetime, timedelta
    from broostore_api.services import email as email_service
    with app.app_context():
        assert email_service.enviar_email_licenca("loja@example.test", "Leal", "pacote:black-friday-2026",
                                                  datetime.utcnow() + timedelta(days=60), "virejogo")
    html = world.smtp.messages()[-1]["html"]
    assert "Pacote Black Friday 2026" in html and "Pacote:black" not in html


def test_seed_usa_faixa_de_ids_sem_colidir_com_catalogo(app):
    from tests.helpers import add_produto
    with app.app_context():
        add_produto(id=104, nome="Livro do catálogo", preco=1.0)   # produto que veio do catálogo
    criados = seed_planos_virejogo.main(app=app)
    ids = [pid for pid, *_ in criados]
    assert all(i >= 9001 for i in ids) and ids == sorted(ids) and len(set(ids)) == len(ids)
    assert seed_planos_virejogo.main(app=app) == criados        # rodar de novo mantém os mesmos ids


def test_email_licenca_virejogo_e_recibo_sem_botao_de_login(app, world):
    from datetime import datetime, timedelta
    from broostore_api.services import email as email_service
    with app.app_context():
        assert email_service.enviar_email_licenca("loja@example.test", "Leal", "pacote:black-friday-2026",
                                                  datetime.utcnow() + timedelta(days=60), "virejogo")
    msg = world.smtp.messages()[-1]
    html = msg["html"]
    assert "Abrir o Vire Jogo" not in html and "/painel/" not in html
    # recibo: sem a validade da licença interna, sem chave de acesso e com e-mail e senha
    assert "Válida até" not in html and "chave de acesso" not in html and "expirar" not in html
    assert "e-mail e a senha" in html and "Pagamento confirmado" in html
    assert msg["subject"] == "Vire Jogo: pagamento confirmado ✅"


def test_email_licenca_lote_de_revenda_com_nome_amigavel(app, world):
    from datetime import datetime, timedelta
    from broostore_api.services import email as email_service
    with app.app_context():
        assert email_service.enviar_email_licenca("agencia@example.test", "Agência", "lote:10",
                                                  datetime.utcnow() + timedelta(days=400), "virejogo")
    html = world.smtp.messages()[-1]["html"]
    assert "Lote de revenda · 10 jogos" in html and "Lote:10" not in html


def test_email_licenca_broostock_continua_com_botao(app, world):
    from datetime import datetime, timedelta
    from broostore_api.services import email as email_service
    with app.app_context():
        assert email_service.enviar_email_licenca("loja@example.test", "Leal", "mensal",
                                                  datetime.utcnow() + timedelta(days=30), "broostock")
    html = world.smtp.messages()[-1]["html"]
    assert "Abrir o BrooStock" in html and "mesmo e-mail desta compra" in html


def test_produto_de_app_informa_o_app_ao_checkout(client, app):
    seed_planos_virejogo.main(app=app)
    with app.app_context():
        pid = Produto.query.filter_by(nome="Vire Jogo — Teste de pagamento").one().id
    j = client.get(f"/api/produto/{pid}").get_json()
    assert j["app"] == "virejogo" and j["app_nome"] == "Vire Jogo" and j["preco"] == 1.0


def test_checkout_acompanha_o_pix_e_volta_para_o_app():
    """comprar.html confirma o Pix sozinho e só volta para endereços https conhecidos."""
    from pathlib import Path
    html = (Path(__file__).resolve().parents[1] / "static" / "comprar.html").read_text(encoding="utf-8")
    assert "/status'" in html and "acompanharPagamento(" in html and "Pagamento confirmado!" in html
    assert "x.protocol === 'https:'" in html and "location.href=RETURN_URL" in html


def test_checkout_aplica_cupom_digitado_antes_de_cobrar():
    """Cupom digitado sem tocar em "Aplicar" não pode ser ignorado em silêncio."""
    from pathlib import Path
    html = (Path(__file__).resolve().parents[1] / "static" / "comprar.html").read_text(encoding="utf-8")
    assert html.count("await garantirCupom()") == 2 and "params.get('cupom')" in html


def test_checkout_em_modal_avisa_o_app_so_na_origem_do_return():
    from pathlib import Path
    html = (Path(__file__).resolve().parents[1] / "static" / "comprar.html").read_text(encoding="utf-8")
    assert "params.get('modo') === 'modal'" in html and "postMessage(" in html
    assert "avisarApp('pago'" in html and "avisarApp('fechar')" in html
    assert ", ORIGEM_APP)" in html          # nunca postMessage para '*'
