import { PoweredByEverShop } from '@components/common/PoweredByEverShop.js';
import React from 'react';
function creditField(shopSetting, key) {
    const field = shopSetting?.metafields?.find((m)=>m.key === key);
    const value = field?.value;
    return typeof value === 'string' && value.trim() !== '' ? value.trim() : null;
}
/**
 * Footer bottom line, fully driven by shop metafields editable in
 * admin → Settings → Store setting:
 *  - custom.copyright metafield via themeConfig.copyRight (core behavior)
 *  - nutrifreeze.footer_credit_{text,name,url} for the developer credit
 * The credit is hidden entirely when its metafields are unset.
 */ export default function FooterCredit({ themeConfig, shopSetting }) {
    const copyRight = themeConfig?.copyRight ?? '';
    const showPoweredBy = themeConfig?.showPoweredBy === true;
    const creditText = creditField(shopSetting, 'footer_credit_text');
    const creditName = creditField(shopSetting, 'footer_credit_name');
    const creditUrl = creditField(shopSetting, 'footer_credit_url');
    return /*#__PURE__*/ React.createElement("div", {
        className: "page-width"
    }, /*#__PURE__*/ React.createElement("div", {
        className: "copyright text-center text-sm text-muted-foreground"
    }, /*#__PURE__*/ React.createElement("span", null, copyRight), creditName && /*#__PURE__*/ React.createElement(React.Fragment, null, /*#__PURE__*/ React.createElement("span", {
        "aria-hidden": "true"
    }, ' · '), /*#__PURE__*/ React.createElement("span", null, creditText ? `${creditText} ` : '', creditUrl ? /*#__PURE__*/ React.createElement("a", {
        href: creditUrl,
        target: "_blank",
        rel: "noopener noreferrer",
        className: "text-inherit hover:text-inherit underline-offset-4 hover:underline"
    }, creditName) : creditName)), showPoweredBy && /*#__PURE__*/ React.createElement(React.Fragment, null, /*#__PURE__*/ React.createElement("span", {
        "aria-hidden": "true"
    }, ' · '), /*#__PURE__*/ React.createElement(PoweredByEverShop, {
        utmSource: "footer_store",
        className: "underline-offset-4 hover:text-foreground hover:underline"
    }))));
}
export const layout = {
    areaId: 'footerBottom',
    sortOrder: 10
};
export const query = `
  query Query {
    themeConfig {
      copyRight
      showPoweredBy
    }
    shopSetting: setting {
      metafields(namespace: "nutrifreeze") {
        key
        value
      }
    }
  }
`;
