import { Button } from '@components/common/ui/Button.js';
import { toast } from '@components/common/ui/Sonner.js';
import { useCheckout, useCheckoutDispatch } from '@components/frontStore/checkout/CheckoutContext.js';
import { _ } from '@evershop/evershop/lib/locale/translate/_';
import React, { useEffect } from 'react';
/**
 * Theme override of core's CashOnDelivery (same path under `pages/checkout`).
 *
 * Two differences from core, everything else (redirect after the order, the
 * place-order button) is core's code:
 *  - The payment row has no logo. Core ships an English-only PNG ("Cash On
 *    Delivery" on a red button) that ignores the shopper's language. It is
 *    replaced by a small icon and a translated label.
 *  - The label is translated. Core prints the raw `codDisplayName` setting,
 *    which defaults to the English "Cash On Delivery". If the merchant never
 *    renamed it in the admin, the translation is used instead; a custom name
 *    is shown as typed.
 */ const DEFAULT_COD_NAME = 'Cash On Delivery';
function CodIcon() {
    return /*#__PURE__*/ React.createElement("svg", {
        className: "cod-method__icon h-6 w-6 shrink-0 text-primary",
        viewBox: "0 0 24 24",
        fill: "none",
        stroke: "currentColor",
        strokeWidth: "1.8",
        strokeLinecap: "round",
        strokeLinejoin: "round",
        "aria-hidden": "true"
    }, /*#__PURE__*/ React.createElement("rect", {
        x: "2",
        y: "6",
        width: "20",
        height: "12",
        rx: "2"
    }), /*#__PURE__*/ React.createElement("circle", {
        cx: "12",
        cy: "12",
        r: "2.5"
    }), /*#__PURE__*/ React.createElement("path", {
        d: "M6 10v.01M18 14v.01"
    }));
}
export default function CashOnDeliveryMethod({ setting }) {
    const { checkoutSuccessUrl, orderPlaced, orderId, checkoutData } = useCheckout();
    const { registerPaymentComponent } = useCheckoutDispatch();
    useEffect(()=>{
        if (orderPlaced && checkoutData.paymentMethod === 'cod') {
            // Redirect to the checkout success page
            window.location.href = `${checkoutSuccessUrl}/${orderId}`;
        }
    }, [
        orderPlaced,
        checkoutSuccessUrl,
        orderId
    ]);
    const configuredName = (setting?.codDisplayName || '').trim();
    const label = configuredName && configuredName !== DEFAULT_COD_NAME ? configuredName : _(DEFAULT_COD_NAME);
    useEffect(()=>{
        registerPaymentComponent('cod', {
            nameRenderer: ()=>/*#__PURE__*/ React.createElement("div", {
                    className: "cod-method flex items-center gap-3 w-full"
                }, /*#__PURE__*/ React.createElement(CodIcon, null), /*#__PURE__*/ React.createElement("span", {
                    className: "cod-method__label font-medium"
                }, label)),
            formRenderer: ()=>/*#__PURE__*/ React.createElement("div", {
                    className: "flex justify-center text-muted-foreground"
                }, /*#__PURE__*/ React.createElement("div", {
                    className: "w-2/3 text-center py-3"
                }, _('Conveniently pay with cash at your doorstep when your order is delivered.'))),
            checkoutButtonRenderer: ()=>{
                const { checkout } = useCheckoutDispatch();
                const { loadingStates, orderPlaced } = useCheckout();
                const handleClick = async (e)=>{
                    e.preventDefault();
                    try {
                        await checkout();
                    } catch (error) {
                        toast.error(error.message || _('Failed to place order. Please try again.'));
                    }
                };
                const isDisabled = loadingStates.placingOrder || orderPlaced;
                return /*#__PURE__*/ React.createElement(Button, {
                    variant: 'default',
                    size: 'xl',
                    type: "button",
                    onClick: handleClick,
                    disabled: isDisabled,
                    className: "w-full transition-colors duration-200 disabled:opacity-50 disabled:cursor-not-allowed disabled:bg-primary"
                }, /*#__PURE__*/ React.createElement("span", {
                    className: "flex items-center justify-center space-x-2"
                }, loadingStates.placingOrder ? /*#__PURE__*/ React.createElement(React.Fragment, null, /*#__PURE__*/ React.createElement("svg", {
                    className: "animate-spin -ml-1 mr-3 h-5 w-5 text-white",
                    xmlns: "http://www.w3.org/2000/svg",
                    fill: "none",
                    viewBox: "0 0 24 24"
                }, /*#__PURE__*/ React.createElement("circle", {
                    className: "opacity-25",
                    cx: "12",
                    cy: "12",
                    r: "10",
                    stroke: "currentColor",
                    strokeWidth: "4"
                }), /*#__PURE__*/ React.createElement("path", {
                    className: "opacity-75",
                    fill: "currentColor",
                    d: "M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                })), /*#__PURE__*/ React.createElement("span", null, _('Placing Order...'))) : orderPlaced ? /*#__PURE__*/ React.createElement(React.Fragment, null, /*#__PURE__*/ React.createElement("svg", {
                    className: "w-5 h-5",
                    fill: "currentColor",
                    viewBox: "0 0 24 24"
                }, /*#__PURE__*/ React.createElement("path", {
                    d: "M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"
                })), /*#__PURE__*/ React.createElement("span", null, _('Order Placed'))) : /*#__PURE__*/ React.createElement(React.Fragment, null, /*#__PURE__*/ React.createElement("span", null, _('Place Order')), /*#__PURE__*/ React.createElement("svg", {
                    className: "w-5 h-5",
                    fill: "currentColor",
                    viewBox: "0 0 24 24"
                }, /*#__PURE__*/ React.createElement("path", {
                    d: "M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"
                })))));
            }
        });
    }, [
        registerPaymentComponent,
        label
    ]);
    return null;
}
export const layout = {
    areaId: 'checkoutFormAfter',
    sortOrder: 10
};
export const query = `
  query Query {
    setting {
      codDisplayName
    }
  }
`;
