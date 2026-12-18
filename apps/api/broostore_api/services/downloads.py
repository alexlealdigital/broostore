"""Link pessoal de download por compra (apps, jogos e PDFs).

Cada compra ganha UM token aleatório; no banco fica só o hash dele. O link
``/api/download/<token>`` vale ``DIAS_VALIDADE`` dias e ``MAX_USOS`` cliques; cada
clique gera, na hora, um link assinado do Supabase Storage que vale 10 minutos.
Reembolso revoga (gatilho do SQL 08). Reenviar a compra troca o token.
"""
import hashlib
import logging
import re
import secrets
from datetime import datetime, timedelta
from typing import Optional
from urllib.parse import unquote, urlparse

import requests

from ..config import get_settings
from ..extensions import db
from ..models import Download

logger = logging.getLogger("broostore")

DIAS_VALIDADE = 30
MAX_USOS = 5
SEGUNDOS_LINK_ASSINADO = 600
BUCKET_APPS = "apps-arquivos"

_RE_SIGN = re.compile(r"/storage/v1/object/(?:sign|public|authenticated)/([^/]+)/(.+)$")


def hash_token(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def url_download(token: str) -> str:
    return f"{get_settings().api_public_url}/api/download/{token}"


def emitir(cobranca, produto) -> str:
    """Cria (ou troca) o token de download da cobrança e devolve o link para o e-mail.

    Idempotente por cobrança: um retry do worker troca o token (o e-mail novo leva o
    link novo) sem zerar os usos já feitos."""
    token = secrets.token_urlsafe(24)
    agora = datetime.utcnow()
    d = Download.query.filter_by(cobranca_id=cobranca.id).first()
    if d is None:
        d = Download(cobranca_id=cobranca.id, produto_id=produto.id, usos=0, max_usos=MAX_USOS,
                     expira_em=agora + timedelta(days=DIAS_VALIDADE))
        db.session.add(d)
    d.token_hash = hash_token(token)
    db.session.flush()
    return url_download(token)


def caminho_storage(produto) -> Optional[tuple]:
    """(bucket, caminho) do arquivo do produto, ou None quando só há um link externo.

    App/jogo: o arquivo APROVADO no bucket apps-arquivos. PDF antigo: tira o caminho do
    link assinado de 10 anos que o painel do autor gravou (``link_pdf``)."""
    if getattr(produto, "arquivo_path", None):
        return BUCKET_APPS, produto.arquivo_path
    link = getattr(produto, "link_download", "") or ""
    m = _RE_SIGN.search(urlparse(link).path) if link else None
    if m:
        return m.group(1), unquote(m.group(2))
    return None


def link_assinado(bucket: str, caminho: str, segundos: int = SEGUNDOS_LINK_ASSINADO) -> Optional[str]:
    """Pede ao Supabase Storage um link temporário (service role). None se falhar."""
    s = get_settings()
    if not s.supabase_service_role_key:
        logger.error("[DOWNLOAD] SUPABASE_SERVICE_ROLE_KEY ausente: não dá para assinar o link.")
        return None
    try:
        resp = requests.post(
            f"{s.supabase_url}/storage/v1/object/sign/{bucket}/{caminho}",
            json={"expiresIn": int(segundos)},
            headers={"apikey": s.supabase_service_role_key,
                     "Authorization": f"Bearer {s.supabase_service_role_key}"},
            timeout=10,
        )
        if resp.status_code >= 300:
            logger.error(f"[DOWNLOAD] Storage recusou assinar {bucket}/{caminho}: {resp.status_code}")
            return None
        rel = (resp.json() or {}).get("signedURL") or (resp.json() or {}).get("signedUrl")
        if not rel:
            return None
        return rel if rel.startswith("http") else f"{s.supabase_url}/storage/v1{rel}"
    except Exception as e:
        logger.error(f"[DOWNLOAD] Falha ao assinar link: {e}")
        return None


def destino(produto) -> Optional[str]:
    """Para onde o clique vai: link assinado de 10 min; sem caminho no Storage, o link antigo."""
    alvo = caminho_storage(produto)
    if alvo:
        url = link_assinado(*alvo)
        if url:
            return url
    link = getattr(produto, "link_download", "") or ""
    return link if link.startswith("http") else None
