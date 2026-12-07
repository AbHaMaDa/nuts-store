import React, { useEffect, useMemo, useState } from 'react';
import { Controller } from 'react-hook-form';
import { Field, Section, drawerInputClass, drawerTextareaClass, useScopedFieldName, useScopedFormContext, useWidgetSettingsScope } from '@evershop/evershop/components/common/page-builder/index.js';
// Widget-builder text translations live inside widget_instance.settings under
// a reserved `_i18n` object that MIRRORS the settings tree: a leaf at
// `menus.0.name` is translated via `settings._i18n.menus.0.name.ar` — the
// same shape products/categories use (`name_i18n.ar`), so every Arabic input
// below is a real registered react-hook-form field and rides the editor's
// per-uid auto-save (`useWatch` on `block`) like any other setting.
//
// The storefront resolver (extensions/sample/src/lib/widgetI18n.js) accepts
// both this nested shape and the legacy flat dot-path map
// (`{"menus.0.name": {"ar": "..."}}`) that older saves produced; a one-time
// effect in this component expands legacy flat keys into the nested shape.
//
// This panel is generic: it mounts inside every widget's settings form (the
// `widget_setting_form` area, both in the page-builder drawer and the
// standalone widgetEdit page) and enumerates the widget's translatable text
// leaves itself — no per-widget-type code needed.
const I18N_KEY = '_i18n';
// Keys that never carry merchant-facing prose: links, media, technical ids,
// colors, layout/behavior flags. Checked against the leaf's last path segment.
const DENY_EXACT = new Set([
    'url',
    'urls',
    'link',
    'links',
    'uri',
    'href',
    'src',
    'srcset',
    'image',
    'images',
    'img',
    'icon',
    'icons',
    'avatar',
    'logo',
    'picture',
    'photo',
    'media',
    'file',
    'path',
    'route',
    'slug',
    'handle',
    'endpoint',
    'uuid',
    'id',
    'uid',
    'type',
    'kind',
    'key',
    'code',
    'classname',
    'class',
    'rel',
    'target',
    'color',
    'colors',
    'bgcolor',
    'textcolor',
    'background',
    'backgroundcolor',
    'bordercolor',
    'lang',
    'locale',
    'currency',
    'format',
    'direction',
    'dir',
    'width',
    'height',
    'size',
    'min',
    'max',
    'step',
    'radius',
    'opacity',
    'font',
    'fontsize',
    'fontweight',
    'fontfamily',
    'position',
    'align',
    'valign',
    'halign',
    'variant',
    'style',
    'layout',
    'theme',
    'template',
    'effect',
    'transition',
    'animation',
    'speed',
    'delay',
    'duration',
    'autoplay',
    'loop',
    'interval',
    'sortorder',
    'order',
    'index',
    'count',
    'limit',
    'offset',
    'columns',
    'rows',
    'column',
    'row',
    'span',
    'ismain',
    'isprimary',
    'newtab',
    'nofollow',
    'noreferrer',
    'enabled',
    'visible',
    'active',
    'selected',
    'checked',
    'hidden',
    'disabled',
    'readonly',
    'required',
    'multiple',
    'searchable',
    'filterable',
    'opennew',
    'blank',
    'download',
    'lazy',
    'preload',
    'provider',
    'method',
    'protocol',
    'host',
    'domain',
    'sku',
    'price',
    'amount',
    'cost',
    'quantity',
    'qty',
    'stock',
    'weight',
    'tax',
    'shipping',
    'payment',
    'date',
    'time',
    'datetime',
    'year',
    'month',
    'day',
    'start',
    'end',
    'from',
    'to',
    'since',
    'until',
    'device',
    'breakpoint',
    'aspect',
    'ratio'
]);
const DENY_SUBSTR = /(url|uri|urn|image|images|img|icon|avatar|logo|color|class|href|src|sku|price|currency|endpoint|provider|thumbnail|poster)/i;
const LONG_TEXT_KEY = /(desc|description|content|text|body|bio|story|message|subtitle|paragraph|quote|review|answer|details)/i;
function isTranslatable(path, value) {
    const lastKey = (path.split('.').pop() ?? '').toLowerCase();
    if (DENY_EXACT.has(lastKey)) return false;
    if (DENY_SUBSTR.test(lastKey)) return false;
    // Must look like prose: at least one letter, non-blank.
    if (!/\p{L}/u.test(value)) return false;
    return value.trim().length > 0;
}
// Walks the settings tree exactly like widgetI18n.js's walkLeaves so the
// paths we write into `_i18n` match what the storefront resolver looks up.
function collectLeaves(value, prefix = '', out = []) {
    if (value === null || typeof value !== 'object') return out;
    if (Array.isArray(value)) {
        value.forEach((item, index)=>collectLeaves(item, prefix ? `${prefix}.${index}` : String(index), out));
        return out;
    }
    for (const [key, child] of Object.entries(value)){
        if (key === I18N_KEY) continue;
        const path = prefix ? `${prefix}.${key}` : key;
        if (child !== null && typeof child === 'object') {
            collectLeaves(child, path, out);
        } else if (typeof child === 'string' && isTranslatable(path, child)) {
            out.push({
                path,
                value: child
            });
        }
    }
    return out;
}
function prettifyPath(path) {
    return path.split('.').map((seg)=>{
        if (/^\d+$/.test(seg)) return `#${Number(seg) + 1}`;
        return seg.replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/[_-]+/g, ' ').replace(/\b\w/g, (c)=>c.toUpperCase());
    }).join(' › ');
}
function isLongText(path, value) {
    const lastKey = (path.split('.').pop() ?? '').toLowerCase();
    return value.length > 80 || LONG_TEXT_KEY.test(lastKey);
}
// Expands the legacy flat map {"menus.0.name": {"ar": "..."}} into the nested
// shape {menus: [{name: {"ar": "..."}}]} so registered field paths resolve.
// Keys without dots are already shape-compatible and pass through.
function expandFlatI18n(i18n) {
    const out = {};
    for (const [key, val] of Object.entries(i18n)){
        if (!key.includes('.')) {
            out[key] = val;
            continue;
        }
        const segs = key.split('.');
        let node = out;
        for(let i = 0; i < segs.length - 1; i += 1){
            const seg = segs[i];
            const nextIsIndex = /^\d+$/.test(segs[i + 1]);
            if (node[seg] === null || typeof node[seg] !== 'object') {
                node[seg] = nextIsIndex ? [] : {};
            }
            node = node[seg];
        }
        node[segs[segs.length - 1]] = val;
    }
    return out;
}
// One registered Arabic input per translatable leaf. `name` is the UNSCOPED
// path (`settings._i18n.<leafPath>.ar`); useScopedFieldName applies the
// `block.<uid>.` prefix inside the drawer, exactly like the core widget
// setting components do.
function I18nTextInput({ name, placeholder, long }) {
    const { control } = useScopedFormContext();
    const scopedName = useScopedFieldName(name);
    return /*#__PURE__*/ React.createElement(Controller, {
        control: control,
        name: scopedName,
        render: ({ field })=>long ? /*#__PURE__*/ React.createElement("textarea", {
                dir: "auto",
                rows: 3,
                value: field.value ?? '',
                placeholder: placeholder,
                onChange: field.onChange,
                onBlur: field.onBlur,
                name: field.name,
                ref: field.ref,
                className: drawerTextareaClass
            }) : /*#__PURE__*/ React.createElement("input", {
                type: "text",
                dir: "auto",
                value: field.value ?? '',
                placeholder: placeholder,
                onChange: field.onChange,
                onBlur: field.onBlur,
                name: field.name,
                ref: field.ref,
                className: drawerInputClass
            })
    });
}
export default function WidgetI18nFields() {
    const { watch, setValue } = useScopedFormContext();
    const scope = useWidgetSettingsScope();
    const [filter, setFilter] = useState('');
    // `settings` resolves to `block.<uid>.settings` inside the drawer scope and
    // bare `settings` on the standalone widgetEdit page — the area this mounts
    // in only ever renders widget settings forms.
    const settings = watch('settings');
    const leaves = useMemo(()=>settings ? collectLeaves(settings) : [], [
        settings
    ]);
    // One-time migration: expand legacy flat `_i18n` keys ("menus.0.name") into
    // the nested shape so the registered field paths below can bind to them.
    // After the write the keys no longer contain dots and this effect no-ops.
    const i18nRef = settings?.[I18N_KEY];
    useEffect(()=>{
        if (!i18nRef || typeof i18nRef !== 'object') return;
        if (!Object.keys(i18nRef).some((k)=>k.includes('.'))) return;
        setValue(`settings.${I18N_KEY}`, expandFlatI18n(i18nRef), {
            shouldDirty: true
        });
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [
        i18nRef
    ]);
    const visible = useMemo(()=>{
        const q = filter.trim().toLowerCase();
        if (!q) return leaves;
        return leaves.filter((leaf)=>prettifyPath(leaf.path).toLowerCase().includes(q) || leaf.path.toLowerCase().includes(q) || leaf.value.toLowerCase().includes(q));
    }, [
        leaves,
        filter
    ]);
    if (!settings || leaves.length === 0) return null;
    // Count filled translations for the section title. Reads through the same
    // nested shape the fields write; legacy flat entries are migrated above so
    // by the time the user looks, everything is nested.
    const i18n = settings[I18N_KEY] ?? {};
    const translatedCount = leaves.filter((leaf)=>{
        let node = i18n;
        for (const seg of leaf.path.split('.')){
            node = node?.[seg];
            if (node === null || node === undefined) break;
        }
        return typeof node?.ar === 'string' && node.ar.trim() !== '';
    }).length;
    const scopeUid = scope?.uid ?? 'standalone';
    return /*#__PURE__*/ React.createElement(Section, {
        key: scopeUid,
        title: `العربية (Arabic) — ${translatedCount}/${leaves.length}`,
        defaultOpen: true
    }, leaves.length > 8 && /*#__PURE__*/ React.createElement("input", {
        type: "text",
        value: filter,
        onChange: (e)=>setFilter(e.target.value),
        placeholder: "Filter fields…",
        className: drawerInputClass
    }), visible.length === 0 ? /*#__PURE__*/ React.createElement("div", {
        className: "text-[11px] text-muted-foreground"
    }, "No fields match the filter.") : visible.map((leaf)=>{
        const label = prettifyPath(leaf.path);
        const long = isLongText(leaf.path, leaf.value);
        return /*#__PURE__*/ React.createElement(Field, {
            key: leaf.path,
            label: label,
            hint: /*#__PURE__*/ React.createElement("span", {
                className: "block truncate",
                title: leaf.value
            }, "EN: ", leaf.value)
        }, /*#__PURE__*/ React.createElement(I18nTextInput, {
            name: `settings.${I18N_KEY}.${leaf.path}.ar`,
            placeholder: leaf.value,
            long: long
        }));
    }));
}
export const layout = {
    areaId: 'widget_setting_form',
    sortOrder: 100
};
