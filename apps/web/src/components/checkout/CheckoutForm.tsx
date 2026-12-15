import { CreditCard, Lock, ShieldCheck } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { useCardForm } from '@/hooks/useCardForm';
import type { CheckoutProduct } from '@/hooks/useCheckoutProduct';
import { useCheckoutPayment } from '@/hooks/useCheckoutPayment';
import { useCoupon } from '@/hooks/useCoupon';
import { loadMercadoPagoSdk } from '@/lib/mercadopago';
import { validateCustomer, type CustomerForm, type FieldErrors } from '@/lib/checkoutValidation';
import { refAtual } from '@/lib/afiliado';
import type { BasePaymentInput } from '@/lib/checkoutPayload';
import { formatBRL } from '@/lib/format';
import { computeTotals } from '@/lib/totals';
import { CardFields } from './CardFields';
import { CouponSection } from './CouponSection';
import { CustomerSection } from './CustomerSection';
import { OrderSummary } from './OrderSummary';
import { PaymentReview, PaymentSuccess } from './PaymentSuccess';
import { PaymentTabs, type PaymentMethod } from './PaymentTabs';
import { PixPayment } from './PixPayment';
import { Section } from './Section';
import { SlowNotice } from './SlowNotice';

export interface CheckoutPrefill {
  email: string | null;
  nome: string;
}

interface Props {
  product: CheckoutProduct;
  prefill: CheckoutPrefill;
  returnUrl: string | null;
}

