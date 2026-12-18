"""Apps e jogos de criadores: link pessoal de download, reenvio da compra e revisão do admin."""
import hashlib
import logging
import re
import shutil
import subprocess
import tempfile
from datetime import datetime, timedelta

import requests
from flask import Blueprint, jsonify, redirect, request

from ..extensions import db
from ..models import ChaveLicenca, Cobranca, Download, Produto
from ..services import downloads as downloads_service
from ..services import email as email_service
from ..services import entrega as entrega_service
from ..services import supabase_rest
from .chaves import _admin_ok, _limite_excedido, _nao_autorizado

logger = logging.getLogger("broostore")

bp = Blueprint("downloads", __name__)

_RE_EMAIL = re.compile(r"^[^@\s]{1,64}@[^@\s]{1,190}\.[^@\s]{2,}$")
STATUS_PAGOS = ("approved", "delivered")
LIMITE_REENVIO = 5


def _pagina(titulo, texto, http=200):
    """Página simples (o cliente chega aqui clicando no e-mail)."""
    html = (
        '<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8">'
        '<meta name="viewport" content="width=device-width,initial-scale=1">'
        f"<title>{titulo} · BrooStore</title></head>"
        '<body style="margin:0;font-family:system-ui,Arial,sans-serif;background:#14182B;color:#F4F1EA;'
        'display:grid;place-items:center;min-height:100vh;padding:24px;box-sizing:border-box;">'
        '<main style="max-width:420px;text-align:center;">'
        f'<h1 style="font-size:1.4rem;margin:0 0 12px;">{titulo}</h1>'
        f'<p style="opacity:.85;line-height:1.5;">{texto}</p>'
        '<p style="margin-top:28px;"><a href="https://broostore.com.br/reenviar" '
        'style="background:#F0624A;color:#fff;padding:12px 22px;border-radius:24px;text-decoration:none;'
        'font-weight:600;">Receber um link novo</a></p></main></body></html>')
    return html, http, {"Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store",
                        "Referrer-Policy": "no-referrer", "X-Robots-Tag": "noindex"}


# ---------------------------------------------------------------------------
# Cliente: o link do e-mail
# ---------------------------------------------------------------------------
@bp.route("/api/download/<token>", methods=["GET"])
def baixar(token):
    if _limite_excedido("download", maximo=20):
        return _pagina("Calma aí", "Muitos cliques seguidos. Espere um minuto e tente de novo.", 429)
    if not token or len(token) > 100:
        return _pagina("Link inválido", "Confira se copiou o link inteiro do e-mail.", 404)

    d = Download.query.filter_by(token_hash=downloads_service.hash_token(token)).with_for_update().first()
    if d is None:
        db.session.rollback()
        return _pagina("Link inválido", "Este link não existe ou foi trocado por um mais novo.", 404)
    if d.revogado:
        db.session.rollback()
        return _pagina("Link cancelado", "Esta compra foi reembolsada ou cancelada.", 410)
    if d.expira_em < datetime.utcnow():
        db.session.rollback()
        return _pagina("Link vencido", "Este link venceu. Peça um novo com o e-mail da compra.", 410)
    if d.usos >= d.max_usos:
        db.session.rollback()
        return _pagina("Downloads esgotados", "Você já usou todos os downloads deste link. Peça um novo.", 410)

    produto = db.session.get(Produto, d.produto_id)
    destino = downloads_service.destino(produto) if produto else None
    if not destino:
        db.session.rollback()
        logger.error(f"[DOWNLOAD] Sem destino para o produto {d.produto_id}")
        return _pagina("Arquivo indisponível", "Não conseguimos abrir o arquivo agora. Tente em alguns minutos "
                       "ou responda o e-mail da compra.", 503)

    d.usos += 1
    d.ultimo_uso_em = datetime.utcnow()
    db.session.commit()
    resp = redirect(destino, code=302)
    resp.headers["Cache-Control"] = "no-store"
    resp.headers["Referrer-Policy"] = "no-referrer"
    return resp


