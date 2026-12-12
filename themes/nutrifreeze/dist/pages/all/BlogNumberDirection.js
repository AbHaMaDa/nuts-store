import React, { useEffect } from 'react';
const NUMBER_PATTERN = '\\d+(?:[.,:\\/\\-]\\d+)*';
export default function BlogNumberDirection() {
    useEffect(()=>{
        let isApplying = false;
        let observer = null;
        const formatNumbers = (root)=>{
            const elements = Array.from(root.querySelectorAll('p, li, b, strong, span:not(.blog-number-ltr)'));
            elements.forEach((element)=>{
                if (!(element instanceof HTMLElement)) return;
                if (element.closest('a, time, [dir="ltr"], .blog-number-ltr')) return;
                Array.from(element.childNodes).forEach((node)=>{
                    if (node.nodeType !== Node.TEXT_NODE) return;
                    const text = node.textContent || '';
                    const testRegex = new RegExp(NUMBER_PATTERN);
                    if (!testRegex.test(text)) return;
                    const matchRegex = new RegExp(NUMBER_PATTERN, 'g');
                    const fragment = document.createDocumentFragment();
                    let cursor = 0;
                    for (const match of text.matchAll(matchRegex)){
                        const start = match.index ?? 0;
                        if (start > cursor) {
                            fragment.append(document.createTextNode(text.slice(cursor, start)));
                        }
                        const span = document.createElement('span');
                        span.dir = 'ltr';
                        span.className = 'blog-number-ltr';
                        span.textContent = match[0];
                        fragment.append(span);
                        cursor = start + match[0].length;
                    }
                    if (cursor < text.length) {
                        fragment.append(document.createTextNode(text.slice(cursor)));
                    }
                    node.replaceWith(fragment);
                });
            });
        };
        const apply = ()=>{
            if (isApplying) return;
            const article = document.querySelector('.blog-post-single article');
            if (!article) return;
            isApplying = true;
            observer?.disconnect();
            try {
                formatNumbers(article);
            } finally{
                isApplying = false;
                observer?.observe(article, {
                    childList: true,
                    subtree: true
                });
            }
        };
        apply();
        const target = document.querySelector('.blog-post-single article') || document.body;
        observer = new MutationObserver(apply);
        observer.observe(target, {
            childList: true,
            subtree: true
        });
        return ()=>observer?.disconnect();
    }, []);
    return null;
}
export const layout = {
    areaId: 'body',
    sortOrder: 3
};

