"""Acesso ao Supabase via REST (PostgREST).

  * Leitura de produtos (fonte da verdade de preço/frete/tipo) com a chave anon.
  * Sincronização do produto local a partir do Supabase (checkout PIX e cartão).
  * Registro de venda (tabela ``sales`` do Supabase) com a service role key.
"""
import logging

import requests

from ..config import get_settings
from ..extensions import db
from ..models import PlanoChave, Produto

logger = logging.getLogger("broostore")

SELECT_CHECKOUT = "id,title,price,link_pdf,frete,tipo,peso_kg,altura_cm,largura_cm,comprimento_cm"
SELECT_SYNC = "id,title,price,link_pdf"
SELECT_FRETE = "id,price,tipo,peso_kg,altura_cm,largura_cm,comprimento_cm"
# Apps e jogos de criadores (migração 08). Lido à parte: se as colunas ainda não existirem,
# só esta leitura falha e o checkout segue exatamente como antes.
SELECT_ENTREGA = ("id,entrega,active,liberado,revisao_status,link,arquivo_aprovado_path,"
                  "chave_dias,chave_aparelhos,chave_prefixo")
ENTREGAS_APP = ("arquivo", "chave")


def _anon_headers():
    settings = get_settings()
    return {"apikey": settings.supabase_anon_key, "Authorization": f"Bearer {settings.supabase_anon_key}"}


def buscar_produto_rows(product_id, select, timeout=None):
    """GET /rest/v1/products?id=eq.<id>&select=... -> lista de linhas (JSON).

    ``timeout`` só é enviado ao ``requests`` quando informado (como no original,
    onde apenas a cotação de frete usava timeout).
    """
    settings = get_settings()
    kwargs = {"headers": _anon_headers()}
    if timeout is not None:
        kwargs["timeout"] = timeout
    resp = requests.get(
        f"{settings.supabase_url}/rest/v1/products?id=eq.{product_id}&select={select}",
        **kwargs
    )
    return resp.json()


def sincronizar_produto_checkout(product_id, produto, log_erro):
    """Sincroniza preço/dados do produto com o Supabase antes de cobrar.

    Retorna ``(produto, tipo_autoritativo, frete_autoritativo, p_dados)``.
    Qualquer falha no Supabase é registrada em ``log_erro`` e NÃO interrompe o
    checkout (usa o produto local), exatamente como no original.
    """
    frete_autoritativo = None
    tipo_autoritativo = produto.tipo if produto else None
    p_dados = {}  # dados físicos do Supabase para recotação de frete
    try:
        rows = buscar_produto_rows(product_id, SELECT_CHECKOUT)
        if rows:
            p = rows[0]
            tipo_autoritativo = (p.get("tipo") or "ebook").strip().lower()
            frete_autoritativo = float(p.get("frete") or 0)
            p_dados = {
                "price": float(p.get("price") or 0),
                "peso_kg": p.get("peso_kg"), "altura_cm": p.get("altura_cm"),
                "largura_cm": p.get("largura_cm"), "comprimento_cm": p.get("comprimento_cm"),
            }
            if not produto:
                # Produto novo: cria localmente
                produto = Produto(
                    id=p["id"],
                    nome=p["title"],
                    preco=float(p["price"]),
                    link_download=p.get("link_pdf") or "",
                    tipo=tipo_autoritativo
                )
                db.session.add(produto)
            else:
                # Produto existente: sempre atualiza preço/link/tipo do Supabase
                produto.preco = float(p["price"])
                produto.nome = p["title"]
                produto.link_download = p.get("link_pdf") or produto.link_download
                produto.tipo = tipo_autoritativo
            db.session.commit()
    except Exception as e:
        logger.error(f"{log_erro}: {e}")
    if produto is not None:
        sincronizar_entrega(product_id, produto)
    return produto, tipo_autoritativo, frete_autoritativo, p_dados


def _rotulo_dias(dias):
    if not dias:
        return "vitalicia"
    return {30: "mensal", 365: "anual"}.get(int(dias), f"{int(dias)} dias")


