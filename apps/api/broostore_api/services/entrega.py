"""Cumprimento do pedido (reserva de chave / ativação de licença) e e-mail de entrega.

O cumprimento é IDEMPOTENTE: se a cobrança já tem chave reservada (``chaves_licenca.cobranca_id``)
ou já aplicou a licença, uma nova execução (retry do RQ) não reserva outra chave nem
estende a licença de novo — apenas devolve os dados para reenviar o e-mail.
"""
import logging
from dataclasses import dataclass
from datetime import datetime
from typing import Optional

from .. import apps_config
from ..extensions import db
from ..models import ChaveLicenca, PlanoAssinatura
from . import chaves as chaves_service
from . import downloads as downloads_service
from . import email as email_service
from . import licencas as licencas_service

logger = logging.getLogger("broostore")

PRODUTO_COMPRESSAO_PDF = 99


class EntregaErro(Exception):
    """Falha de cumprimento (estoque esgotado, plano não configurado). O job re-levanta."""


@dataclass
class Cumprimento:
    chave_entregue: Optional[str] = None
    licenca_expira_em: Optional[datetime] = None
    rotulo_plano: Optional[str] = None
    ja_cumprido: bool = False  # True quando é um retry e nada novo foi reservado/estendido
    # --- licença por app (assinatura): usado no e-mail e no espelho do Supabase do app ---
    app_slug: Optional[str] = None
    licenca_email: Optional[str] = None
    # --- chave gerada na compra (planos_chave): validade, plano e se foi renovação ---
    chave_expira_em: Optional[datetime] = None
    chave_rotulo: Optional[str] = None
    chave_renovada: bool = False
    # --- link pessoal de download (apps/jogos com arquivo e PDFs) ---
    link_download: Optional[str] = None
    nota_download: Optional[str] = None


NOTA_DOWNLOAD = (f"Este link é só seu: vale {downloads_service.DIAS_VALIDADE} dias e "
                 f"{downloads_service.MAX_USOS} downloads. Perdeu? Peça outro em broostore.com.br/reenviar.")


def _entrega(produto):
    return (getattr(produto, "entrega", None) or "").strip().lower() or None


def _eh_download_pessoal(produto):
    """Arquivo de app/jogo, ou PDF cujo arquivo está no Storage (link antigo vira token)."""
    entrega = _entrega(produto)
    if entrega == "arquivo":
        return True
    if entrega == "chave":
        return False
    tipo = getattr(produto, "tipo", None) or "ebook"
    return tipo not in ("fisico", "assinatura", "game", "app") and downloads_service.caminho_storage(produto) is not None


