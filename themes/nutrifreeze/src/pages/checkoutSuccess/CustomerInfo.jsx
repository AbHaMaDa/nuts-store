import { useAppState } from '@components/common/context/app.js';
import { _ } from '@evershop/evershop/lib/locale/translate/_';
import { Banknote, Check, MapPin } from 'lucide-react';
import React from 'react';

/**
 * Theme override of core's checkout-success CustomerInfo (same page + name).
 *
 * - Guest orders carry a placeholder email (`…@guest.invalid`, see the theme's
 *   checkout ContactInformation). It is never shown; the shopper is told they
 *   will be contacted by phone instead.
 * - One "Delivery details" card (name, phone, address on one line) and one
 *   payment card. The billing address is only shown when it differs from the
 *   shipping address (the checkout always uses the same one).
 * - Text follows the page language: the country name is localized, the
 *   address uses the language's list separator, and the phone and order
 *   number are isolated left-to-right so they never flip inside Arabic text.
 */
const PLACEHOLDER_EMAIL = /@guest\.invalid$/i;

const isArabic = (locale) => (locale || '').toLowerCase().startsWith('ar');

function countryName(code, fallback, locale) {
  if (!code) return fallback || '';
  try {
    return (
      new Intl.DisplayNames([locale || 'en'], { type: 'region' }).of(code) ||
      fallback ||
      code
    );
  } catch {
    return fallback || code;
  }
}

/** Street → city → governorate → country, on one line. */
function addressLine(address, locale) {
  if (!address) return '';
  const parts = [
    address.addressLine1,
    address.addressLine2,
    address.addressLine3,
    address.dependentLocality?.name,
    address.locality?.name,
    address.administrativeArea?.name,
    countryName(address.country?.code, address.country?.name, locale)
  ]
    .map((part) => (typeof part === 'string' ? part.trim() : ''))
    .filter(Boolean);
  if (parts.length > 1) {
    return parts.join(isArabic(locale) ? '، ' : ', ');
  }
  // Unexpected shape: fall back to the server's display lines.
  return (address.formatted || []).join(isArabic(locale) ? '، ' : ', ');
}

const sameAddress = (a, b) =>
  JSON.stringify(a?.formatted || []) === JSON.stringify(b?.formatted || []) &&
  (a?.telephone || '') === (b?.telephone || '');

function Ltr({ children, className = '' }) {
  return (
    <bdi dir="ltr" className={className}>
      {children}
    </bdi>
  );
}

function InfoCard({ icon: Icon, title, children }) {
  return (
    <section className="nf-success__card rounded-2xl border border-border bg-card p-5 text-start">
      <h2 className="mb-4 flex items-center gap-2 text-base font-semibold">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
          <Icon className="h-4 w-4" aria-hidden="true" />
        </span>
        {title}
      </h2>
      <dl className="space-y-3 text-sm">{children}</dl>
    </section>
  );
}

function Row({ label, children }) {
  if (!children) return null;
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 font-medium leading-relaxed">{children}</dd>
    </div>
  );
}

export default function CustomerInfo({ order }) {
  const { locale } = useAppState();
  const {
    orderNumber,
    customerFullName,
    customerEmail,
    paymentMethod,
    paymentMethodName,
    noShippingRequired,
    shippingAddress,
    billingAddress,
    grandTotal
  } = order;

  const realEmail =
    customerEmail && !PLACEHOLDER_EMAIL.test(customerEmail)
      ? customerEmail
      : null;
  const phone = shippingAddress?.telephone || billingAddress?.telephone || '';
  const name =
    shippingAddress?.recipient || customerFullName || billingAddress?.recipient;
  const isCod = paymentMethod === 'cod';
  const paymentLabel = isCod ? _('Cash On Delivery') : _(paymentMethodName || '');

  // Placeholders split out so the email / phone keep their own markup.
  let message = null;
  if (realEmail) {
    const [before, after = ''] = _(
      'We’ve emailed a receipt to ${email}.'
    ).split('${email}');
    message = (
      <>
        {before}
        <Ltr className="font-medium text-foreground">{realEmail}</Ltr>
        {after}
      </>
    );
  } else if (phone) {
    const [before, after = ''] = _(
      'We’ll contact you on ${phone} to arrange delivery.'
    ).split('${phone}');
    message = (
      <>
        {before}
        <Ltr className="font-medium text-foreground">{phone}</Ltr>
        {after}
      </>
    );
  }

  const showBilling =
    billingAddress && (noShippingRequired || !sameAddress(shippingAddress, billingAddress));

  return (
    <div className="checkout-success-customer-info nf-success">
      <div className="text-center">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-primary/10 text-primary">
          <Check className="h-8 w-8" strokeWidth={2.5} aria-hidden="true" />
        </div>
        <h1 className="mt-5 text-2xl font-semibold tracking-tight sm:text-3xl">
          {_('Thank you for your order!')}
        </h1>
        <p className="mt-2 text-muted-foreground">
          {_('Your order has been received and is being prepared.')}
        </p>
        <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-border bg-card px-4 py-1.5 text-sm">
          <span className="text-muted-foreground">{_('Order number')}</span>
          <Ltr className="font-semibold">#{orderNumber}</Ltr>
        </div>
        {message && (
          <p className="mx-auto mt-4 max-w-md text-sm text-muted-foreground">
            {message}
          </p>
        )}
      </div>

      <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2">
        {!noShippingRequired && (
          <InfoCard icon={MapPin} title={_('Delivery details')}>
            <Row label={_('Name')}>{name}</Row>
            <Row label={_('Phone')}>{phone ? <Ltr>{phone}</Ltr> : null}</Row>
            <Row label={_('Address')}>{addressLine(shippingAddress, locale)}</Row>
            {realEmail && (
              <Row label={_('Email')}>
                <Ltr>{realEmail}</Ltr>
              </Row>
            )}
          </InfoCard>
        )}
        <InfoCard icon={Banknote} title={_('Payment Method')}>
          <Row label={_('Payment Method')}>{paymentLabel}</Row>
          {isCod && grandTotal?.text && (
            <p className="rounded-lg bg-muted/60 px-3 py-2 text-sm leading-relaxed">
              {_('Pay ${amount} in cash when your order arrives.', {
                amount: grandTotal.text
              })}
            </p>
          )}
        </InfoCard>
        {showBilling && (
          <InfoCard icon={MapPin} title={_('Billing Address')}>
            <Row label={_('Name')}>{billingAddress.recipient}</Row>
            <Row label={_('Phone')}>
              {billingAddress.telephone ? (
                <Ltr>{billingAddress.telephone}</Ltr>
              ) : null}
            </Row>
            <Row label={_('Address')}>{addressLine(billingAddress, locale)}</Row>
          </InfoCard>
        )}
      </div>
    </div>
  );
}

export const layout = {
  areaId: 'checkoutSuccessPageLeft',
  sortOrder: 10
};

export const query = `
  query Query {
    order (uuid: getContextValue('orderId')) {
      orderNumber
      customerFullName
      customerEmail
      paymentMethod
      paymentMethodName
      noShippingRequired
      grandTotal {
        text
      }
      shippingAddress {
        recipient
        telephone
        formatted
        addressLine1
        addressLine2
        addressLine3
        dependentLocality { name }
        locality { name }
        administrativeArea { name }
        country { code name }
      }
      billingAddress {
        recipient
        telephone
        formatted
        addressLine1
        addressLine2
        addressLine3
        dependentLocality { name }
        locality { name }
        administrativeArea { name }
        country { code name }
      }
    }
  }
`;
