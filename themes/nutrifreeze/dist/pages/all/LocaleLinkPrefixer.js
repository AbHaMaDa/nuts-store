import React, { useEffect } from 'react';
/**
 * Core hardcodes some storefront hrefs without the /<locale> prefix
 * (Logo -> "/", AccountNav -> "/account", CartSummary -> "/", BlogPostHeader
 * -> "/blog", ...). On a non-default locale (e.g. /en) those links drop the
 * shopper back to the default language. This pass rewrites same-origin
 * internal anchors once on load (and for nodes added later) so every
 * navigation stays in the current locale.
 *
 * Skipped: already-localized paths (first segment is an enabled locale),
 * /api, asset/media paths, and anything that looks like a file
 * (has an extension — pages never do).
 */ const DENY_PREFIXES = [
    '/api',
    '/images',
    '/media',
    '/assets',
    '/backend',
    '/static',
    '/uploads',
    '/files',
    '/build'
];
const FILE_EXT = /\.[a-z0-9]{1,8}$/i;
function localizedHref(href, locale, available) {
    if (!href || !href.startsWith('/') || href.startsWith('//')) return href;
    const path = href.split(/[?#]/)[0];
    if (DENY_PREFIXES.some((p)=>path === p || path.startsWith(`${p}/`))) {
        return href;
    }
    if (FILE_EXT.test(path)) return href;
    const first = path.split('/')[1];
    if (first && available.includes(first.toLowerCase())) return href;
    // '/' (or '/?q=..') -> '/<locale>' — the canonical home URL has no trailing slash.
    if (path === '/') return `/${locale}${href.slice(1)}`;
    return `/${locale}${href}`;
}
export default function LocaleLinkPrefixer() {
    useEffect(()=>{
        const eContext = window.eContext || {};
        const { locale = '', defaultLocale = '' } = eContext;
        if (!locale || locale === defaultLocale) return;
        const available = (Array.isArray(eContext.availableLocales) && eContext.availableLocales.length ? eContext.availableLocales : [
            locale,
            defaultLocale
        ].filter(Boolean)).map((l)=>String(l).toLowerCase());
        const patchAnchor = (a)=>{
            const href = a.getAttribute('href');
            const next = localizedHref(href, locale, available);
            if (next !== href) a.setAttribute('href', next);
        };
        const patchRoot = (node)=>{
            if (!node || node.nodeType !== 1) return;
            if (node.tagName === 'A') patchAnchor(node);
            node.querySelectorAll?.('a[href^="/"]').forEach(patchAnchor);
        };
        patchRoot(document.body);
        const observer = new MutationObserver((mutations)=>{
            mutations.forEach((m)=>m.addedNodes.forEach(patchRoot));
        });
        observer.observe(document.body, {
            childList: true,
            subtree: true
        });
        return ()=>observer.disconnect();
    }, []);
    return null;
}
export const layout = {
    areaId: 'body',
    sortOrder: 2
};
