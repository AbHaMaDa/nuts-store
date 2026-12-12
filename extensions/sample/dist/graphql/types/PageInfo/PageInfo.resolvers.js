import { select } from '@evershop/postgres-query-builder';
import { get } from '@evershop/evershop/lib/util/get';
import { getLocaleContext, localizeUrl } from '@evershop/evershop/lib/locale/localeContext';
import { translate } from '@evershop/evershop/lib/locale/translate/translate';
import { localizedText } from '../../../lib/i18n.js';
function stripLocalePrefix(originalUrl) {
    let urlPath = (originalUrl ?? '').split('?')[0];
    const localeCtx = getLocaleContext();
    if (localeCtx && localeCtx.locale !== localeCtx.defaultLocale) {
        const prefix = `/${localeCtx.locale}`;
        if (urlPath === prefix) {
            urlPath = '/';
        } else if (urlPath.startsWith(`${prefix}/`)) {
            urlPath = urlPath.slice(prefix.length);
        }
    }
    return urlPath;
}
async function resolveCurrentPageEntity(context) {
    if (Object.prototype.hasOwnProperty.call(context, '_localizedPageEntity')) {
        return context._localizedPageEntity;
    }
    const urlPath = stripLocalePrefix(context.originalUrl);
    let entityType = null;
    let entityUuid = null;
    let urlKey = null;
    if (urlPath && urlPath !== '/') {
        const path = urlPath.replace(/^\/|\/$/g, '').replace(/\./g, '');
        const rewriteRule = await select().from('url_rewrite').where('request_path', '=', `/${path}`).load(context.pool);
        if (rewriteRule) {
            entityType = rewriteRule.entity_type;
            entityUuid = rewriteRule.entity_uuid;
        }
    }
    // Fallback to currentRoute params if the request did not go through url_rewrite
    const route = context.currentRoute;
    if (!entityType && route?.id) {
        if (route.id === 'cmsPageView' && route.params?.url_key) {
            entityType = 'cms_page';
            urlKey = route.params.url_key;
        } else if (route.id === 'categoryView' && route.params?.uuid) {
            entityType = 'category';
            entityUuid = route.params.uuid;
        } else if (route.id === 'productView' && route.params?.uuid) {
            entityType = 'product';
            entityUuid = route.params.uuid;
        }
    }
    let resolved = null;
    if (entityType === 'cms_page' && (entityUuid || urlKey)) {
        const query = select('cms_page_description.name', 'cms_page_description.name_i18n', 'cms_page_description.meta_title', 'cms_page_description.meta_title_i18n', 'cms_page_description.meta_description', 'cms_page_description.meta_description_i18n').from('cms_page');
        query.leftJoin('cms_page_description').on('cms_page.cms_page_id', '=', 'cms_page_description.cms_page_description_cms_page_id');
        if (entityUuid) {
            query.where('cms_page.uuid', '=', entityUuid);
        } else {
            query.where('cms_page_description.url_key', '=', urlKey);
        }
        const row = await query.load(context.pool);
        if (row) {
            const mergedTitleI18n = {
                ...row.name_i18n && typeof row.name_i18n === 'object' ? row.name_i18n : {},
                ...Object.fromEntries(Object.entries(row.meta_title_i18n && typeof row.meta_title_i18n === 'object' ? row.meta_title_i18n : {}).filter(([, v])=>typeof v === 'string' && v.trim() !== ''))
            };
            resolved = {
                breadcrumbTitle: localizedText(row.name_i18n, row.name || row.meta_title),
                metaTitle: localizedText(mergedTitleI18n, row.meta_title || row.name),
                metaDescription: localizedText(row.meta_description_i18n, row.meta_description || row.meta_title)
            };
        }
    } else if (entityType === 'category' && entityUuid) {
        const query = select('category_description.name', 'category_description.name_i18n', 'category_description.meta_title', 'category_description.meta_description', 'category_description.short_description').from('category');
        query.leftJoin('category_description').on('category.category_id', '=', 'category_description.category_description_category_id');
        query.where('category.uuid', '=', entityUuid);
        const row = await query.load(context.pool);
        if (row) {
            resolved = {
                breadcrumbTitle: localizedText(row.name_i18n, row.name),
                metaTitle: localizedText(row.name_i18n, row.meta_title || row.name),
                metaDescription: null
            };
        }
    } else if (entityType === 'product' && entityUuid) {
        const query = select('product_description.name', 'product_description.name_i18n', 'product_description.meta_title', 'product_description.meta_description').from('product');
        query.leftJoin('product_description').on('product.product_id', '=', 'product_description.product_description_product_id');
        query.where('product.uuid', '=', entityUuid);
        const row = await query.load(context.pool);
        if (row) {
            resolved = {
                breadcrumbTitle: localizedText(row.name_i18n, row.name),
                metaTitle: localizedText(row.name_i18n, row.meta_title || row.name),
                metaDescription: null
            };
        }
    }
    context._localizedPageEntity = resolved;
    return resolved;
}
/**
 * Override PageInfo resolvers to localize breadcrumbs, title, and description
 * using the active request locale from AsyncLocalStorage (`getLocaleContext`).
 */ export default {
    PageInfo: {
        title: async (root, args, context)=>{
            const entity = await resolveCurrentPageEntity(context);
            return entity?.metaTitle || root.title;
        },
        description: async (root, args, context)=>{
            const entity = await resolveCurrentPageEntity(context);
            return entity?.metaDescription || root.description;
        },
        breadcrumbs: async (root, args, context)=>{
            // Pages may pre-set their own breadcrumbs via setPageMetaInfo; honor them.
            const presetCrumbs = get(context, 'pageInfo.breadcrumbs');
            if (Array.isArray(presetCrumbs) && presetCrumbs.length > 0) {
                return presetCrumbs.map((crumb)=>{
                    let title = crumb.title;
                    if (title === 'Home') title = translate('Home');
                    if (title === 'Blog') title = translate('Blog');
                    return {
                        title,
                        url: localizeUrl(crumb.url)
                    };
                });
            }
            const urlPath = stripLocalePrefix(context.originalUrl);
            if (urlPath === '/' || urlPath === '') {
                return [];
            }
            const path = urlPath.replace(/^\/|\/$/g, '').replace(/\./g, '');
            const rewriteRule = await select().from('url_rewrite').where('request_path', '=', `/${path}`).load(context.pool);
            const currentEntity = await resolveCurrentPageEntity(context);
            const currentTitle = currentEntity?.breadcrumbTitle || get(context, 'pageInfo.title', '');
            if (!rewriteRule) {
                return [
                    {
                        title: translate('Home'),
                        url: localizeUrl('/')
                    },
                    {
                        title: currentTitle,
                        url: get(context, 'currentUrl')
                    }
                ];
            }
            const paths = rewriteRule.request_path.split('/');
            paths.pop();
            const breadcrumbs = [
                {
                    title: translate('Home'),
                    url: localizeUrl('/')
                }
            ];
            for(let i = 0; i < paths.length; i += 1){
                if (paths[i] === '') {
                    continue;
                }
                const urlKey = paths[i];
                const categoryQuery = select().from('category');
                categoryQuery.leftJoin('category_description').on('category_description.category_description_category_id', '=', 'category.category_id');
                categoryQuery.where('category_description.url_key', '=', urlKey);
                const category = await categoryQuery.load(context.pool);
                if (category) {
                    breadcrumbs.push({
                        title: localizedText(category.name_i18n, category.name),
                        url: localizeUrl(`${paths.slice(0, i + 1).join('/')}`)
                    });
                }
            }
            breadcrumbs.push({
                title: currentTitle,
                url: get(context, 'currentUrl')
            });
            return breadcrumbs;
        }
    }
};

