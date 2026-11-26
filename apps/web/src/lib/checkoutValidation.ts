/** Validacao dos formularios do checkout (funcoes puras). Chaves de erro = campo. */
import { onlyDigits } from './format';
import { isCPF, isCvv, isEmail, isFullName, isLuhnValid, isPhone, parseExpiry, type ParsedExpiry } from './validators';

export type FieldErrors = Record<string, string>;

export interface CustomerForm {
  nome: string;
  email: string;
  telefone: string;
}

export interface CardForm {
  number: string;
  expiry: string;
  cvv: string;
  holder: string;
  cpf: string;
}

export function validateCustomer(c: CustomerForm): FieldErrors {
  const e: FieldErrors = {};
  if (!isFullName(c.nome)) e.nome = 'Informe seu nome completo.';
  if (!isEmail(c.email)) e.email = 'Informe um e-mail válido.';
  if (!isPhone(c.telefone)) e.telefone = 'Informe um telefone com DDD.';
  return e;
}

export function validateCard(c: CardForm, now: Date = new Date()): { errors: FieldErrors; expiry: ParsedExpiry | null } {
  const e: FieldErrors = {};
  if (!isLuhnValid(onlyDigits(c.number))) e.number = 'Número do cartão inválido.';
  const expiry = parseExpiry(c.expiry, now);
  if (!expiry) e.expiry = 'Validade inválida (MM/AA).';
  if (!isCvv(c.cvv)) e.cvv = 'CVV inválido.';
  if (!isFullName(c.holder)) e.holder = 'Informe o nome como está no cartão.';
  if (!isCPF(c.cpf)) e.cpf = 'CPF inválido.';
  return { errors: e, expiry };
}

/** Primeiro campo com erro, na ordem de exibicao, para mover o foco. */
export function firstErrorKey(errors: FieldErrors, order: string[]): string | null {
  return order.find((k) => errors[k]) ?? null;
}