export function CheckoutForm({ product, prefill, returnUrl }: Props) {
  const formRef = useRef<HTMLFormElement>(null);

  const [customer, setCustomer] = useState<CustomerForm>({ nome: prefill.nome, email: prefill.email ?? '', telefone: '' });
  const [method, setMethod] = useState<PaymentMethod>('pix');
  const [customerErrors, setCustomerErrors] = useState<FieldErrors>({});

  const coupon = useCoupon(product.id, product.price);
  const payment = useCheckoutPayment();

  const appliedCoupon = coupon.state.status === 'applied' ? coupon.state : null;
  const totals = useMemo(
    () => computeTotals(product.price, appliedCoupon?.calculo ?? null),
    [product.price, appliedCoupon],
  );

  const cardActive = method === 'cartao' && !payment.result;
  const card = useCardForm(totals.total, cardActive);

  // SDK do Mercado Pago so e baixado quando o cliente abre a aba Cartao.
  useEffect(() => {
    if (cardActive) void loadMercadoPagoSdk().catch(() => undefined);
  }, [cardActive]);

  const setCustomerField = useCallback((field: keyof CustomerForm, value: string) => {
    setCustomer((c) => ({ ...c, [field]: value }));
    setCustomerErrors((e) => (e[field] ? { ...e, [field]: '' } : e));
  }, []);

  const focusFirstInvalid = () => {
    requestAnimationFrame(() => {
      const el = formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]');
      el?.focus();
      el?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    });
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (payment.busy) return;
    payment.setError(null);

    const cErr = validateCustomer(customer);
    setCustomerErrors(cErr);
    if (Object.keys(cErr).length > 0) {
      focusFirstInvalid();
      return;
    }

    const input: BasePaymentInput = {
      productId: product.id,
      customer,
      cupomId: appliedCoupon?.cupom.id ?? null,
      vendedorCodigo: refAtual(),
    };

    if (method === 'pix') {
      await payment.payPix(input);
      return;
    }
    const cardInput = await card.validate();
    if (!cardInput) {
      focusFirstInvalid();
      return;
    }
    await payment.payCard(input, cardInput);
  };

  /* ---------- telas de resultado ---------- */
  const { result } = payment;

  if (result?.kind === 'paid') {
    return (
      <PaymentSuccess
        area={product.area}
        email={customer.email}
        productTitle={product.title}
        total={result.total ?? totals.total}
        message={result.message}
        returnUrl={returnUrl}
      />
    );
  }
  if (result?.kind === 'review') {
    return <PaymentReview message={result.message} returnUrl={returnUrl} />;
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start">
      <div className="order-2 min-w-0 lg:order-1">
        {result?.kind === 'pix' ? (
          <PixPayment
            pix={result.pix}
            externalReference={result.externalReference}
            total={result.total}
            email={customer.email}
            onPaid={() => payment.markPaid('pix', result.total ?? totals.total)}
            onNewCode={payment.clearResult}
          />
        ) : (
          <form ref={formRef} onSubmit={onSubmit} noValidate className="grid grid-cols-1 gap-5">
            <Section step={1} title="Seus dados">
              <CustomerSection
                values={customer}
                errors={customerErrors}
                onChange={setCustomerField}
                emailLocked={Boolean(prefill.email)}
                emailHint={
                  prefill.email
                    ? 'Vinculado à sua conta BrooStock.'
                    : product.area === 'aplicativos'
                      ? 'A licença fica vinculada a este e-mail.'
                      : 'Enviaremos a confirmação e o produto para este e-mail.'
                }
              />
            </Section>

            <Section step={2} title="Cupom de desconto">
              <CouponSection state={coupon.state} slow={coupon.slow} onApply={(c) => void coupon.apply(c)} onRemove={coupon.remove} />
            </Section>

            <Section step={3} title="Pagamento">
              <PaymentTabs value={method} onChange={(m) => { setMethod(m); payment.setError(null); }} />

              <div className="mt-5">
                {method === 'pix' ? (
                  <div role="tabpanel" id="panel-pix" aria-labelledby="tab-pix" className="space-y-3 text-sm text-ink-muted">
                    <p>
                      Gere um QR Code e pague pelo app do seu banco. A confirmação é rápida e o produto é liberado assim que o pagamento é
                      identificado.
                    </p>
                  </div>
                ) : (
                  <div role="tabpanel" id="panel-cartao" aria-labelledby="tab-cartao">
                    <p className="mb-4 flex items-start gap-2 rounded-lg bg-surface p-3 text-xs leading-5 text-ink-muted">
                      <ShieldCheck aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                      Os dados do cartão são enviados diretamente ao Mercado Pago e nunca passam pelos nossos servidores.
                    </p>
                    <CardFields
                      values={card.values}
                      errors={card.errors}
                      bin={card.bin}
                      installments={card.installments}
                      sdkError={card.sdkError}
                      onChange={card.setField}
                      onInstallments={card.setInstallments}
                    />
                  </div>
                )}
              </div>

              <div className="mt-5 space-y-3">
                {payment.error && <Alert tone="error">{payment.error}</Alert>}
                <SlowNotice show={payment.slow && payment.busy !== null} />
                <Button type="submit" variant={method === 'pix' ? 'success' : 'primary'} size="lg" className="w-full" loading={payment.busy !== null}>
                  {payment.busy === 'pix' ? (
                    'Gerando PIX...'
                  ) : payment.busy === 'cartao' ? (
                    'Processando pagamento...'
                  ) : method === 'pix' ? (
                    <>
                      <Lock aria-hidden="true" className="h-4 w-4" /> Gerar QR Code PIX · {formatBRL(totals.total)}
                    </>
                  ) : (
                    <>
                      <CreditCard aria-hidden="true" className="h-4 w-4" /> Pagar {formatBRL(totals.total)} com cartão
                    </>
                  )}
                </Button>
                <p className="text-center text-xs text-ink-muted">
                  Ao continuar, você concorda com os{' '}
                  <a href="/termos" target="_blank" rel="noopener noreferrer" className="font-medium text-brand-700 underline">
                    Termos de uso
                  </a>{' '}
                  e a{' '}
                  <a href="/privacidade" target="_blank" rel="noopener noreferrer" className="font-medium text-brand-700 underline">
                    Política de privacidade
                  </a>
                  .
                </p>
              </div>
            </Section>
          </form>
        )}
      </div>

      <div className={`order-1 lg:sticky lg:top-6 lg:order-2 ${result?.kind === 'pix' ? 'hidden lg:block' : ''}`}>
        <OrderSummary
          product={product}
          totals={totals}
          couponCode={appliedCoupon?.cupom.codigo}
        />
      </div>
    </div>
  );
}
