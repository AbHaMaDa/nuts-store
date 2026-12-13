import { MiniCart } from '@components/frontStore/cart/MiniCart.js';
import React from 'react';
/**
 * Core's MiniCartIcon passes only `cartUrl`, so the mini-cart "Checkout"
 * button falls back to the hardcoded '/checkout' — which drops a shopper on
 * a non-default locale (e.g. /en) back to the default language. This override
 * also fetches the localized checkout URL.
 */ export default function MiniCartIcon({ cartUrl, checkoutUrl }) {
    return /*#__PURE__*/ React.createElement(MiniCart, {
        className: "flex justify-center items-center",
        cartUrl: cartUrl,
        checkoutUrl: checkoutUrl
    });
}
export const layout = {
    areaId: 'headerMiddleRight',
    sortOrder: 20
};
export const query = `
  query Query {
    cartUrl: url(routeId: "cart")
    checkoutUrl: url(routeId: "checkout")
  }
`;
