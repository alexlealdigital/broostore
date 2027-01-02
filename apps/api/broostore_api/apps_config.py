"""Registro dos APPS vendidos por assinatura/licença (modelo "conta + e-mail", como o BrooStock).

É a ÚNICA fonte de verdade sobre cada app: nome, endereço, dias de teste grátis e
textos dos e-mails. Para cadastrar um app novo basta acrescentar uma entrada em ``APPS``
(ver docs/PADRAO_NOVO_APP.md). Nenhuma outra linha de código muda.

Convenção do "slug" (chave do dicionário): minúsculas, sem espaços, ex.: ``broostock``.
O mesmo slug é usado em:
  - ``licencas.app`` e ``planos_assinatura.app`` (banco da BrooStore);
  - ``?app=<slug>`` nas rotas ``/api/licenca/status`` e ``/api/licenca/trial``;
  - ``<SLUG>_SUPABASE_URL`` / ``<SLUG>_SUPABASE_SERVICE_KEY`` (variáveis do Render).
"""
import re

from .config import app_env, get_settings

APP_PADRAO = "broostock"  # usado quando o cliente antigo não manda ?app=

_SLUG_RE = re.compile(r"^[a-z0-9][a-z0-9_-]{1,39}$")

APPS = {
    "broostock": {
        "nome": "BrooStock",
        "url": "https://brootechstock.netlify.app",       # origem (CORS) e base dos links
        "login_path": "/login",
        "painel_path": "/painel",
        "trial_dias": 7,
        "uso": "seu estoque e seu painel financeiro",     # "para voltar a acessar ___"
        "boas_vindas_passos": [
            "Cadastre seu primeiro produto (custo, preço e estoque mínimo).",
            "Registre uma venda em Movimentações.",
            "Veja seu lucro e sua margem no Painel.",
        ],
    },
    "virejogo": {
        "nome": "Vire Jogo",
        "url": "https://virejogo.netlify.app",
        "login_path": "/painel/",
        "painel_path": "/painel/",
        "trial_dias": 0,                                  # sem teste grátis: a prévia jogável é no /criar
        # O Vire Jogo manda o próprio e-mail com o link do jogo e o período dele no ar;
        # o da BrooStore vira só o recibo: sem botão de login, sem "válida até" (a licença
        # interna da BrooStore não é a validade do jogo) e sem aviso de renovação.
        # Desde 20/11/2026 o painel abre com e-mail e senha (não há mais chave de acesso).
        "email_licenca_sem_botao": True,
        "email_licenca_recibo": True,
        "email_licenca_paragrafo": (
            "Em instantes você recebe um e-mail do <strong>Vire Jogo</strong> com o "
            "link do seu jogo e o período em que ele fica no ar. Para entrar no painel, use o "
            "<strong>e-mail e a senha</strong> que você criou na compra."),
        "uso": "o painel e os jogos da sua loja",
        "boas_vindas_passos": [
            "Abra o painel e confira o seu jogo no ar.",
            "Compartilhe o link no WhatsApp e no Instagram e coloque o QR Code no balcão.",
            "Valide os cupons dos clientes pelo painel.",
        ],
        # Nome do plano mostrado ao cliente (e-mails). Sem entrada, usa o rótulo.
        "planos": {
            "pacote:teste": "Teste de pagamento",
            "pacote:black-friday-2026": "Pacote Black Friday 2026",
            "pacote:natal-2026": "Pacote Natal 2026",
            "pacote:pet-2026": "Pula Pet: jogo do seu pet",
            "pacote:piloto-2026": "Acelera, Piloto!: seu jogo de moto",
            "combo:bf-natal-2026": "Combo Black Friday + Natal 2026",
            "lote:3": "Lote de revenda · 3 jogos",
            "lote:5": "Lote de revenda · 5 jogos",
            "lote:10": "Lote de revenda · 10 jogos",
            "lote:25": "Lote de revenda · 25 jogos",
            "anual": "Anual",
            "master": "Master",
        },
    },
    "myeggs": {
        "nome": "myEggs Anúncios",
        "url": "https://myeggsgame.netlify.app",
        "login_path": "/anuncie/painel/",
        "painel_path": "/anuncie/painel/",
        "trial_dias": 0,                                  # os 7 dias grátis são do próprio myEggs (contam da aprovação)
        # A licença daqui não é a validade do anúncio (o myEggs soma os dias comprados ao
        # que sobrou do teste): o e-mail da BrooStore vira só o recibo.
        "email_licenca_recibo": True,
        "email_licenca_paragrafo": (
            "Seu anúncio no <strong>myEggs</strong> ganhou mais dias no ar. Acompanhe as "
            "exibições, os cliques e a data de vencimento no painel, com o <strong>e-mail e a "
            "senha</strong> que você criou no cadastro do anúncio."),
        "uso": "o painel do seu anúncio no myEggs",
        "boas_vindas_passos": [
            "Abra o painel e confira os dias do seu anúncio.",
            "Acompanhe as exibições e os cliques por cidade.",
            "Renove com um Pix quando quiser continuar no ar.",
        ],
        "planos": {
            "mensal": "Anúncio no myEggs · 30 dias",
            "anual": "Anúncio no myEggs · 1 ano",
        },
    },
    "brooads": {
        "nome": "BrooAds",
        "url": "https://brooads.com.br",
        "login_path": "/painel/",
        "painel_path": "/painel/",
        "trial_dias": 0,                                  # os 7 dias grátis são do próprio BrooAds (contam da publicação)
        # A licença daqui não é a validade do anúncio (o BrooAds soma os dias comprados ao
        # que sobrou do teste): o e-mail da BrooStore vira só o recibo.
        "email_licenca_recibo": True,
        "email_licenca_paragrafo": (
            "Seu anúncio no <strong>BrooAds</strong> ganhou mais dias no ar. Acompanhe as "
            "exibições, os cliques e a data de vencimento no painel, com o <strong>e-mail e a "
            "senha</strong> que você criou no cadastro do anúncio."),
        "uso": "o painel do seu anúncio no BrooAds",
        "boas_vindas_passos": [
            "Abra o painel e confira os dias do seu anúncio.",
            "Acompanhe as exibições e os cliques por cidade.",
            "Renove com um Pix quando quiser continuar no ar.",
        ],
        "planos": {
            "mensal": "BrooAds · anúncio por 30 dias",
            "anual": "BrooAds · anúncio por 1 ano",
        },
    },
    # Exemplo de app novo (descomente e ajuste):
    # "meuapp": {
    #     "nome": "MeuApp",
    #     "url": "https://meuapp.netlify.app",
    #     "login_path": "/login",
    #     "painel_path": "/painel",
    #     "trial_dias": 7,
    #     "uso": "suas planilhas e relatórios",
    #     "boas_vindas_passos": ["Crie seu primeiro projeto.", "Convide sua equipe."],
    # },
}


