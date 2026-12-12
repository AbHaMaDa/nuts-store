import React, { useEffect } from 'react';
const NUMBER_TEXT = /\d+(?:[.,:\/\-]\d+)*/g;
export default function BlogNumberDirection() {
    useEffect(()=>{
        const formatNumbers = (root)=>{
            const elements = Array.from(root.querySelectorAll('p, li, b, strong, span'));
            elements.forEach((element)=>{
                if (!(element instanceof HTMLElement)) return;
                if (element.closest('a, time, [dir="ltr"]')) return;
                Array.from(element.childNodes).forEach((node)=>{
                    if (node.nodeType !== Node.TEXT_NODE) return;
                    const text = node.textContent || '';
                    if (!NUMBER_TEXT.test(text)) return;
                    const fragment = document.createDocumentFragment();
                    let cursor = 0;
                    for (const match of text.matchAll(NUMBER_TEXT)){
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
            const article = document.querySelector('.blog-post-single article');
            if (article) formatNumbers(article);
        };
        apply();
        const observer = new MutationObserver(apply);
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
    sortOrder: 3
};
