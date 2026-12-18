"""Apps e jogos de criadores: download pessoal, PDF com token, chave, revisão, reenvio e CORS."""
import re
from datetime import datetime, timedelta

import pytest

from broostore_api import jobs
from broostore_api.extensions import db
from broostore_api.models import Cobranca, Download, PlanoChave
from broostore_api.services import downloads as downloads_service
from broostore_api.services import supabase_rest
from tests.helpers import add_chave_vendida, add_cobranca, add_plano_chave, add_produto

ASSINADO = "https://gyepvrzkwesohbagpgfa.supabase.co/storage/v1/object/sign/livros-pdf/autor1/livro.pdf?token=abc"


def run(world, ref, payment_id=777):
    world.mp.set_payment(payment_id, "approved", ref)
    jobs.process_mercado_pago_webhook(payment_id)
    db.session.expire_all()


def _token(html):
    m = re.search(r"/api/download/([A-Za-z0-9_\-]+)", html)
    assert m, "o e-mail precisa ter o link pessoal"
    return m.group(1)


@pytest.fixture
def assinador(monkeypatch):
    pedidos = []

    def fake(bucket, caminho, segundos=600):
        pedidos.append((bucket, caminho, segundos))
        return f"https://storage.example.test/{bucket}/{caminho}?exp={segundos}"
    monkeypatch.setattr(downloads_service, "link_assinado", fake)
    return pedidos


def _produto_arquivo(id=40, nome="Jogo do Criador"):
    p = add_produto(id, nome=nome, tipo="game", link="https://criador.example.test")
    p.entrega = "arquivo"
    p.arquivo_path = "uid-1/jogo-v1.zip"
    db.session.commit()
    return p


# --- entrega por arquivo ------------------------------------------------------
def test_compra_de_arquivo_manda_link_pessoal_e_nao_o_arquivo(world, db_session, assinador):
    _produto_arquivo()
    add_cobranca("ref-a", produto_id=40)
    run(world, "ref-a")
    (msg,) = world.smtp.messages()
    assert msg["subject"] == 'BrooStore: Seu download de "Jogo do Criador" está pronto! 🎮'
    assert "uid-1/jogo-v1.zip" not in msg["html"] and "Baixar o app" in msg["html"]
    assert "30 dias" in msg["html"] and "5 downloads" in msg["html"]
    tok = _token(msg["html"])
    d = Download.query.one()
    assert d.token_hash == downloads_service.hash_token(tok) and tok not in d.token_hash
    assert Cobranca.query.one().status == "delivered"


def test_link_pessoal_redireciona_conta_cliques_e_esgota(world, db_session, client, assinador):
    _produto_arquivo()
    add_cobranca("ref-a", produto_id=40)
    run(world, "ref-a")
    tok = _token(world.smtp.messages()[0]["html"])
    for i in range(5):
        r = client.get(f"/api/download/{tok}")
        assert r.status_code == 302 and r.headers["Location"].startswith("https://storage.example.test/apps-arquivos/")
        assert r.headers["Cache-Control"] == "no-store"
    assert assinador[0] == ("apps-arquivos", "uid-1/jogo-v1.zip", 600)
    r = client.get(f"/api/download/{tok}")
    assert r.status_code == 410 and "esgotados" in r.get_data(as_text=True)
    assert Download.query.one().usos == 5


def test_link_vencido_revogado_ou_inexistente(world, db_session, client, assinador):
    _produto_arquivo()
    add_cobranca("ref-a", produto_id=40)
    run(world, "ref-a")
    tok = _token(world.smtp.messages()[0]["html"])
    assert client.get("/api/download/nao-existe").status_code == 404
    d = Download.query.one()
    d.expira_em = datetime.utcnow() - timedelta(minutes=1)
    db.session.commit()
    assert client.get(f"/api/download/{tok}").status_code == 410
    d.expira_em = datetime.utcnow() + timedelta(days=1)
    d.revogado = True
    db.session.commit()
    r = client.get(f"/api/download/{tok}")
    assert r.status_code == 410 and "reembolsada" in r.get_data(as_text=True)


def test_retry_do_worker_troca_o_token_sem_duplicar(world, db_session, assinador):
    from broostore_api.services import entrega
    p = _produto_arquivo()
    cob = add_cobranca("ref-a", produto_id=40)
    r1 = entrega.cumprir_pedido(p, cob)
    db.session.commit()
    r2 = entrega.cumprir_pedido(p, cob)
    db.session.commit()
    assert r1.link_download != r2.link_download and Download.query.count() == 1
    assert Download.query.one().token_hash == downloads_service.hash_token(r2.link_download.rsplit("/", 1)[1])


