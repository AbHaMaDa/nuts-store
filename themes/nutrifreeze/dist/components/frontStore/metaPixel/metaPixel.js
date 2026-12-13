import { roundAmount } from '@components/frontStore/commerceEventData.js';
/**
 * Meta (Facebook) Pixel for the storefront.
 *
 * The pixel id is a constant on purpose: the theme is single-store. To move
 * it to the admin later, expose it through the `setting` GraphQL type like
 * `gaMeasurementId` and pass it down instead.
 */ export const META_PIXEL_ID = '1719598982069553';
const PIXEL_ID_PATTERN = /^\d+$/;
export const isMetaPixelId = (value)=>typeof value === 'string' && PIXEL_ID_PATTERN.test(value);
/**
 * The base code Meta asks every site to run: it defines `fbq`, loads
 * fbevents.js and sends the PageView. Rendered inline in the page head by
 * `pages/all/MetaPixelHead.jsx`, so it runs before the page bundle — the
 * commerce events it misses are replayed to the body listener anyway
 * (the bus keeps the last 50).
 */ export function metaPixelHeadScript(pixelId = META_PIXEL_ID) {
    if (!isMetaPixelId(pixelId)) {
        return '';
    }
    return "!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?" + 'n.callMethod.apply(n,arguments):n.queue.push(arguments)};' + 'if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version=\'2.0\';' + 'n.queue=[];t=b.createElement(e);t.async=!0;' + "t.src=v;s=b.getElementsByTagName(e)[0];" + 's.parentNode.insertBefore(t,s)}' + "(window, document,'script','https://connect.facebook.net/en_US/fbevents.js');" + `fbq('init', '${pixelId}');` + "fbq('track', 'PageView');";
}
/** A commerce item as a Meta `contents` entry */ function toMetaContent(item, currency) {
    return {
        id: item.sku,
        quantity: item.qty,
        item_price: roundAmount(item.price - (item.discount || 0), currency)
    };
}
/** The params every catalog event shares: ids, contents, value, currency */ function catalogParams(data) {
    const params = {
        content_type: 'product',
        content_ids: data.items.map((item)=>item.sku),
        contents: data.items.map((item)=>toMetaContent(item, data.currency)),
        value: data.value,
        currency: data.currency
    };
    const first = data.items[0];
    if (first) {
        params.content_name = first.name;
        if (first.categories?.length) {
            params.content_category = first.categories[0];
        }
    }
    return params;
}
/**
 * The Meta standard event for a commerce event, or null when Meta has no
 * standard name for it (cart_viewed, the coupon and contact/shipping steps).
 * `event.id` is sent as `eventID` by the caller so a Conversions API copy
 * of the same event is counted once.
 */ export function toMetaEvent(event) {
    switch(event.name){
        case 'product_viewed':
            return {
                name: 'ViewContent',
                params: catalogParams(event.data)
            };
        case 'product_added_to_cart':
            return {
                name: 'AddToCart',
                params: catalogParams(event.data)
            };
        case 'checkout_started':
            return {
                name: 'InitiateCheckout',
                params: catalogParams(event.data)
            };
        case 'checkout_completed':
            {
                const data = event.data;
                return {
                    name: 'Purchase',
                    params: {
                        content_type: 'product',
                        content_ids: data.items.map((item)=>item.sku),
                        contents: data.items.map((item)=>toMetaContent(item, data.currency)),
                        num_items: data.items.reduce((sum, item)=>sum + item.qty, 0),
                        value: data.total,
                        currency: data.currency
                    }
                };
            }
        default:
            return null;
    }
}
