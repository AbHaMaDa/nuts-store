import Area from '@components/common/Area.js';
import { EmailField } from '@components/common/form/EmailField.js';
import { PasswordField } from '@components/common/form/PasswordField.js';
import { isValidEmail } from '@components/common/form/utils/isValidEmail.js';
import { Button } from '@components/common/ui/Button.js';
import { Card, CardContent, CardHeader, CardTitle } from '@components/common/ui/Card.js';
import { Item, ItemActions, ItemContent, ItemDescription, ItemTitle } from '@components/common/ui/Item.js';
import { toast } from '@components/common/ui/Sonner.js';
import { useCartDispatch, useCartState } from '@components/frontStore/cart/CartContext.js';
import { useCheckout, useCheckoutDispatch } from '@components/frontStore/checkout/CheckoutContext.js';
import { useCustomer, useCustomerDispatch } from '@components/frontStore/customer/CustomerContext.jsx';
import { _ } from '@evershop/evershop/lib/locale/translate/_';
import React, { useEffect, useRef, useState } from 'react';
/**
 * Theme override of core's ContactInformation (same path, so it shadows core).
 *
 * Difference from core: a guest is not asked for an email. EverShop still
 * needs one on every order, so the guest's `contact.email` is a placeholder
 * address on the reserved `.invalid` TLD (it can never receive mail, so no
 * email is ever delivered to a stranger). The email field only appears when
 * the shopper chooses "Log in", because logging in needs a real email.
 *
 * Everything else (LoggedIn, login flow, cart sync) is core's code.
 */ const PLACEHOLDER_DOMAIN = 'guest.invalid';