def test_arquivo_sem_aprovado_nao_entrega(world, db_session):
    from broostore_api.services import entrega
    p = _produto_arquivo()
    p.arquivo_path = None
    db.session.commit()
    with pytest.raises(entrega.EntregaErro):
        entrega.cumprir_pedido(p, add_cobranca("ref-a", produto_id=40))


# --- PDF ganha link pessoal ----------------------------------------------------
def test_pdf_no_storage_vira_link_pessoal(world, db_session, client, assinador):
    add_produto(12, nome="Meu Livro", tipo="ebook", link=ASSINADO)
    add_cobranca("ref-p", produto_id=12)
    run(world, "ref-p")
    (msg,) = world.smtp.messages()
    assert ASSINADO not in msg["html"] and "Baixar Meu E-book" in msg["html"]
    r = client.get(f"/api/download/{_token(msg['html'])}")
    assert r.status_code == 302 and assinador[-1][:2] == ("livros-pdf", "autor1/livro.pdf")


def test_pdf_com_link_externo_continua_igual(world, db_session):
    add_produto(13, nome="Livro Externo", tipo="ebook", link="https://drive.example.test/livro")
    add_cobranca("ref-e", produto_id=13)
    run(world, "ref-e")
    (msg,) = world.smtp.messages()
    assert "https://drive.example.test/livro" in msg["html"] and Download.query.count() == 0


def test_storage_fora_do_ar_cai_no_link_antigo(world, db_session, client, monkeypatch):
    monkeypatch.setattr(downloads_service, "link_assinado", lambda *a, **k: None)
    add_produto(12, tipo="ebook", link=ASSINADO)
    add_cobranca("ref-p", produto_id=12)
    run(world, "ref-p")
    r = client.get(f"/api/download/{_token(world.smtp.messages()[0]['html'])}")
    assert r.status_code == 302 and r.headers["Location"] == ASSINADO


# --- sincronização no checkout -----------------------------------------------------
def _row(**kw):
    base = {"id": 60, "title": "App X", "price": 20.0, "link_pdf": "https://app.example.test", "frete": 0,
            "tipo": "app", "entrega": "chave", "active": True, "liberado": True, "revisao_status": "aprovado",
            "link": "https://app.example.test", "arquivo_aprovado_path": None,
            "chave_dias": 365, "chave_aparelhos": 2, "chave_prefixo": "APPX"}
    base.update(kw)
    return base


def test_sync_chave_cria_plano_e_arquivo_remove(world, db_session):
    world.http.products[60] = _row()
    p = add_produto(60, tipo="app")
    supabase_rest.sincronizar_entrega(60, p)
    plano = db.session.get(PlanoChave, 60)
    assert (plano.dias, plano.rotulo, plano.max_dispositivos, plano.prefixo) == (365, "anual", 2, "APPX")
    assert p.entrega == "chave" and p.entrega_info["a_venda"] is True
    world.http.products[60] = _row(entrega="arquivo", arquivo_aprovado_path="u/app.zip")
    supabase_rest.sincronizar_entrega(60, p)
    assert db.session.get(PlanoChave, 60) is None and p.arquivo_path == "u/app.zip"
    assert p.entrega_info == {"a_venda": True, "motivo": None}


def test_sync_nao_liberado_bloqueia_checkout(world, db_session, client):
    world.http.products[60] = _row(liberado=False, revisao_status="em_revisao")
    r = client.post("/api/cobrancas", json={"product_id": 60, "email": "a@example.test", "nome": "Ana Teste",
                                           "payer_name": "Ana Teste", "payer_email": "a@example.test"})
    assert r.status_code == 409, r.get_json()


def test_sync_sem_colunas_novas_nao_quebra(world, db_session):
    world.http.add_product(61, tipo="ebook")
    p = add_produto(61)
    supabase_rest.sincronizar_entrega(61, p)
    assert p.entrega_info == {"a_venda": True, "motivo": None} and p.entrega is None


# --- validar_chave: CORS aberto e e-mail mascarado --------------------------------------
def test_validar_chave_de_criador_mascara_email_e_libera_cors(world, db_session, client):
    p = add_produto(70, tipo="app")
    p.entrega = "chave"
    db.session.commit()
    add_plano_chave(70, dias=None, rotulo="vitalicia")
    c = add_chave_vendida(70, "TESTE-0001", email="maria.silva@example.test", plano="vitalicia")
    r = client.post("/api/validar_chave", json={"chave_serial": c.chave_serial, "product_id": 70, "device_id": "d1"},
                    headers={"Origin": "https://jogo-qualquer.itch.io"})
    j = r.get_json()
    assert j["status"] == "valid" and j["licenca"]["cliente"] == "ma***@example.test"
    assert r.headers.get("Access-Control-Allow-Origin") in ("*", "https://jogo-qualquer.itch.io")


