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
 */ const PLACEHOLDER_EMAIL = /@guest\.invalid$/i;
const isArabic = (locale)=>(locale || '').toLowerCase().startsWith('ar');
function countryName(code, fallback, locale) {
    if (!code) return fallback || '';
    try {
        return new Intl.DisplayNames([
            locale || 'en'
        ], {
            type: 'region'
        }).of(code) || fallback || code;
    } catch  {
        return fallback || code;
    }
}
/** Street → city → governorate → country, on one line. */ function addressLine(address, locale) {
    if (!address) return '';
    const parts = [
        address.addressLine1,
        address.addressLine2,
        address.addressLine3,
        address.dependentLocality?.name,
        address.locality?.name,
        address.administrativeArea?.name,
        countryName(address.country?.code, address.country?.name, locale)
    ].map((part)=>typeof part === 'string' ? part.trim() : '').filter(Boolean);
    if (parts.length > 1) {
        return parts.join(isArabic(locale) ? '، ' : ', ');
    }
    // Unexpected shape: fall back to the server's display lines.
    return (address.formatted || []).join(isArabic(locale) ? '، ' : ', ');
}
const sameAddress = (a, b)=>JSON.stringify(a?.formatted || []) === JSON.stringify(b?.formatted || []) && (a?.telephone || '') === (b?.telephone || '');
function Ltr({ children, className = '' }) {
    return /*#__PURE__*/ React.createElement("bdi", {
        dir: "ltr",
        className: className
    }, children);
}
function InfoCard({ icon: Icon, title, children }) {
    return /*#__PURE__*/ React.createElement("section", {
        className: "nf-success__card rounded-2xl border border-border bg-card p-5 text-start"
    }, /*#__PURE__*/ React.createElement("h2", {
        className: "mb-4 flex items-center gap-2 text-base font-semibold"
    }, /*#__PURE__*/ React.createElement("span", {
        className: "flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary"
    }, /*#__PURE__*/ React.createElement(Icon, {
        className: "h-4 w-4",
        "aria-hidden": "true"
    })), title), /*#__PURE__*/ React.createElement("dl", {
        className: "space-y-3 text-sm"
    }, children));
}
function Row({ label, children }) {
    if (!children) return null;
    return /*#__PURE__*/ React.createElement("div", null, /*#__PURE__*/ React.createElement("dt", {
        className: "text-xs text-muted-foreground"
    }, label), /*#__PURE__*/ React.createElement("dd", {
        className: "mt-0.5 font-medium leading-relaxed"
    }, children));
}
export default function CustomerInfo({ order }) {
    const { locale } = useAppState();
    const { orderNumber, customerFullName, customerEmail, paymentMethod, paymentMethodName, noShippingRequired, shippingAddress, billingAddress, grandTotal } = order;
    const realEmail = customerEmail && !PLACEHOLDER_EMAIL.test(customerEmail) ? customerEmail : null;
    const phone = shippingAddress?.telephone || billingAddress?.telephone || '';
    const name = shippingAddress?.recipient || customerFullName || billingAddress?.recipient;
    const isCod = paymentMethod === 'cod';
    const paymentLabel = isCod ? _('Cash On Delivery') : _(paymentMethodName || '');
    // Placeholders split out so the email / phone keep their own markup.
    let message = null;
    if (realEmail) {
        const [before, after = ''] = _('We’ve emailed a receipt to ${email}.').split('${email}');
        message = /*#__PURE__*/ React.createElement(React.Fragment, null, before, /*#__PURE__*/ React.createElement(Ltr, {
            className: "font-medium text-foreground"
        }, realEmail), after);
    } else if (phone) {
        const [before, after = ''] = _('We’ll contact you on ${phone} to arrange delivery.').split('${phone}');
        message = /*#__PURE__*/ React.createElement(React.Fragment, null, before, /*#__PURE__*/ React.createElement(Ltr, {
            className: "font-medium text-foreground"
        }, phone), after);
    }
    const showBilling = billingAddress && (noShippingRequired || !sameAddress(shippingAddress, billingAddress));
    return /*#__PURE__*/ React.createElement("div", {
        className: "checkout-success-customer-info nf-success"
    }, /*#__PURE__*/ React.createElement("div", {
        className: "text-center"
    }, /*#__PURE__*/ React.createElement("div", {
        className: "mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-primary/10 text-primary"
    }, /*#__PURE__*/ React.createElement(Check, {
        className: "h-8 w-8",
        strokeWidth: 2.5,
        "aria-hidden": "true"
    })), /*#__PURE__*/ React.createElement("h1", {
        className: "mt-5 text-2xl font-semibold tracking-tight sm:text-3xl"
    }, _('Thank you for your order!')), /*#__PURE__*/ React.createElement("p", {
        className: "mt-2 text-muted-foreground"
    }, _('Your order has been received and is being prepared.')), /*#__PURE__*/ React.createElement("div", {
        className: "mt-4 inline-flex items-center gap-2 rounded-full border border-border bg-card px-4 py-1.5 text-sm"
    }, /*#__PURE__*/ React.createElement("span", {
        className: "text-muted-foreground"
    }, _('Order number')), /*#__PURE__*/ React.createElement(Ltr, {
        className: "font-semibold"
    }, "#", orderNumber)), message && /*#__PURE__*/ React.createElement("p", {
        className: "mx-auto mt-4 max-w-md text-sm text-muted-foreground"
    }, message)), /*#__PURE__*/ React.createElement("div", {
        className: "mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2"
    }, !noShippingRequired && /*#__PURE__*/ React.createElement(InfoCard, {
        icon: MapPin,
        title: _('Delivery details')
    }, /*#__PURE__*/ React.createElement(Row, {
        label: _('Name')
    }, name), /*#__PURE__*/ React.createElement(Row, {
        label: _('Phone')
    }, phone ? /*#__PURE__*/ React.createElement(Ltr, null, phone) : null), /*#__PURE__*/ React.createElement(Row, {
        label: _('Address')
    }, addressLine(shippingAddress, locale)), realEmail && /*#__PURE__*/ React.createElement(Row, {
        label: _('Email')
    }, /*#__PURE__*/ React.createElement(Ltr, null, realEmail))), /*#__PURE__*/ React.createElement(InfoCard, {
        icon: Banknote,
        title: _('Payment Method')
    }, /*#__PURE__*/ React.createElement(Row, {
        label: _('Payment Method')
    }, paymentLabel), isCod && grandTotal?.text && /*#__PURE__*/ React.createElement("p", {
        className: "rounded-lg bg-muted/60 px-3 py-2 text-sm leading-relaxed"
    }, _('Pay ${amount} in cash when your order arrives.', {
        amount: grandTotal.text
    }))), showBilling && /*#__PURE__*/ React.createElement(InfoCard, {
        icon: MapPin,
        title: _('Billing Address')
    }, /*#__PURE__*/ React.createElement(Row, {
        label: _('Name')
    }, billingAddress.recipient), /*#__PURE__*/ React.createElement(Row, {
        label: _('Phone')
    }, billingAddress.telephone ? /*#__PURE__*/ React.createElement(Ltr, null, billingAddress.telephone) : null), /*#__PURE__*/ React.createElement(Row, {
        label: _('Address')
    }, addressLine(billingAddress, locale)))));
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
