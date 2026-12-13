import path from 'path';
import { pool } from '@evershop/evershop/lib/postgres';
import { addProcessor } from '@evershop/evershop/lib/util/registry';
import uniqid from 'uniqid';
import { applyWidgetI18n, installWidgetI18n } from './lib/widgetI18n.js';
import { registerJob } from '@evershop/evershop/lib/cronjob';
import { hookBeforeUpdatePageData, hookBeforeCreatePage } from '@evershop/evershop/cms/services';
import { linkLoaderFromBatch, registerLinkLoader } from '@evershop/evershop/lib/widget/linkResolver';
import { localizeUrl } from '@evershop/evershop/lib/locale/localeContext';
import { buildUrl } from '@evershop/evershop/lib/router';
import { getProductUrls } from '@evershop/evershop/catalog/services';
import { select } from '@evershop/postgres-query-builder';
export default async function() {
    registerJob({
        name: 'sampleJob',
        schedule: '*/1 * * * *',
        resolve: path.resolve(import.meta.dirname, 'crons', 'everyMinute.js'),
        enabled: true
    });
    // Fix: Allow parent_id to be null for top-level categories
    // EverShop schema requires numeric parent_id, but top-level categories have no parent
    addProcessor('updateCategoryDataJsonSchema', (schema)=>{
        if (schema.properties?.parent_id) {
            delete schema.properties.parent_id.pattern;
            schema.properties.parent_id.type = [
                "string",
                "number",
                "null"
            ];
        }
        return schema;
    }, 10);
    addProcessor('insertCategoryDataJsonSchema', (schema)=>{
        if (schema.properties?.parent_id) {
            delete schema.properties.parent_id.pattern;
            schema.properties.parent_id.type = [
                "string",
                "number",
                "null"
            ];
        }
        return schema;
    }, 10);
    // Convert empty string parent_id to null before database operations
    addProcessor('categoryDataBeforeUpdate', (data)=>{
        if (data.parent_id === '' || data.parent_id === undefined) {
            data.parent_id = null;
        }
        return data;
    }, 10);
    addProcessor('categoryDataBeforeInsert', (data)=>{
        if (data.parent_id === '' || data.parent_id === undefined) {
            data.parent_id = null;
        }
        return data;
    }, 10);
    // Fix: Remove parent filter to show ALL categories in CategorySelector
    addProcessor('categoryCollectionFilters', (filters)=>{
        return filters.filter((f)=>f.key !== 'parent');
    }, 10);
    // content_i18n holds raw HTML. Merchants sometimes paste markup that was
    // copied from a rendered page or "view source", where tags arrive as
    // entities (&lt;div&gt;). Decode them so the storefront renders HTML
    // instead of literal text. Plain text without entities is untouched.
    const decodeEscapedHtml = (value)=>{
        if (!value.includes('&lt;')) return value;
        return value.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/&amp;/g, '&');
    };
    // Transform i18n fields from form data (name_i18n.ar) to JSONB format
    // before saving to database
    hookBeforeUpdatePageData(async (uuid, data, connection)=>{
        // Transform i18n fields from form format to JSONB
        const i18nFields = [
            'name_i18n',
            'meta_title_i18n',
            'meta_description_i18n',
            'content_i18n'
        ];
        for (const field of i18nFields){
            // Check if data has the field in form format (e.g., name_i18n.ar)
            const formKeys = Object.keys(data).filter((key)=>key.startsWith(`${field}.`));
            if (formKeys.length > 0) {
                // Initialize the JSONB object if it doesn't exist
                if (!data[field]) {
                    data[field] = {};
                }
                // Extract values from form format
                for (const formKey of formKeys){
                    const locale = formKey.split('.')[1];
                    const value = data[formKey];
                    if (value && typeof value === 'string' && value.trim() !== '') {
                        data[field][locale] = field === 'content_i18n' ? decodeEscapedHtml(value) : value;
                    }
                    // Remove the form-format key
                    delete data[formKey];
                }
            }
        }
    }, 10);
    hookBeforeCreatePage(async (data, context)=>{
        // Transform i18n fields from form format to JSONB
        const i18nFields = [
            'name_i18n',
            'meta_title_i18n',
            'meta_description_i18n',
            'content_i18n'
        ];
        for (const field of i18nFields){
            // Check if data has the field in form format (e.g., name_i18n.ar)
            const formKeys = Object.keys(data).filter((key)=>key.startsWith(`${field}.`));
            if (formKeys.length > 0) {
                // Initialize the JSONB object if it doesn't exist
                if (!data[field]) {
                    data[field] = {};
                }
                // Extract values from form format
                for (const formKey of formKeys){
                    const locale = formKey.split('.')[1];
                    const value = data[formKey];
                    if (value && typeof value === 'string' && value.trim() !== '') {
                        data[field][locale] = field === 'content_i18n' ? decodeEscapedHtml(value) : value;
                    }
                    // Remove the form-format key
                    delete data[formKey];
                }
            }
        }
    }, 10);
    // Widget-builder text translations: `settings._i18n` maps dot-paths to
    // per-locale strings. The loadWidgetInstances patch calls this hook after
    // changeset overlays are applied; the pool wrapper covers any other
    // widget_instance.settings SELECT.
    globalThis.__evershopWidgetI18n = applyWidgetI18n;
    installWidgetI18n(pool);
    // Catalog search i18n: the core `keyword` filter only builds its tsvector
    // from the legacy `name`/`description` columns, so queries in a translated
    // language (e.g. Arabic "مانجا") never match `name_i18n`/`description_i18n`.
    // Replace that filter's callback with one that also indexes the JSONB
    // translation maps. COALESCE keeps products with NULL description searchable.
    addProcessor('productCollectionFilters', (filters)=>(filters || []).map((filter)=>filter.key === 'keyword' ? {
                ...filter,
                callback: (query, operation, val, currentFilters)=>{
                    const bindingKey = `keyword_i18n_${uniqid()}`;
                    const partialBindingKey = `keyword_i18n_partial_${uniqid()}`;
                    query.getWhere().addRaw('AND', `product.product_id IN (
                    WITH keyword_matches AS MATERIALIZED (
                      SELECT product_description_product_id FROM product_description
                      WHERE to_tsvector('simple',
                              COALESCE(name, '') || ' ' ||
                              COALESCE((SELECT string_agg(v.val, ' ')
                                        FROM jsonb_each_text(name_i18n) AS v(key, val)), '') || ' ' ||
                              COALESCE(description, '') || ' ' ||
                              COALESCE((SELECT string_agg(v.val, ' ')
                                        FROM jsonb_each_text(description_i18n) AS v(key, val)), '')
                            ) @@ websearch_to_tsquery('simple', :${bindingKey})
                      UNION ALL
                      SELECT product_description_product_id FROM product_description
                      WHERE strpos(
                        lower(
                          COALESCE(name, '') || ' ' ||
                          COALESCE((SELECT string_agg(v.val, ' ')
                                    FROM jsonb_each_text(name_i18n) AS v(key, val)), '') || ' ' ||
                          COALESCE(description, '') || ' ' ||
                          COALESCE((SELECT string_agg(v.val, ' ')
                                    FROM jsonb_each_text(description_i18n) AS v(key, val)), '')
                        ),
                        lower(:${partialBindingKey})
                      ) > 0
                    )
                    SELECT product_description_product_id FROM keyword_matches
                  )`, {
                        [bindingKey]: val,
                        [partialBindingKey]: val
                    });
                    currentFilters.push({
                        key: 'keyword',
                        operation,
                        value: val
                    });
                }
            } : filter), 20);
    // Locale-aware link loaders. Core's built-in loaders resolve url_rewrite
    // paths WITHOUT the /<locale> prefix (only cms:page localizes), so menu and
    // widget links to products/categories/blog posts drop the shopper back to
    // the default language. These re-register the same loaders with localizeUrl
    // applied — localizeUrl reads the request ALS locale and is a no-op for the
    // default locale, admin requests, and off-request callers (sitemap, cron).
    const localized = (path)=>path ? localizeUrl(path) : path;
    registerLinkLoader('catalog', 'product', linkLoaderFromBatch(async (uuids, connection)=>{
        const urls = await getProductUrls([
            ...uuids
        ], {}, connection);
        return urls.map(localized);
    }));
    const urlRewriteLoader = (entityType, routeId)=>linkLoaderFromBatch(async (uuids, connection)=>{
            if (uuids.length === 0) return [];
            const rows = await select('entity_uuid', 'request_path').from('url_rewrite').where('entity_type', '=', entityType).and('entity_uuid', 'IN', [
                ...uuids
            ]).execute(connection);
            const byUuid = new Map(rows.map((r)=>[
                    r.entity_uuid,
                    r.request_path
                ]));
            return uuids.map((uuid)=>localized(byUuid.get(uuid) ?? buildUrl(routeId, {
                    uuid
                })));
        });
    registerLinkLoader('catalog', 'category', urlRewriteLoader('category', 'categoryView'));
    registerLinkLoader('blog', 'post', urlRewriteLoader('blog_post', 'blogPostView'));
    registerLinkLoader('blog', 'category', urlRewriteLoader('blog_category', 'blogCategoryView'));
    registerLinkLoader('blog', 'tag', urlRewriteLoader('blog_tag', 'blogTagView'));
}