def test_outras_rotas_continuam_sem_cors_aberto(client, db_session):
    r = client.get("/api/produtos", headers={"Origin": "https://site-estranho.example"})
    assert r.headers.get("Access-Control-Allow-Origin") is None


# --- reenviar --------------------------------------------------------------------------
def test_reenviar_e_neutro_e_manda_link_novo(world, db_session, client, assinador):
    _produto_arquivo()
    add_cobranca("ref-a", produto_id=40, email="cli@example.test")
    run(world, "ref-a")
    velho = _token(world.smtp.messages()[0]["html"])
    world.smtp.sent.clear()
    r1 = client.post("/api/download/reenviar", json={"email": "ninguem@example.test"})
    r2 = client.post("/api/download/reenviar", json={"email": "CLI@example.test"})
    assert r1.get_json() == r2.get_json() and r1.status_code == r2.status_code == 200
    (msg,) = world.smtp.messages()
    novo = _token(msg["html"])
    assert novo != velho
    assert client.get(f"/api/download/{velho}").status_code == 404
    assert client.get(f"/api/download/{novo}").status_code == 302


def test_reenviar_pula_compra_reembolsada(world, db_session, client, assinador):
    _produto_arquivo()
    add_cobranca("ref-a", produto_id=40, email="cli@example.test")
    run(world, "ref-a")
    world.smtp.sent.clear()
    Download.query.one().revogado = True
    db.session.commit()
    client.post("/api/download/reenviar", json={"email": "cli@example.test"})
    assert world.smtp.messages() == []


# --- revisão do admin ------------------------------------------------------------------
@pytest.fixture
def supa(monkeypatch):
    estado = {"row": {"id": 40, "title": "Jogo do Criador", "entrega": "arquivo", "author_id": "uid-1",
                      "arquivo_path": "uid-1/v2.zip", "arquivo_nome": "v2.zip", "arquivo_sha256": "ab" * 32,
                      "arquivo_bytes": 1234, "versao": "2.0"},
              "patches": [], "posts": []}
    monkeypatch.setattr(supabase_rest, "service_get", lambda caminho, timeout=10: [dict(estado["row"])])
    monkeypatch.setattr(supabase_rest, "service_patch",
                        lambda caminho, dados, timeout=10: estado["patches"].append((caminho, dados)) or [dados])
    monkeypatch.setattr(supabase_rest, "service_post",
                        lambda caminho, dados, timeout=10: estado["posts"].append((caminho, dados)) or True)
    monkeypatch.setattr(supabase_rest, "email_do_usuario", lambda uid: "autor@example.test")
    return estado


ADMIN = {"X-Admin-Key": "chave-admin-teste"}


def test_revisao_exige_admin(client, db_session, monkeypatch):
    monkeypatch.setenv("ADMIN_SECRET_KEY", "chave-admin-teste")
    assert client.post("/api/admin/revisao/40", json={"acao": "aprovar"}).status_code == 401
    assert client.get("/api/admin/revisao").status_code == 401


def test_aprovar_copia_arquivo_para_aprovado_e_avisa_autor(world, client, db_session, supa, monkeypatch):
    monkeypatch.setenv("ADMIN_SECRET_KEY", "chave-admin-teste")
    r = client.post("/api/admin/revisao/40", json={"acao": "aprovar"}, headers=ADMIN)
    assert r.status_code == 200, r.get_json()
    (caminho, dados), = supa["patches"]
    assert caminho == "products?id=eq.40"
    assert dados["revisao_status"] == "aprovado" and dados["liberado"] is True and dados["active"] is True
    assert dados["arquivo_aprovado_path"] == "uid-1/v2.zip" and dados["versao_aprovada"] == "2.0"
    assert supa["posts"][0][0] == "produto_revisoes" and supa["posts"][0][1]["status"] == "aprovado"
    (msg,) = world.smtp.messages()
    assert msg["to"] == "autor@example.test" and "aprovado" in msg["subject"]


def test_reprovar_exige_nota_e_nao_libera(world, client, db_session, supa, monkeypatch):
    monkeypatch.setenv("ADMIN_SECRET_KEY", "chave-admin-teste")
    assert client.post("/api/admin/revisao/40", json={"acao": "reprovar"}, headers=ADMIN).status_code == 400
    r = client.post("/api/admin/revisao/40", json={"acao": "reprovar", "nota": "Falta o ícone <b>"}, headers=ADMIN)
    assert r.status_code == 200
    dados = supa["patches"][-1][1]
    assert dados == {"revisao_status": "reprovado", "revisao_nota": "Falta o ícone <b>", "revisado_em": dados["revisado_em"]}
    (msg,) = world.smtp.messages()
    assert "Falta o ícone &lt;b&gt;" in msg["html"]
