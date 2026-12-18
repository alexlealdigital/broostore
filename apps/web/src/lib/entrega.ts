/**
 * Apps e jogos de criadores: plataformas, "Como você recebe" e avisos honestos de instalação.
 * Livro/PDF continua como sempre (entrega `pdf`).
 */
import type { Entrega } from '@/types';

export const PLATAFORMAS = ['web', 'android', 'windows', 'mac', 'linux'] as const;
export type Plataforma = (typeof PLATAFORMAS)[number];

export const ROTULO_PLATAFORMA: Record<Plataforma, string> = {
  web: 'Navegador',
  android: 'Android',
  windows: 'Windows',
  mac: 'Mac',
  linux: 'Linux',
};

export function normalizarEntrega(valor: unknown): Entrega {
  const v = typeof valor === 'string' ? valor.trim().toLowerCase() : '';
  return v === 'arquivo' || v === 'chave' ? v : 'pdf';
}

/** Só plataformas conhecidas, sem repetir, na ordem da lista oficial. */
export function normalizarPlataformas(valor: unknown): Plataforma[] {
  if (!Array.isArray(valor)) return [];
  const marcadas = new Set(valor.map((v) => String(v).trim().toLowerCase()));
  return PLATAFORMAS.filter((p) => marcadas.has(p));
}

export function ehAppDeCriador(entrega: Entrega): boolean {
  return entrega !== 'pdf';
}

/** Passos de "Como você recebe" (curtos, para ler no celular). */
export function passosRecebimento(entrega: Entrega): string[] {
  switch (entrega) {
    case 'arquivo':
      return [
        'Assim que o pagamento é confirmado, chega um e-mail com um link de download só seu.',
        'O link vale 30 dias e 5 downloads. Perdeu? Peça outro na página Reenviar minha compra.',
      ];
    case 'chave':
      return [
        'Assim que o pagamento é confirmado, chega um e-mail com a sua chave de acesso e o endereço do app.',
        'Abra o app e cole a chave quando ele pedir.',
      ];
    default:
      return ['Assim que o pagamento é confirmado, chega um e-mail com o link do arquivo.'];
  }
}

/** Avisos que evitam frustração (e reembolso) antes da compra. */
export function avisosPlataforma(plataformas: readonly string[], entrega: Entrega): string[] {
  const p = new Set(plataformas);
  const avisos: string[] = [];
  if (entrega === 'arquivo' && p.has('android'))
    avisos.push('Android: o app é instalado pelo arquivo .apk. O celular pede para permitir a instalação "de fontes desconhecidas" na primeira vez.');
  if (entrega === 'arquivo' && p.has('windows'))
    avisos.push('Windows: se aparecer "O Windows protegeu o computador", toque em "Mais informações" e depois em "Executar assim mesmo".');
  if (entrega === 'arquivo' && p.has('mac'))
    avisos.push('Mac: na primeira vez, abra com o botão direito e escolha "Abrir".');
  if (!p.has('web'))
    avisos.push('iPhone e iPad: não instalam este produto (a Apple só permite apps da App Store).');
  else
    avisos.push('iPhone e iPad: funciona pelo navegador.');
  return avisos;
}
