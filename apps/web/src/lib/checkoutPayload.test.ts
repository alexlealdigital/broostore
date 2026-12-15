import { describe, expect, it } from 'vitest';
import { buildCardPayload, buildPixPayload } from './checkoutPayload';

const customer = { nome: ' Ana Souza ', email: ' ana@ex.com ', telefone: '(11) 99999-8888' };
describe('buildPixPayload', () => {
  it('so campos basicos: a loja e 100% digital (sem endereco/frete)', () => {
    expect(buildPixPayload({ productId: 3, customer, cupomId: null })).toEqual({
      email: 'ana@ex.com',
      nome: 'Ana Souza',
      telefone: '(11) 99999-8888',
      product_id: 3,
      cupom_id: null,
    });
  });
});

describe('buildCardPayload', () => {
  const payload = buildCardPayload({
    productId: 3,
    customer,
    cupomId: null,
    token: 'tok_123',
    paymentMethodId: 'visa',
    issuerId: 25,
    installments: 3,
    cpf: '123.456.789-09',
  });

  it('leva o token, bandeira, parcelas e CPF apenas em digitos', () => {
    expect(payload).toMatchObject({ token: 'tok_123', payment_method_id: 'visa', issuer_id: 25, installments: 3, cpf: '12345678909' });
  });

  it('NAO contem numero, validade, cvv ou nome do titular do cartao', () => {
    const keys = Object.keys(payload);
    for (const forbidden of ['card_number', 'cardNumber', 'number', 'numero_cartao', 'cvv', 'security_code', 'securityCode', 'expiry', 'validade', 'expiration', 'cardholder', 'holder']) {
      expect(keys).not.toContain(forbidden);
    }
    const json = JSON.stringify(payload);
    expect(json).not.toMatch(/4111\s?1111/);
  });

  it('parcelas invalidas viram 1', () => {
    expect(buildCardPayload({ productId: 1, customer, cupomId: null, token: 't', paymentMethodId: 'visa', issuerId: null, installments: 0, cpf: '1' }).installments).toBe(1);
    expect(buildCardPayload({ productId: 1, customer, cupomId: null, token: 't', paymentMethodId: 'visa', issuerId: null, installments: NaN, cpf: '1' }).installments).toBe(1);
  });
});

describe('afiliado no payload', () => {
  it('inclui vendedor_codigo no PIX e no cartao quando ha link de afiliado', () => {
    expect(buildPixPayload({ productId: 3, customer, cupomId: null, vendedorCodigo: 'ANA10' }).vendedor_codigo).toBe('ANA10');
    const card = buildCardPayload({ productId: 1, customer, cupomId: null, vendedorCodigo: 'ANA10', token: 't', paymentMethodId: 'visa', issuerId: null, installments: 1, cpf: '1' });
    expect(card.vendedor_codigo).toBe('ANA10');
  });

  it('sem afiliado, a chave nem aparece', () => {
    expect('vendedor_codigo' in buildPixPayload({ productId: 3, customer, cupomId: null, vendedorCodigo: null })).toBe(false);
  });
});
