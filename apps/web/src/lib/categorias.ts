/**
 * FONTE UNICA DA VERDADE da taxonomia de produtos.
 *
 *   products.tipo            -> area da loja
 *   ebook (e QUALQUER outro) -> digitais
 *   game | app | assinatura  -> aplicativos
 *   fisico                   -> NAO E VENDIDO (a BrooStore e 100% digital desde 26/11/2026;
 *                               produtos com esse tipo ficam fora da vitrine, ver products.ts)
 *
 * O valor e sempre normalizado com trim().toLowerCase() antes de comparar.
 * Mantenha este arquivo em sincronia com docs/ARQUITETURA.md.
 */
import {
  AppWindow,
  BookOpen,
  Gamepad2,
  KeyRound,
  Repeat,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import type { Area } from '@/types';

export const AREAS: readonly Area[] = ['digitais', 'aplicativos'] as const;

/** Tipos que pertencem a cada area (alem do default digital para valores desconhecidos). */
export const TIPOS_APLICATIVOS: readonly string[] = ['game', 'app', 'assinatura'];

export interface AreaInfo {
  slug: Area;
  /** Rotulo plural, usado em abas e titulos. */
  label: string;
  /** Texto curto para o card de entrada da home. */
  descricao: string;
  /** Como o cliente recebe o produto. */
  entrega: string;
  icon: LucideIcon;
}

export const AREA_INFO: Record<Area, AreaInfo> = {
  digitais: {
    slug: 'digitais',
    label: 'Digitais',
    descricao: 'Ebooks, PDFs, audiolivros e HQs digitais, com envio imediato por e-mail.',
    entrega: 'Entrega imediata por e-mail',
    icon: BookOpen,
  },
  aplicativos: {
    slug: 'aplicativos',
    label: 'Apps e jogos',
    descricao: 'Games, apps e SaaS com licença enviada por e-mail na hora.',
    entrega: 'Licença enviada por e-mail',
    icon: AppWindow,
  },
};

/** trim().toLowerCase(); null/undefined viram string vazia. */
export function normalizarTipo(tipo: unknown): string {
  return typeof tipo === 'string' ? tipo.trim().toLowerCase() : '';
}

/** Tipos que a loja NAO vende mais (produto fisico). Ficam fora da vitrine e do checkout. */
export const TIPOS_FORA_DA_LOJA: readonly string[] = ['fisico'];

/** O produto e de um tipo que a loja nao vende (ex.: fisico)? */
export function tipoForaDaLoja(tipo: unknown): boolean {
  return TIPOS_FORA_DA_LOJA.includes(normalizarTipo(tipo));
}

/** Area da loja a que um `tipo` pertence. Desconhecido ou vazio => digitais. */
export function areaDoTipo(tipo: unknown): Area {
  const t = normalizarTipo(tipo);
  if (TIPOS_APLICATIVOS.includes(t)) return 'aplicativos';
  return 'digitais';
}

/** Valida o parametro `?area=`; devolve null quando ausente/invalido (= todas). */
export function parseArea(value: string | null | undefined): Area | null {
  const v = normalizarTipo(value);
  return (AREAS as readonly string[]).includes(v) ? (v as Area) : null;
}

export interface TipoInfo {
  /** tipo normalizado */
  tipo: string;
  area: Area;
  label: string;
  icon: LucideIcon;
}

const TIPO_LABELS: Record<string, { label: string; icon: LucideIcon }> = {
  ebook: { label: 'Ebook', icon: BookOpen },
  game: { label: 'Game', icon: Gamepad2 },
  app: { label: 'App', icon: AppWindow },
  assinatura: { label: 'Assinatura', icon: Repeat },
};

/** Rotulo e icone do tipo para badges. Tipos desconhecidos aparecem como "Digital". */
export function tipoInfo(tipo: unknown): TipoInfo {
  const t = normalizarTipo(tipo);
  const known = TIPO_LABELS[t];
  if (known) return { tipo: t, area: areaDoTipo(t), ...known };
  return { tipo: t || 'ebook', area: 'digitais', label: 'Digital', icon: Zap };
}

export type Entrega = 'email-link' | 'email-licenca';

/** Regra de entrega do negocio: digital -> link por e-mail; app/assinatura -> licenca. */
export function entregaDaArea(area: Area): Entrega {
  if (area === 'aplicativos') return 'email-licenca';
  return 'email-link';
}

export function entregaDoTipo(tipo: unknown): Entrega {
  return entregaDaArea(areaDoTipo(tipo));
}

export const ENTREGA_ICON: Record<Entrega, LucideIcon> = {
  'email-link': Zap,
  'email-licenca': KeyRound,
};

/** Classificacao indicativa: valores aceitos e rotulos. Desconhecido => "L". */
export const CLASSIFICACOES = ['L', '10', '12', '14', '16', '18'] as const;
export type Classificacao = (typeof CLASSIFICACOES)[number];

export function normalizarClassificacao(value: unknown): Classificacao {
  const v = typeof value === 'string' || typeof value === 'number' ? String(value).trim().toUpperCase() : '';
  const limpo = v.replace(/\+|ANOS/g, '').trim();
  return (CLASSIFICACOES as readonly string[]).includes(limpo) ? (limpo as Classificacao) : 'L';
}

export function rotuloClassificacao(c: Classificacao): string {
  return c === 'L' ? 'L' : `${c}+`;
}

export function descricaoClassificacao(c: Classificacao): string {
  return c === 'L' ? 'Classificação indicativa: livre para todos os públicos' : `Classificação indicativa: ${c} anos`;
}
