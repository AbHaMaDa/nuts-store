import path from 'path';
import { pool } from '@evershop/evershop/lib/postgres';
import { addProcessor } from '@evershop/evershop/lib/util/registry';
import uniqid from 'uniqid';
import {
  applyWidgetI18n,
  installWidgetI18n
} from './lib/widgetI18n.js';
import { registerJob } from '@evershop/evershop/lib/cronjob';
import { registerRegionProvider } from '@evershop/evershop/lib/address';
import {
  hookBeforeUpdatePageData,
  hookAfterUpdatePageData,
  hookBeforeCreatePage,
  hookAfterCreatePage
} from '@evershop/evershop/cms/services';
import {
  linkLoaderFromBatch,
  registerLinkLoader
} from '@evershop/evershop/lib/widget/linkResolver';
import { localizeUrl } from '@evershop/evershop/lib/locale/localeContext';
import { buildUrl } from '@evershop/evershop/lib/router';
import { getProductUrls } from '@evershop/evershop/catalog/services';
import { select } from '@evershop/postgres-query-builder';

export default async function () {
  // Egypt's governorates. The bundled list only has ISO transliterations
  // ("Al Iskandariyah", "Ad Daqahliyah"), shown as-is in every language. Same
  // keys (they are stored on orders and addresses), proper names: `name` is
  // Arabic and shown when the shopper's language is Arabic (Egypt's native
  // language in the address registry); `latinName` is shown otherwise.
  const EGYPT_GOVERNORATES: Array<[string, string, string]> = [
    ['EG-ALX', 'الإسكندرية', 'Alexandria'],
    ['EG-ASN', 'أسوان', 'Aswan'],
    ['EG-AST', 'أسيوط', 'Asyut'],
    ['EG-BA', 'البحر الأحمر', 'Red Sea'],
    ['EG-BH', 'البحيرة', 'Beheira'],
    ['EG-BNS', 'بني سويف', 'Beni Suef'],
    ['EG-C', 'القاهرة', 'Cairo'],
    ['EG-DK', 'الدقهلية', 'Dakahlia'],
    ['EG-DT', 'دمياط', 'Damietta'],
    ['EG-FYM', 'الفيوم', 'Faiyum'],
    ['EG-GH', 'الغربية', 'Gharbia'],
    ['EG-GZ', 'الجيزة', 'Giza'],
    ['EG-IS', 'الإسماعيلية', 'Ismailia'],
    ['EG-JS', 'جنوب سيناء', 'South Sinai'],
    ['EG-KB', 'القليوبية', 'Qalyubia'],
    ['EG-KFS', 'كفر الشيخ', 'Kafr El Sheikh'],
    ['EG-KN', 'قنا', 'Qena'],
    ['EG-LX', 'الأقصر', 'Luxor'],
    ['EG-MN', 'المنيا', 'Minya'],
    ['EG-MNF', 'المنوفية', 'Monufia'],
    ['EG-MT', 'مطروح', 'Matrouh'],
    ['EG-PTS', 'بورسعيد', 'Port Said'],
    ['EG-SHG', 'سوهاج', 'Sohag'],
    ['EG-SHR', 'الشرقية', 'Sharqia'],
    ['EG-SIN', 'شمال سيناء', 'North Sinai'],
    ['EG-SUZ', 'السويس', 'Suez'],
    ['EG-WAD', 'الوادي الجديد', 'New Valley']
  ];
  registerRegionProvider('EG', {
    levels: ['administrative_area'],
    list: (parentPath: string[], locale?: string) => {
      if (parentPath.length > 0) return [];
      const isArabic = (locale || '').toLowerCase().startsWith('ar');
      const regions = EGYPT_GOVERNORATES.map(([key, name, latinName]) => ({
        key,
        name,
        latinName,
        isoCode: key
      }));
      // Alphabetical in the shopper's own language.
      return regions.sort((a, b) =>
        isArabic
          ? a.name.localeCompare(b.name, 'ar')
          : a.latinName.localeCompare(b.latinName, 'en')
      );
    }
  });
  registerJob({
    name: 'sampleJob',
    schedule: '*/1 * * * *', // Runs every minute
    resolve: path.resolve(import.meta.dirname, 'crons', 'everyMinute.js'),
    enabled: true
  });

  // Fix: Allow parent_id to be null for top-level categories
  // EverShop schema requires numeric parent_id, but top-level categories have no parent
  addProcessor('updateCategoryDataJsonSchema', (schema: any) => {
    if (schema.properties?.parent_id) {
      delete schema.properties.parent_id.pattern;
      schema.properties.parent_id.type = ["string", "number", "null"];
    }
    return schema;
  }, 10);

  addProcessor('insertCategoryDataJsonSchema', (schema: any) => {
    if (schema.properties?.parent_id) {
      delete schema.properties.parent_id.pattern;
      schema.properties.parent_id.type = ["string", "number", "null"];
    }
    return schema;
  }, 10);

  // Convert empty string parent_id to null before database operations
  addProcessor('categoryDataBeforeUpdate', (data: any) => {
    if (data.parent_id === '' || data.parent_id === undefined) {
      data.parent_id = null;
    }
    return data;
  }, 10);

  addProcessor('categoryDataBeforeInsert', (data: any) => {
    if (data.parent_id === '' || data.parent_id === undefined) {
      data.parent_id = null;
    }
    return data;
  }, 10);

  // Fix: Remove parent filter to show ALL categories in CategorySelector
  addProcessor('categoryCollectionFilters', (filters: any[]) => {
    return filters.filter((f: any) => f.key !== 'parent');
  }, 10);

  // content_i18n holds raw HTML. Merchants sometimes paste markup that was
  // copied from a rendered page or "view source", where tags arrive as
  // entities (&lt;div&gt;). Decode them so the storefront renders HTML
  // instead of literal text. Plain text without entities is untouched.
  const decodeEscapedHtml = (value: string): string => {
    if (!value.includes('&lt;')) return value;
    return value
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#0?39;|&apos;/g, "'")
      .replace(/&amp;/g, '&');
  };

  // Transform i18n fields from form data (name_i18n.ar) to JSONB format
  // before saving to database
  hookBeforeUpdatePageData(async (uuid, data, connection) => {
    // Transform i18n fields from form format to JSONB
    const i18nFields = ['name_i18n', 'meta_title_i18n', 'meta_description_i18n', 'content_i18n'];
    for (const field of i18nFields) {
      // Check if data has the field in form format (e.g., name_i18n.ar)
      const formKeys = Object.keys(data).filter(key => key.startsWith(`${field}.`));
      if (formKeys.length > 0) {
        // Initialize the JSONB object if it doesn't exist
        if (!data[field]) {
          data[field] = {};
        }
        // Extract values from form format
        for (const formKey of formKeys) {
          const locale = formKey.split('.')[1];
          const value = data[formKey];
          if (value && typeof value === 'string' && value.trim() !== '') {
            data[field][locale] =
              field === 'content_i18n' ? decodeEscapedHtml(value) : value;
          }
          // Remove the form-format key
          delete data[formKey];
        }
      }
    }
  }, 10);

  hookBeforeCreatePage(async (data, context) => {
    // Transform i18n fields from form format to JSONB
    const i18nFields = ['name_i18n', 'meta_title_i18n', 'meta_description_i18n', 'content_i18n'];
    for (const field of i18nFields) {
      // Check if data has the field in form format (e.g., name_i18n.ar)
      const formKeys = Object.keys(data).filter(key => key.startsWith(`${field}.`));
      if (formKeys.length > 0) {
        // Initialize the JSONB object if it doesn't exist
        if (!data[field]) {
          data[field] = {};
        }
        // Extract values from form format
        for (const formKey of formKeys) {
          const locale = formKey.split('.')[1];
          const value = data[formKey];
          if (value && typeof value === 'string' && value.trim() !== '') {
            data[field][locale] =
              field === 'content_i18n' ? decodeEscapedHtml(value) : value;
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
  (globalThis as any).__evershopWidgetI18n = applyWidgetI18n;
  installWidgetI18n(pool);

  // Catalog search i18n: the core `keyword` filter only builds its tsvector
  // from the legacy `name`/`description` columns, so queries in a translated
  // language (e.g. Arabic "مانجا") never match `name_i18n`/`description_i18n`.
  // Replace that filter's callback with one that also indexes the JSONB
  // translation maps. COALESCE keeps products with NULL description searchable.
  addProcessor(
    'productCollectionFilters',
    (filters: any[]) =>
      (filters || []).map((filter: any) =>
        filter.key === 'keyword'
          ? {
              ...filter,
              callback: (
                query: any,
                operation: string,
                val: string,
                currentFilters: any[]
              ) => {
                const bindingKey = `keyword_i18n_${uniqid()}`;
                const partialBindingKey = `keyword_i18n_partial_${uniqid()}`;
                query.getWhere().addRaw(
                  'AND',
                  `product.product_id IN (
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
                  )`,
                  { [bindingKey]: val, [partialBindingKey]: val }
                );
                currentFilters.push({
                  key: 'keyword',
                  operation,
                  value: val
                });
              }
            }
          : filter
      ),
    20
  );

  // Locale-aware link loaders. Core's built-in loaders resolve url_rewrite
  // paths WITHOUT the /<locale> prefix (only cms:page localizes), so menu and
  // widget links to products/categories/blog posts drop the shopper back to
  // the default language. These re-register the same loaders with localizeUrl
  // applied — localizeUrl reads the request ALS locale and is a no-op for the
  // default locale, admin requests, and off-request callers (sitemap, cron).
  const localized = (path: string | null | undefined) =>
    path ? localizeUrl(path) : path;

  registerLinkLoader(
    'catalog',
    'product',
    linkLoaderFromBatch(async (uuids, connection) => {
      const urls = await getProductUrls([...uuids], {}, connection);
      return urls.map(localized);
    })
  );

  const urlRewriteLoader =
    (entityType: string, routeId: string) =>
    linkLoaderFromBatch(async (uuids, connection) => {
      if (uuids.length === 0) return [];
      const rows = await select('entity_uuid', 'request_path')
        .from('url_rewrite')
        .where('entity_type', '=', entityType)
        .and('entity_uuid', 'IN', [...uuids])
        .execute(connection);
      const byUuid = new Map<string, string>(
        rows.map((r: any) => [r.entity_uuid, r.request_path])
      );
      return uuids.map((uuid) =>
        localized(byUuid.get(uuid) ?? buildUrl(routeId, { uuid }))
      );
    });

  registerLinkLoader(
    'catalog',
    'category',
    urlRewriteLoader('category', 'categoryView')
  );
  registerLinkLoader('blog', 'post', urlRewriteLoader('blog_post', 'blogPostView'));
  registerLinkLoader(
    'blog',
    'category',
    urlRewriteLoader('blog_category', 'blogCategoryView')
  );
  registerLinkLoader('blog', 'tag', urlRewriteLoader('blog_tag', 'blogTagView'));
}