def slug_valido(slug):
    return bool(slug) and bool(_SLUG_RE.match(slug))


def normalizar_slug(valor):
    """Slug em minúsculas e sem espaços; vazio/None -> app padrão."""
    slug = (valor or "").strip().lower()
    return slug or APP_PADRAO


def obter_app(slug):
    """Config do app, ou None se o slug não está cadastrado."""
    return APPS.get(normalizar_slug(slug))


def config_ou_generica(slug):
    """Config do app; para um slug desconhecido (ex.: licença antiga de um app removido
    do registro) devolve uma config genérica, para o e-mail/aviso nunca quebrar."""
    slug = normalizar_slug(slug)
    cfg = APPS.get(slug)
    if cfg:
        return {**cfg, "slug": slug}
    return {
        "slug": slug,
        "nome": slug.capitalize(),
        "url": get_settings().loja_url,
        "login_path": "",
        "painel_path": "",
        "trial_dias": 7,
        "uso": "o app",
        "boas_vindas_passos": [],
    }


def url_login(slug):
    cfg = config_ou_generica(slug)
    # Compatibilidade: BROOSTOCK_URL (variável antiga do cron) continua valendo.
    override = app_env(f"{cfg['slug'].upper()}_URL")
    return override or (cfg["url"].rstrip("/") + cfg["login_path"])


def url_painel(slug):
    cfg = config_ou_generica(slug)
    return cfg["url"].rstrip("/") + cfg["painel_path"]


def nome_plano(slug, rotulo):
    """Nome do plano para o cliente: o do mapa ``planos`` do app, se houver;
    senão o rótulo com a primeira letra maiúscula (comportamento antigo)."""
    cfg = APPS.get(normalizar_slug(slug)) or {}
    nome = (cfg.get("planos") or {}).get(rotulo or "")
    return nome or (rotulo or "assinatura").capitalize()


def origens_cors():
    """Origens dos apps cadastrados, para o CORS."""
    return sorted({c["url"].rstrip("/") for c in APPS.values() if c.get("url")})
