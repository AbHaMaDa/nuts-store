import type { PoolClient } from 'pg';
import { execute } from '@evershop/postgres-query-builder';

// Content-i18n schema: per-language name/description on the *_description
// tables. Idempotent — safe to run on every boot.
// Moved here from bootstrap.ts so `evershop build` does not require a
// database connection (CI/build environments have none). Migrations run
// after core module migrations, so all referenced tables exist.
const I18N_MIGRATION_SQL = `
ALTER TABLE product_description
  ADD COLUMN IF NOT EXISTS name_i18n JSONB NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE product_description
  ADD COLUMN IF NOT EXISTS description_i18n JSONB NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE category_description
  ADD COLUMN IF NOT EXISTS name_i18n JSONB NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE category_description
  ADD COLUMN IF NOT EXISTS description_i18n JSONB NOT NULL DEFAULT '{}'::jsonb;

CREATE INDEX IF NOT EXISTS idx_product_description_name_i18n
  ON product_description USING GIN (name_i18n);
CREATE INDEX IF NOT EXISTS idx_product_description_description_i18n
  ON product_description USING GIN (description_i18n);
CREATE INDEX IF NOT EXISTS idx_category_description_name_i18n
  ON category_description USING GIN (name_i18n);
CREATE INDEX IF NOT EXISTS idx_category_description_description_i18n
  ON category_description USING GIN (description_i18n);

UPDATE product_description
SET name_i18n = jsonb_build_object('ar', name)
WHERE name_i18n = '{}'::jsonb
  AND name IS NOT NULL
  AND btrim(name) <> '';

UPDATE category_description
SET name_i18n = jsonb_build_object('ar', name)
WHERE name_i18n = '{}'::jsonb
  AND name IS NOT NULL
  AND btrim(name) <> '';

ALTER TABLE collection
  ADD COLUMN IF NOT EXISTS name_i18n JSONB NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE collection
  ADD COLUMN IF NOT EXISTS description_i18n JSONB NOT NULL DEFAULT '{}'::jsonb;

CREATE INDEX IF NOT EXISTS idx_collection_name_i18n
  ON collection USING GIN (name_i18n);
CREATE INDEX IF NOT EXISTS idx_collection_description_i18n
  ON collection USING GIN (description_i18n);

UPDATE collection
SET name_i18n = jsonb_build_object('ar', name)
WHERE name_i18n = '{}'::jsonb
  AND name IS NOT NULL
  AND btrim(name) <> '';

-- Attribute i18n: per-language attribute_name on the attribute table
ALTER TABLE attribute
  ADD COLUMN IF NOT EXISTS attribute_name_i18n JSONB NOT NULL DEFAULT '{}'::jsonb;

CREATE INDEX IF NOT EXISTS idx_attribute_name_i18n
  ON attribute USING GIN (attribute_name_i18n);

-- Attribute option i18n: per-language option_text on the attribute_option table
ALTER TABLE attribute_option
  ADD COLUMN IF NOT EXISTS option_text_i18n JSONB NOT NULL DEFAULT '{}'::jsonb;

CREATE INDEX IF NOT EXISTS idx_attribute_option_text_i18n
  ON attribute_option USING GIN (option_text_i18n);

-- Seed existing attribute names as Arabic translations
UPDATE attribute
SET attribute_name_i18n = jsonb_build_object('ar', attribute_name)
WHERE attribute_name_i18n = '{}'::jsonb
  AND attribute_name IS NOT NULL
  AND btrim(attribute_name) <> '';

-- Seed existing option texts as Arabic translations
UPDATE attribute_option
SET option_text_i18n = jsonb_build_object('ar', option_text)
WHERE option_text_i18n = '{}'::jsonb
  AND option_text IS NOT NULL
  AND btrim(option_text) <> '';

-- CMS page i18n: per-language name/meta/content on cms_page_description
ALTER TABLE cms_page_description
  ADD COLUMN IF NOT EXISTS name_i18n JSONB NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE cms_page_description
  ADD COLUMN IF NOT EXISTS meta_title_i18n JSONB NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE cms_page_description
  ADD COLUMN IF NOT EXISTS meta_description_i18n JSONB NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE cms_page_description
  ADD COLUMN IF NOT EXISTS content_i18n JSONB NOT NULL DEFAULT '{}'::jsonb;

CREATE INDEX IF NOT EXISTS idx_cms_page_description_name_i18n
  ON cms_page_description USING GIN (name_i18n);
CREATE INDEX IF NOT EXISTS idx_cms_page_description_meta_title_i18n
  ON cms_page_description USING GIN (meta_title_i18n);
CREATE INDEX IF NOT EXISTS idx_cms_page_description_meta_description_i18n
  ON cms_page_description USING GIN (meta_description_i18n);
CREATE INDEX IF NOT EXISTS idx_cms_page_description_content_i18n
  ON cms_page_description USING GIN (content_i18n);

-- Seed existing CMS page fields as Arabic translations
UPDATE cms_page_description
SET name_i18n = jsonb_build_object('ar', name)
WHERE name_i18n = '{}'::jsonb
  AND name IS NOT NULL
  AND btrim(name) <> '';

UPDATE cms_page_description
SET meta_title_i18n = jsonb_build_object('ar', meta_title)
WHERE meta_title_i18n = '{}'::jsonb
  AND meta_title IS NOT NULL
  AND btrim(meta_title) <> '';

UPDATE cms_page_description
SET meta_description_i18n = jsonb_build_object('ar', meta_description)
WHERE meta_description_i18n = '{}'::jsonb
  AND meta_description IS NOT NULL
  AND btrim(meta_description) <> '';

UPDATE cms_page_description
SET content_i18n = jsonb_build_object('ar', content)
WHERE content_i18n = '{}'::jsonb
  AND content IS NOT NULL
  AND btrim(content) <> '';
`;

export default async (connection: PoolClient): Promise<void> => {
  await execute(connection, I18N_MIGRATION_SQL);
};
