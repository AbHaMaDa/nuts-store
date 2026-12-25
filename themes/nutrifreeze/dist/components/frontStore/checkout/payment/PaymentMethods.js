import { Item, ItemContent, ItemDescription, ItemTitle } from '@components/common/ui/Item.js';
import { RadioGroup, RadioGroupItem } from '@components/common/ui/RadioGroup.js';
import { Skeleton } from '@components/common/ui/Skeleton.js';
import { useCheckout } from '@components/frontStore/checkout/CheckoutContext.js';
import { _ } from '@evershop/evershop/lib/locale/translate/_';
import React, { useEffect } from 'react';
/**
 * Theme override of core's PaymentMethods (same path, so it shadows core).
 *
 * Difference from core: when exactly one payment method is available and the
 * shopper has not picked one, it is selected automatically. Everything else
 * is core's code.
 */ // Skeleton component for loading state
function PaymentMethodSkeleton() {
    return /*#__PURE__*/ React.createElement("div", {
        className: "payment-method-skeleton"
    }, [
        1,
        2,
        3,
        4
    ].map((index)=>/*#__PURE__*/ React.createElement("div", {
            key: index,
            className: "border border-border rounded-lg p-4 mb-3 animate-pulse"
        }, /*#__PURE__*/ React.createElement("div", {
            className: "flex items-center justify-between"
        }, /*#__PURE__*/ React.createElement("div", {
            className: "flex items-center space-x-3"
        }, /*#__PURE__*/ React.createElement(Skeleton, {
            className: "w-4 h-4"
        }), /*#__PURE__*/ React.createElement("div", {
            className: "space-y-2"
        }, /*#__PURE__*/ React.createElement(Skeleton, {
            className: "h-4 w-20"
        }), /*#__PURE__*/ React.createElement(Skeleton, {
            className: "h-3 w-40"
        }))), /*#__PURE__*/ React.createElement("div", {
            className: "text-right space-y-1"
        }, /*#__PURE__*/ React.createElement(Skeleton, {
            className: "h-3 w-12"
        }), /*#__PURE__*/ React.createElement(Skeleton, {
            className: "h-4 w-16"
        }))))));
}
export function PaymentMethods({ methods, isLoading }) {
    const { form, registeredPaymentComponents } = useCheckout();
    const { formState, watch, setValue } = form;
    const selectedPaymentMethod = watch('paymentMethod');
    // Only one way to pay: select it, so the shopper does not have to click it.
    const onlyMethodCode = methods?.length === 1 ? methods[0].code : undefined;
    useEffect(()=>{
        if (!isLoading && onlyMethodCode && selectedPaymentMethod !== onlyMethodCode) {
            setValue('paymentMethod', onlyMethodCode);
        }
    }, [
        isLoading,
        onlyMethodCode,
        selectedPaymentMethod
    ]);
    const getPaymentComponent = (methodCode)=>{
        return registeredPaymentComponents[methodCode] || null;
    };
    const renderComponent = (component, props)=>{
        return component ? /*#__PURE__*/ React.createElement(component, props) : null;
    };
    return /*#__PURE__*/ React.createElement("div", {
        className: "checkout-payment-methods"
    }, /*#__PURE__*/ React.createElement(Item, {
        className: "px-0 py-0"
    }, /*#__PURE__*/ React.createElement(ItemContent, {
        className: "gap-2"
    }, /*#__PURE__*/ React.createElement(ItemTitle, null, _('Pick a payment method')), /*#__PURE__*/ React.createElement(ItemDescription, null, isLoading ? /*#__PURE__*/ React.createElement(PaymentMethodSkeleton, null) : /*#__PURE__*/ React.createElement(React.Fragment, null, /*#__PURE__*/ React.createElement("div", {
        className: "payment-methods-list"
    }, methods?.length === 0 ? /*#__PURE__*/ React.createElement("div", {
        className: "text-muted-foreground text-center py-8"
    }, /*#__PURE__*/ React.createElement("div", {
        className: "mb-2"
    }, _('No payment methods available'))) : /*#__PURE__*/ React.createElement(RadioGroup, {
        value: selectedPaymentMethod ?? '',
        onValueChange: (value)=>{
            setValue('paymentMethod', value);
        }
    }, methods.map((method)=>{
        const isSelected = selectedPaymentMethod === method.code;
        const component = getPaymentComponent(method.code);
        return(// Whole-box click selects (Base UI radios only
        // react to pointer events on their [role="radio"]
        // element, so the box needs its own handler). The
        // guard skips the radio itself (double-fire) and
        // any control inside the embedded payment form.
        /*#__PURE__*/ React.createElement(Item, {
            key: method.code,
            variant: 'outline',
            onClick: (e)=>{
                if (e.target.closest('input, button, a, select, textarea, iframe, [role="radio"]')) {
                    return;
                }
                if (!isSelected) {
                    setValue('paymentMethod', method.code);
                }
            },
            className: `cursor-pointer ${isSelected ? 'border-primary' : ''}`
        }, /*#__PURE__*/ React.createElement(ItemContent, null, /*#__PURE__*/ React.createElement(ItemTitle, {
            className: "w-full"
        }, /*#__PURE__*/ React.createElement("label", {
            className: "flex items-center space-x-3 w-full cursor-pointer"
        }, /*#__PURE__*/ React.createElement(RadioGroupItem, {
            id: `payment-method-${method.code}`,
            value: method.code
        }), /*#__PURE__*/ React.createElement("span", {
            className: "w-full select-none"
        }, component?.nameRenderer ? renderComponent(component.nameRenderer, {
            isSelected
        }) : _(method.name)))), component?.formRenderer && isSelected && /*#__PURE__*/ React.createElement(ItemDescription, {
            className: "text-inherit line-clamp-none"
        }, renderComponent(component.formRenderer, {
            isSelected
        })))));
    }))), formState.errors.paymentMethod && /*#__PURE__*/ React.createElement("div", {
        className: "text-destructive text-sm mt-2"
    }, formState.errors.paymentMethod?.message?.toString() || _('Please select a payment method')))))));
}