@bp.route("/api/download/reenviar", methods=["POST"])
def reenviar():
    """Reenvia as compras digitais do e-mail (links novos). Resposta sempre neutra."""
    neutra = jsonify({"status": "ok", "message": "Se houver compras com esse e-mail, chega um e-mail em instantes."})
    dados = request.get_json(silent=True) or {}
    email = str(dados.get("email") or "").strip().lower()
    if _limite_excedido("reenviar", maximo=3, janela_s=3600):
        return jsonify({"status": "error", "message": "Muitos pedidos. Tente de novo mais tarde."}), 429
    if not _RE_EMAIL.match(email) or _limite_excedido(f"reenviar:{hashlib.sha256(email.encode()).hexdigest()[:16]}",
                                                       maximo=3, janela_s=3600):
        return neutra

    desde = datetime.utcnow() - timedelta(days=365)
    cobrancas = (Cobranca.query
                 .filter(db.func.lower(Cobranca.cliente_email) == email,
                         Cobranca.status.in_(STATUS_PAGOS),
                         Cobranca.data_criacao >= desde)
                 .order_by(Cobranca.id.desc()).limit(20).all())
    enviados = 0
    for cob in cobrancas:
        if enviados >= LIMITE_REENVIO:
            break
        produto = cob.produto
        if produto is None or produto.id == entrega_service.PRODUTO_COMPRESSAO_PDF:
            continue
        if (produto.tipo or "") in ("fisico", "assinatura"):
            continue
        try:
            cumprimento = entrega_service.Cumprimento(ja_cumprido=True)
            chave = ChaveLicenca.query.filter_by(cobranca_id=cob.id).first()
            if chave is not None:
                if chave.revogada:
                    continue
                cumprimento.chave_entregue = chave.chave_serial
                cumprimento.chave_expira_em = chave.expira_em
                cumprimento.chave_rotulo = chave.plano
            elif entrega_service._entrega(produto) == "arquivo" or entrega_service._eh_download_pessoal(produto):
                d = Download.query.filter_by(cobranca_id=cob.id).first()
                if d is not None and d.revogado:
                    continue
                cumprimento.link_download = downloads_service.emitir(cob, produto)
                if d is not None:  # link novo: validade e cliques recomeçam
                    d.usos = 0
                    d.expira_em = datetime.utcnow() + timedelta(days=downloads_service.DIAS_VALIDADE)
                cumprimento.nota_download = entrega_service.NOTA_DOWNLOAD
            db.session.commit()
            if entrega_service.enviar_email_entrega(cob, produto, cumprimento):
                enviados += 1
        except Exception as e:
            db.session.rollback()
            logger.error(f"[REENVIO] Cobrança {cob.id}: {e}")
    logger.info(f"[REENVIO] {enviados} e-mail(s) reenviados.")
    return neutra


# ---------------------------------------------------------------------------
# Admin: revisão de apps e jogos (header X-Admin-Key)
# ---------------------------------------------------------------------------
CAMPOS_REVISAO = ("id,title,price,entrega,plataformas,active,liberado,revisao_status,revisao_nota,revisado_em,"
                  "author_id,link,arquivo_path,arquivo_nome,arquivo_bytes,arquivo_sha256,versao,"
                  "arquivo_aprovado_path,versao_aprovada,chave_dias,chave_aparelhos,"
                  "requisitos,suporte_email,descricao,intro")


@bp.route("/api/admin/revisao", methods=["GET"])
def admin_revisao_lista():
    if not _admin_ok():
        return _nao_autorizado()
    filtro = request.args.get("status", "em_revisao")
    if filtro not in ("em_revisao", "reprovado", "aprovado", "rascunho", "todos"):
        filtro = "em_revisao"
    cond = "entrega=neq.pdf" + ("" if filtro == "todos" else f"&revisao_status=eq.{filtro}")
    try:
        itens = supabase_rest.service_get(f"products?{cond}&select={CAMPOS_REVISAO}&order=id.desc&limit=200")
        for it in itens:
            it["autor_email"] = supabase_rest.email_do_usuario(it.get("author_id"))
        return jsonify({"status": "ok", "itens": itens})
    except Exception as e:
        logger.error(f"[REVISAO] Lista: {e}")
        return jsonify({"status": "error", "message": "Falha ao ler os produtos."}), 502


def _produto_revisao(produto_id):
    rows = supabase_rest.service_get(f"products?id=eq.{int(produto_id)}&select={CAMPOS_REVISAO}")
    return rows[0] if rows else None


@bp.route("/api/admin/revisao/<int:produto_id>/arquivo", methods=["GET"])
def admin_revisao_arquivo(produto_id):
    """Link de 10 minutos para o admin baixar o arquivo ENVIADO (ainda não aprovado)."""
    if not _admin_ok():
        return _nao_autorizado()
    p = _produto_revisao(produto_id)
    if not p or not p.get("arquivo_path"):
        return jsonify({"status": "error", "message": "Produto sem arquivo."}), 404
    url = downloads_service.link_assinado(downloads_service.BUCKET_APPS, p["arquivo_path"])
    if not url:
        return jsonify({"status": "error", "message": "Não deu para gerar o link."}), 502
    return jsonify({"status": "ok", "url": url})