def sincronizar_entrega(product_id, produto):
    """Copia a forma de entrega do produto (products → produtos) e marca se está à venda.

    Define ``produto.entrega_info`` (não gravado): ``{"a_venda": bool, "motivo": str|None}``.
    Nunca levanta: produto antigo (sem as colunas) continua como sempre."""
    produto.entrega_info = {"a_venda": True, "motivo": None}
    try:
        rows = buscar_produto_rows(product_id, SELECT_ENTREGA)
        if not rows or not isinstance(rows, list):
            return
        p = rows[0]
        entrega = (p.get("entrega") or "").strip().lower() or None
        if entrega is None:
            return
        produto.entrega = entrega
        if entrega not in ENTREGAS_APP:
            db.session.commit()
            return
        if entrega == "arquivo":
            produto.arquivo_path = p.get("arquivo_aprovado_path")
        if entrega == "chave" and p.get("link"):
            produto.link_download = p.get("link")  # o botão do e-mail abre o app
        plano = db.session.get(PlanoChave, produto.id)
        if entrega == "chave":
            if plano is None:
                plano = PlanoChave(produto_id=produto.id)
                db.session.add(plano)
            plano.dias = p.get("chave_dias") or None
            plano.rotulo = _rotulo_dias(plano.dias)
            plano.max_dispositivos = int(p.get("chave_aparelhos") or 1)
            plano.prefixo = (p.get("chave_prefixo") or "BROO")[:8]
        elif plano is not None:
            db.session.delete(plano)  # arquivo: sem chave gerada
        db.session.commit()

        if not p.get("liberado") or p.get("active") is False:
            produto.entrega_info = {"a_venda": False, "motivo": "Este produto não está à venda no momento."}
    except Exception as e:
        db.session.rollback()
        logger.error(f"[ENTREGA] Não deu para ler a forma de entrega do produto {product_id}: {e}")


def _service_headers(extra=None):
    key = get_settings().supabase_service_role_key
    h = {"apikey": key, "Authorization": f"Bearer {key}", "Content-Type": "application/json"}
    h.update(extra or {})
    return h


def service_get(caminho, timeout=10):
    """GET no PostgREST com a service role (painel de revisão). Levanta em erro."""
    resp = requests.get(f"{get_settings().supabase_url}/rest/v1/{caminho}", headers=_service_headers(), timeout=timeout)
    if resp.status_code >= 300:
        raise RuntimeError(f"Supabase GET {caminho}: {resp.status_code} {resp.text[:200]}")
    return resp.json()


def service_patch(caminho, dados, timeout=10):
    resp = requests.patch(f"{get_settings().supabase_url}/rest/v1/{caminho}", json=dados,
                          headers=_service_headers({"Prefer": "return=representation"}), timeout=timeout)
    if resp.status_code >= 300:
        raise RuntimeError(f"Supabase PATCH {caminho}: {resp.status_code} {resp.text[:200]}")
    return resp.json()


def service_post(caminho, dados, timeout=10):
    resp = requests.post(f"{get_settings().supabase_url}/rest/v1/{caminho}", json=dados,
                         headers=_service_headers({"Prefer": "return=minimal"}), timeout=timeout)
    if resp.status_code >= 300:
        raise RuntimeError(f"Supabase POST {caminho}: {resp.status_code} {resp.text[:200]}")
    return True


def email_do_usuario(user_id):
    """E-mail de um usuário do Supabase Auth (admin API). None se não achar."""
    if not user_id:
        return None
    try:
        resp = requests.get(f"{get_settings().supabase_url}/auth/v1/admin/users/{user_id}",
                            headers=_service_headers(), timeout=10)
        if resp.status_code >= 300:
            return None
        return (resp.json() or {}).get("email")
    except Exception:
        return None


def registrar_venda_no_supabase(product_id, customer_email, amount, payment_id):
    """Insere a venda na tabela sales do Supabase para o dashboard atualizar."""
    settings = get_settings()
    service_key = settings.supabase_service_role_key
    if not service_key:
        logger.error("[WORKER] ❌ ERRO: SUPABASE_SERVICE_ROLE_KEY não configurada!")
        return False

    try:
        url = f"{settings.supabase_url}/rest/v1/sales"
        headers = {
            "apikey": service_key,
            "Authorization": f"Bearer {service_key}",
            "Content-Type": "application/json",
            "Prefer": "return=minimal"
        }

        # Verifica se payment_id já existe antes de inserir (proteção anti-duplicata)
        check_url = f"{settings.supabase_url}/rest/v1/sales?payment_id=eq.{payment_id}&select=id"
        check_resp = requests.get(check_url, headers=headers, timeout=10)
        if check_resp.status_code == 200 and check_resp.json():
            logger.warning(f"[WORKER] ⚠️ Venda {payment_id} já registrada no Supabase. Ignorando duplicata.")
            return True

        payload = {
            "product_id": int(product_id),
            "customer_email": str(customer_email),
            "amount": float(amount),
            "payment_id": str(payment_id),
            "status": "paid"
        }

        logger.info(f"[WORKER] Inserindo no Supabase: Produto {product_id}, Valor {amount}")
        response = requests.post(url, json=payload, headers=headers, timeout=10)

        logger.info(f"[WORKER] Resposta Supabase: Status {response.status_code}")

        if response.status_code in [200, 201]:
            logger.info("[WORKER] ✅ Venda registrada no Supabase!")
            return True
        else:
            logger.error(f"[WORKER] ❌ Erro Supabase: {response.status_code} - {response.text}")
            return False

    except Exception as e:
        logger.error(f"[WORKER] ❌ Exceção ao conectar no Supabase: {e}")
        return False
