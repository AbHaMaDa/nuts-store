import { metaPixelHeadScript } from '@components/frontStore/metaPixel/metaPixel.js';
import React from 'react';
/**
 * Loads the Meta Pixel base code and sends the PageView. The commerce events
 * (ViewContent, AddToCart, InitiateCheckout, Purchase) are sent by
 * `MetaPixel.jsx` in the `body` area, which is hydrated in production —
 * `head` area components are rendered on the server but not hydrated there.
 *
 * Same dev-mode caveat as `GoogleAnalyticsHead`: the browser draws the head
 * after load and a script React adds does not run, so the effect adds one.
 */ export default function MetaPixelHead({ setting }) {
    const script = metaPixelHeadScript(setting?.metaPixelId);
    React.useEffect(()=>{
        const w = window;
        if (!script || w.__evershopMetaPixelLoaded) {
            return;
        }
        w.__evershopMetaPixelLoaded = true;
        const element = document.createElement('script');
        element.text = script;
        document.head.appendChild(element);
    }, [
        script
    ]);
    if (!script) {
        return null;
    }
    return /*#__PURE__*/ React.createElement("script", {
        dangerouslySetInnerHTML: {
            __html: script
        }
    });
}
export const query = `
  query MetaPixelHead {
    setting {
      metaPixelId
    }
  }
`;
export const layout = {
    areaId: 'head',
    sortOrder: 55
};