@bp.route("/api/admin/revisao/<int:produto_id>/verificar", methods=["POST"])
def admin_revisao_verificar(produto_id):
    """Baixa o arquivo enviado, confere o SHA-256 declarado e passa o ClamAV se houver."""
    if not _admin_ok():
        return _nao_autorizado()
    p = _produto_revisao(produto_id)
    if not p or not p.get("arquivo_path"):
        return jsonify({"status": "error", "message": "Produto sem arquivo."}), 404
    url = downloads_service.link_assinado(downloads_service.BUCKET_APPS, p["arquivo_path"])
    if not url:
        return jsonify({"status": "error", "message": "Não deu para gerar o link."}), 502
    h = hashlib.sha256()
    total = 0
    clam = shutil.which("clamscan")
    antivirus = "indisponivel"
    try:
        with tempfile.NamedTemporaryFile(delete=True) as tmp:
            with requests.get(url, stream=True, timeout=60) as r:
                r.raise_for_status()
                for bloco in r.iter_content(1024 * 1024):
                    h.update(bloco)
                    total += len(bloco)
                    if clam:
                        tmp.write(bloco)
            if clam:
                tmp.flush()
                proc = subprocess.run([clam, "--no-summary", tmp.name], capture_output=True, text=True, timeout=600)
                antivirus = "limpo" if proc.returncode == 0 else ("infectado" if proc.returncode == 1 else "erro")
    except Exception as e:
        logger.error(f"[REVISAO] Verificar {produto_id}: {e}")
        return jsonify({"status": "error", "message": "Falha ao baixar o arquivo."}), 502
    sha = h.hexdigest()
    return jsonify({"status": "ok", "sha256": sha, "bytes": total,
                    "confere": (sha == (p.get("arquivo_sha256") or "").lower()),
                    "antivirus": antivirus})


@bp.route("/api/admin/revisao/<int:produto_id>", methods=["POST"])
def admin_revisao_decidir(produto_id):
    """Body: {"acao": "aprovar"|"reprovar", "nota": "..."}. Reprovar exige nota."""
    if not _admin_ok():
        return _nao_autorizado()
    dados = request.get_json(silent=True) or {}
    acao = dados.get("acao")
    nota = str(dados.get("nota") or "").strip()[:1000]
    if acao not in ("aprovar", "reprovar"):
        return jsonify({"status": "error", "message": "Ação inválida."}), 400
    if acao == "reprovar" and not nota:
        return jsonify({"status": "error", "message": "Diga ao autor o que corrigir."}), 400
    try:
        p = _produto_revisao(produto_id)
        if not p:
            return jsonify({"status": "error", "message": "Produto não encontrado."}), 404
        agora = datetime.utcnow().isoformat()
        if acao == "aprovar":
            if (p.get("entrega") == "arquivo") and not p.get("arquivo_path"):
                return jsonify({"status": "error", "message": "Produto de arquivo sem arquivo enviado."}), 400
            mudanca = {"revisao_status": "aprovado", "liberado": True, "active": True,
                       "revisao_nota": nota or None, "revisado_em": agora}
            if p.get("arquivo_path"):
                mudanca.update({"arquivo_aprovado_path": p.get("arquivo_path"),
                                "arquivo_aprovado_nome": p.get("arquivo_nome"),
                                "arquivo_aprovado_sha256": p.get("arquivo_sha256"),
                                "arquivo_aprovado_bytes": p.get("arquivo_bytes"),
                                "versao_aprovada": p.get("versao")})
        else:
            mudanca = {"revisao_status": "reprovado", "revisao_nota": nota, "revisado_em": agora}
        supabase_rest.service_patch(f"products?id=eq.{int(produto_id)}", mudanca)
        try:
            supabase_rest.service_post("produto_revisoes", {
                "produto_id": int(produto_id), "versao": p.get("versao"), "arquivo_path": p.get("arquivo_path"),
                "sha256": p.get("arquivo_sha256"), "status": "aprovado" if acao == "aprovar" else "reprovado",
                "nota": nota or None, "revisor": "admin"})
        except Exception as e:
            logger.error(f"[REVISAO] Histórico {produto_id}: {e}")

        destino = supabase_rest.email_do_usuario(p.get("author_id"))
        titulo = p.get("title") or f"produto {produto_id}"
        if acao == "aprovar":
            email_service.enviar_email_simples(
                destino, f"BrooStore: \"{titulo}\" foi aprovado e já está à venda 🎉",
                ["Boa notícia: revisamos o seu produto e ele já aparece na vitrine.",
                 *([f"Recado da revisão: {nota}"] if nota else [])],
                botao=("Ver na loja", f"https://broostore.com.br/produto/{int(produto_id)}"))
        else:
            email_service.enviar_email_simples(
                destino, f"BrooStore: \"{titulo}\" precisa de um ajuste",
                ["Revisamos o seu produto e ele ainda não pode ir para a vitrine.", f"O que corrigir: {nota}",
                 "Faça o ajuste na Área do autor e envie para revisão de novo."],
                botao=("Abrir a Área do autor", "https://mercadopago-final.onrender.com/static/autor-login.html"))
        return jsonify({"status": "ok", "revisao_status": mudanca["revisao_status"]})
    except Exception as e:
        logger.error(f"[REVISAO] Decidir {produto_id}: {e}")
        return jsonify({"status": "error", "message": "Falha ao salvar a decisão."}), 502