const makePlaceholderEmail = ()=>{
    const random = typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID().replace(/-/g, '') : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
    return `guest-${random}@${PLACEHOLDER_DOMAIN}`;
};
const LoggedIn = ({ uuid, fullName, email })=>{
    const [isLoggingOut, setIsLoggingOut] = useState(false);
    const { logout } = useCustomerDispatch();
    const { updateCheckoutData } = useCheckoutDispatch();
    useEffect(()=>{
        updateCheckoutData({
            customer: {
                id: uuid,
                email: email,
                fullName: fullName
            }
        });
    }, [
        fullName,
        email
    ]);
    const handleLogout = async ()=>{
        if (isLoggingOut) return;
        try {
            setIsLoggingOut(true);
            await logout();
            toast.success(_('Successfully logged out'));
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : _('Logout failed');
            toast.error(errorMessage);
        } finally{
            setIsLoggingOut(false);
        }
    };
    return /*#__PURE__*/ React.createElement(Item, {
        variant: 'outline'
    }, /*#__PURE__*/ React.createElement(ItemContent, null, /*#__PURE__*/ React.createElement(ItemTitle, null, /*#__PURE__*/ React.createElement("div", {
        className: "flex items-center space-x-2"
    }, /*#__PURE__*/ React.createElement("svg", {
        className: "w-4 h-4 text-primary",
        fill: "currentColor",
        viewBox: "0 0 20 20"
    }, /*#__PURE__*/ React.createElement("path", {
        fillRule: "evenodd",
        d: "M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z",
        clipRule: "evenodd"
    })), /*#__PURE__*/ React.createElement("span", {
        className: "text-sm font-medium text-primary"
    }, _('Logged in as'), " ", fullName))), /*#__PURE__*/ React.createElement(ItemDescription, null, email)), /*#__PURE__*/ React.createElement(ItemActions, null, /*#__PURE__*/ React.createElement(Button, {
        onClick: handleLogout,
        disabled: isLoggingOut
    }, isLoggingOut ? _('Logging out...') : _('Logout'))));
};
const Guest = ({ email })=>{
    const [showLogin, setShowLogin] = useState(false);
    const [isLogging, setIsLogging] = useState(false);
    const { login } = useCustomerDispatch();
    const { form } = useCheckout();
    const { updateCheckoutData } = useCheckoutDispatch();
    // Reuse a real email already on the cart; otherwise a stable placeholder.
    const [placeholder] = useState(()=>email || makePlaceholderEmail());
    // While the field is hidden the form still has to carry an email, because
    // checkout reads it from `contact.email` (see `contactEmail` below).
    useEffect(()=>{
        if (!showLogin) {
            form.register('contact.email');
            form.setValue('contact.email', placeholder);
        }
    }, [
        showLogin,
        placeholder
    ]);
    const contactEmail = form.watch('contact.email', placeholder);
    useEffect(()=>{
        updateCheckoutData({
            customer: {
                email: contactEmail
            }
        });
    }, [
        contactEmail
    ]);
    // Same cart sync as core, for the visible (login) email field only. The
    // placeholder is never saved early; it is sent with the order.
    const { addContactInfo } = useCartDispatch();
    const emailFieldRef = useRef(null);
    const savedEmail = useRef(email);
    useEffect(()=>{
        const wrapper = emailFieldRef.current;
        if (!wrapper) {
            return undefined;
        }
        const save = (event)=>{
            const { value } = event.target;
            if (!isValidEmail(value) || value === savedEmail.current) {
                return;
            }
            const previous = savedEmail.current;
            savedEmail.current = value;
            addContactInfo({
                email: value
            }).catch(()=>{
                if (savedEmail.current === value) {
                    savedEmail.current = previous;
                }
            });
        };
        wrapper.addEventListener('change', save);
        return ()=>wrapper.removeEventListener('change', save);
    }, [
        addContactInfo,
        showLogin
    ]);
    const handleLoginClick = (e)=>{
        e.preventDefault();
        // Start the visible field empty; the placeholder is not a real address.
        form.setValue('contact.email', '');
        setShowLogin(true);
    };
    const handleLogin = async ()=>{
        if (isLogging) return;
        try {
            setIsLogging(true);
            const isValid = await form.trigger([
                'contact.email',
                'contact.password'
            ]);
            if (!isValid) {
                return;
            }
            const formData = form.getValues();
            const loginEmail = formData?.contact?.email;
            const password = formData?.contact?.password;
            await login({
                email: loginEmail,
                password: password
            }, window.location.href);
            toast.success(_('Successfully logged in'));
            setShowLogin(false);
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : _('Login failed');
            toast.error(errorMessage);
        } finally{
            setIsLogging(false);
        }
    };
    const handleCancelLogin = ()=>{
        setShowLogin(false);
        form.setValue('contact.password', '');
        form.clearErrors('contact.email');
    // The effect above puts the placeholder back.
    };
    return /*#__PURE__*/ React.createElement("div", null, showLogin && /*#__PURE__*/ React.createElement(React.Fragment, null, /*#__PURE__*/ React.createElement("div", {
        ref: emailFieldRef
    }, /*#__PURE__*/ React.createElement(EmailField, {
        defaultValue: "",
        name: "contact.email",
        label: _('Email'),
        required: true,
        validation: {
            required: _('Email is required')
        },
        placeholder: _('Enter your email')
    })), /*#__PURE__*/ React.createElement("div", {
        className: "mt-4"
    }, /*#__PURE__*/ React.createElement(PasswordField, {
        name: "contact.password",
        label: _('Password'),
        required: true,
        validation: {
            required: _('Password is required')
        },
        placeholder: _('Enter your password')
    }), /*#__PURE__*/ React.createElement("div", {
        className: "mt-4 flex gap-2"
    }, /*#__PURE__*/ React.createElement(Button, {
        onClick: handleLogin,
        disabled: isLogging,
        className: "disabled:opacity-50 disabled:cursor-not-allowed"
    }, isLogging ? _('Logging in...') : _('Log in')), /*#__PURE__*/ React.createElement(Button, {
        variant: 'outline',
        onClick: handleCancelLogin
    }, _('Cancel'))))), !showLogin && /*#__PURE__*/ React.createElement("p", null, _('Already have an account?'), ' ', /*#__PURE__*/ React.createElement("button", {
        type: "button",
        onClick: handleLoginClick,
        className: "underline text-primary hover:cursor-pointer"
    }, _('Log in'))));
};
export function ContactInformation() {
    const { customer } = useCustomer();
    const { data: cart } = useCartState();
    const cartEmail = cart.customerEmail || '';
    return /*#__PURE__*/ React.createElement(React.Fragment, null, /*#__PURE__*/ React.createElement(Area, {
        id: "checkoutContactInformationBefore"
    }), /*#__PURE__*/ React.createElement("div", {
        className: "checkout-contact checkout-step"
    }, /*#__PURE__*/ React.createElement(Card, {
        className: "rounded-lg border border-border shadow-none ring-0"
    }, /*#__PURE__*/ React.createElement(CardHeader, null, /*#__PURE__*/ React.createElement(CardTitle, null, /*#__PURE__*/ React.createElement("div", {
        className: "flex items-center gap-3"
    }, /*#__PURE__*/ React.createElement("span", {
        className: "flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-semibold text-primary-foreground"
    }, "1"), /*#__PURE__*/ React.createElement("span", {
        className: "text-base font-semibold"
    }, _('Contact Information'))))), /*#__PURE__*/ React.createElement(CardContent, null, customer ? /*#__PURE__*/ React.createElement(LoggedIn, {
        fullName: customer.fullName,
        email: customer.email,
        uuid: customer.uuid
    }) : /*#__PURE__*/ React.createElement(Guest, {
        email: cartEmail
    })))), /*#__PURE__*/ React.createElement(Area, {
        id: "checkoutContactInformationAfter"
    }));
}