def cumprir_pedido(produto, cobranca) -> Cumprimento:
    """Reserva a chave / ativa a licença do pedido (sem commit; o chamador comita)."""
    resultado = Cumprimento()

    # Produto 99 = Compressão de PDF: envia o external_reference como código de liberação
    if produto.id == PRODUTO_COMPRESSAO_PDF:
        resultado.chave_entregue = cobranca.external_reference
        logger.info(f"[WORKER] Produto PDF Compressão — enviando código: {resultado.chave_entregue}")

    elif produto.tipo == "assinatura":
        if licencas_service.licenca_ja_aplicada(cobranca):
            logger.info(f"[WORKER] Licença da cobrança {cobranca.id} já aplicada. Não estende de novo.")
            plano = db.session.get(PlanoAssinatura, produto.id)
            slug = apps_config.normalizar_slug(plano.app_slug) if plano else None
            licenca = licencas_service.licenca_da_cobranca(cobranca, slug)
            resultado.licenca_expira_em = licenca.expira_em
            resultado.rotulo_plano = plano.rotulo if plano else licenca.plano
            resultado.app_slug = licenca.app_slug
            resultado.licenca_email = licenca.cliente_email
            resultado.ja_cumprido = True
        else:
            logger.info(f"[WORKER] Ativando/renovando licença para {produto.nome}...")
            licenca_ativa, rotulo_plano = licencas_service.ativar_ou_renovar_licenca(produto, cobranca)
            if not licenca_ativa:
                db.session.rollback()
                raise EntregaErro(f"Plano de assinatura não configurado para produto {produto.id}")
            licencas_service.marcar_licenca_aplicada(cobranca)
            resultado.licenca_expira_em = licenca_ativa.expira_em
            resultado.rotulo_plano = rotulo_plano
            resultado.app_slug = licenca_ativa.app_slug
            resultado.licenca_email = licenca_ativa.cliente_email

    elif _entrega(produto) == "arquivo":
        if not getattr(produto, "arquivo_path", None):
            db.session.rollback()
            raise EntregaErro(f"Produto {produto.id} sem arquivo aprovado")
        resultado.link_download = downloads_service.emitir(cobranca, produto)
        resultado.nota_download = NOTA_DOWNLOAD

    elif produto.tipo in ["game", "app"] or _entrega(produto) == "chave":
        aplicada = chaves_service.chave_ja_aplicada(cobranca)
        gerada = None if aplicada is not None else chaves_service.gerar_ou_renovar_chave_app(produto, cobranca)
        if aplicada is not None:
            existente, renovada = aplicada
            logger.info(f"[WORKER] Chave já reservada para a cobrança {cobranca.id}. Não reserva outra.")
            resultado.chave_entregue = existente.chave_serial
            resultado.chave_expira_em = existente.expira_em
            resultado.chave_rotulo = existente.plano
            resultado.chave_renovada = renovada
            resultado.ja_cumprido = True
        elif gerada is not None:
            chave_obj, expira, rotulo, renovada = gerada
            resultado.chave_entregue = chave_obj.chave_serial
            resultado.chave_expira_em = expira
            resultado.chave_rotulo = rotulo
            resultado.chave_renovada = renovada
        else:
            # Produto sem plano em planos_chave: estoque pré-carregado (fluxo antigo).
            logger.info(f"[WORKER] Reservando chave para {produto.nome}...")
            chave_obj = ChaveLicenca.query.filter(
                ChaveLicenca.produto_id == produto.id,
                ChaveLicenca.vendida == False  # noqa: E712
            ).order_by(ChaveLicenca.id.asc()).with_for_update().first()

            if chave_obj:
                chave_obj.vendida = True
                chave_obj.vendida_em = datetime.utcnow()
                chave_obj.cobranca_id = cobranca.id
                chave_obj.cliente_email = cobranca.cliente_email
                resultado.chave_entregue = chave_obj.chave_serial
                db.session.add(chave_obj)
                logger.info(f"[WORKER] Chave reservada: {resultado.chave_entregue[:10]}...")
            else:
                logger.error("[WORKER] ERRO: Estoque esgotado!")
                db.session.rollback()
                raise EntregaErro(f"Estoque esgotado: {produto.id}")

    # PDF com arquivo no Storage: link pessoal em vez do link de 10 anos.
    if resultado.link_download is None and produto.id != PRODUTO_COMPRESSAO_PDF and _eh_download_pessoal(produto):
        try:
            resultado.link_download = downloads_service.emitir(cobranca, produto)
            resultado.nota_download = NOTA_DOWNLOAD
        except Exception as e:  # nunca deixa de entregar: cai no link antigo
            logger.error(f"[WORKER] Link pessoal falhou ({produto.id}); usando o link antigo: {e}")

    return resultado


def enviar_email_entrega(cobranca, produto, cumprimento: Cumprimento) -> bool:
    """Escolhe e envia o e-mail certo para o tipo do produto. True se enviado."""
    tipo_produto = getattr(produto, 'tipo', 'digital') or 'digital'

    # Produto físico: confirmação de pedido com endereço (sem link de download)
    if tipo_produto == 'fisico':
        return email_service.enviar_email_produto_fisico(
            destinatario=cobranca.cliente_email,
            nome_cliente=cobranca.cliente_nome,
            valor=cobranca.valor,
            nome_produto=produto.nome,
            cobranca=cobranca,
        )
    if tipo_produto == 'assinatura':
        return email_service.enviar_email_licenca(
            destinatario=cobranca.cliente_email,
            nome_cliente=cobranca.cliente_nome,
            rotulo_plano=cumprimento.rotulo_plano,
            expira_em=cumprimento.licenca_expira_em,
            app_slug=cumprimento.app_slug or apps_config.APP_PADRAO,
        )
    entrega = _entrega(produto)
    return email_service.enviar_email_confirmacao(
        destinatario=cobranca.cliente_email,
        nome_cliente=cobranca.cliente_nome,
        valor=cobranca.valor,
        link_produto=cumprimento.link_download or produto.link_download,
        rotulo_botao=("Baixar o app" if entrega == "arquivo" else
                      "Abrir o app" if entrega == "chave" else None),
        nota_download=cumprimento.nota_download,
        eh_app=(entrega == "arquivo"),
        cobranca=cobranca,
        nome_produto=produto.nome,
        chave_acesso=cumprimento.chave_entregue,
        expira_em=cumprimento.chave_expira_em,
        rotulo_plano=cumprimento.chave_rotulo,
        renovada=cumprimento.chave_renovada,
    )
