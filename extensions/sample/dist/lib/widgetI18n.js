import { getActiveLocale, getLocaleContext } from '@evershop/evershop/lib/locale/localeContext';
// Widget-builder text translations are stored inside widget_instance.settings
// under a reserved `_i18n` object that MIRRORS the settings tree:
// `settings._i18n.menus[0].name.ar` translates the leaf at `menus.0.name`.
// The legacy flat dot-path map (`{"menus.0.name": {"ar": "..."}}`) is still
// accepted for rows saved before the nested shape existed.
const I18N_KEY = '_i18n';
function* walkLeaves(value, prefix = '') {
    if (value === null || typeof value !== 'object') return;
    if (Array.isArray(value)) {
        for(let index = 0; index < value.length; index += 1){
            yield* walkLeaves(value[index], prefix ? `${prefix}.${index}` : String(index));
        }
        return;
    }
    for (const [key, child] of Object.entries(value)){
        if (key === I18N_KEY) continue;
        const path = prefix ? `${prefix}.${key}` : key;
        if (child !== null && typeof child === 'object') {
            yield* walkLeaves(child, path);
        } else {
            yield path;
        }
    }
}
function setAtPath(root, path, value) {
    const parts = path.split('.');
    let node = root;
    for(let i = 0; i < parts.length - 1; i += 1){
        const key = parts[i];
        const nextKey = parts[i + 1];
        const child = node[key];
        if (child === null || typeof child !== 'object') {
            node[key] = /^\d+$/.test(nextKey) ? [] : {};
        }
        node = node[key];
    }
    node[parts[parts.length - 1]] = value;
}
// Resolves the translation entry for a settings leaf path. Tries the nested
// shape first (i18n.menus[0].name -> {ar: ...}), then the legacy flat map
// (i18n["menus.0.name"] -> {ar: ...}).
function lookupI18nEntry(i18n, path) {
    let node = i18n;
    for (const seg of path.split('.')){
        if (node === null || typeof node !== 'object') {
            node = undefined;
            break;
        }
        node = node[seg];
    }
    if (node !== null && typeof node === 'object') return node;
    const flat = i18n[path];
    return flat !== null && typeof flat === 'object' ? flat : null;
}
/**
 * Returns a copy of `settings` with translatable leaves swapped for the
 * active locale's value when one exists in `settings._i18n`.
 */ export function applyWidgetI18n(settings) {
    if (!settings || typeof settings !== 'object') return settings;
    const i18n = settings[I18N_KEY];
    if (!i18n || typeof i18n !== 'object') return settings;
    const ctx = getLocaleContext();
    if (ctx?.isAdmin) return settings;
    const locale = getActiveLocale();
    const result = {
        ...settings
    };
    let changed = false;
    for (const path of walkLeaves(settings)){
        const entry = lookupI18nEntry(i18n, path);
        const translated = entry ? entry[locale] : null;
        if (typeof translated === 'string' && translated !== '') {
            setAtPath(result, path, translated);
            changed = true;
        }
    }
    return changed ? result : settings;
}
function isWidgetInstanceSelect(text) {
    return typeof text === 'string' && /^\s*select/i.test(text) && /widget_instance/i.test(text) && /settings/i.test(text);
}
function transformResult(result) {
    if (!result || !Array.isArray(result.rows)) return result;
    let touched = false;
    const rows = result.rows.map((row)=>{
        if (!row || typeof row !== 'object' || !row.settings) return row;
        const settings = applyWidgetI18n(row.settings);
        if (settings === row.settings) return row;
        touched = true;
        return {
            ...row,
            settings
        };
    });
    return touched ? {
        ...result,
        rows
    } : result;
}
// Changeset overlay ops carry `new_payload.settings` for widget_instance
// UPDATEs/INSERTs. `loadWidgetInstances` applies those payloads AFTER the
// widget_instance SELECT has already been localized, so without this pass
// the page-builder preview (and live rollouts) would render the base
// language even when `_i18n` translations exist. Localizing the payload
// here keeps preview == publish output. `applyWidgetI18n` is a no-op for
// admin requests, so admin GraphQL reads of the same rows stay untouched.
function isChangesetOperationSelect(text) {
    return typeof text === 'string' && /^\s*select/i.test(text) && /changeset_operation/i.test(text);
}
function transformOpsResult(result) {
    if (!result || !Array.isArray(result.rows)) return result;
    let touched = false;
    const rows = result.rows.map((row)=>{
        if (!row || typeof row !== 'object') return row;
        const urn = typeof row.entity_urn === 'string' ? row.entity_urn : '';
        if (!urn.includes('widget_instance')) return row;
        const payload = row.new_payload;
        if (!payload || typeof payload !== 'object' || !payload.settings) {
            return row;
        }
        const settings = applyWidgetI18n(payload.settings);
        if (settings === payload.settings) return row;
        touched = true;
        return {
            ...row,
            new_payload: {
                ...payload,
                settings
            }
        };
    });
    return touched ? {
        ...result,
        rows
    } : result;
}
/**
 * Wraps pool.query so any SELECT touching widget_instance.settings has its
 * rows localized for the active request locale — both the base table read
 * and the changeset_operation overlay payloads that replace those settings
 * during preview/rollout.
 */ export function installWidgetI18n(pool) {
    const original = pool.query.bind(pool);
    pool.query = function widgetI18nQuery(...args) {
        const maybeConfig = args[0];
        const text = typeof maybeConfig === 'string' ? maybeConfig : maybeConfig && typeof maybeConfig === 'object' ? maybeConfig.text : '';
        const result = original(...args);
        const maybePromise = result && typeof result.then === 'function';
        if (!maybePromise) return result;
        if (isWidgetInstanceSelect(text)) {
            return result.then(transformResult);
        }
        if (isChangesetOperationSelect(text)) {
            return result.then(transformOpsResult);
        }
        return result;
    };
}
export { I18N_KEY };
