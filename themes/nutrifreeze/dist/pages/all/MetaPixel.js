import { toMetaEvent } from '@components/frontStore/metaPixel/metaPixel.js';
import { onCommerceEvent } from '@evershop/evershop/components/common/commerceEvents';
import React from 'react';
/**
 * Sends the storefront's commerce events to the Meta Pixel as its standard
 * events (`metaPixel.js`). The base code and PageView come from
 * `MetaPixelHead.jsx` in the page head.
 *
 * One listener per page, never removed — same reasoning as
 * `GoogleAnalytics.tsx`: subscribing with replay sends the page's earlier
 * events too, and a second listener would send them twice.
 */ export default function MetaPixel() {
    React.useEffect(()=>{
        const w = window;
        if (typeof w.fbq !== 'function' || w.__evershopMetaPixelEvents) {
            return;
        }
        w.__evershopMetaPixelEvents = true;
        onCommerceEvent('*', (event)=>{
            const metaEvent = toMetaEvent(event);
            if (metaEvent) {
                w.fbq('track', metaEvent.name, metaEvent.params, {
                    eventID: event.id
                });
            }
        });
    }, []);
    return null;
}
export const layout = {
    areaId: 'body',
    sortOrder: 2
};
