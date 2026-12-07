import type { PoolClient } from 'pg';
import { execute } from '@evershop/postgres-query-builder';

// CMS page content_i18n cleanup: some rows were saved with HTML-escaped
// entities (&lt;div&gt;) instead of raw markup, so the storefront renders
// the tags as literal text. The admin save hooks decode entities on write,
// but rows saved before that hook existed (or through other paths) kept the
// escaped form. Decode every locale value in content_i18n in place.
//
// Replacement order matches decodeEscapedHtml in bootstrap.ts: &amp; LAST so
// already-decoded entities are not double-processed. Idempotent — a second
// run finds no &lt;/&gt;/&quot;/&#39; sequences left to change.
const DECODE_CONTENT_I18N_SQL = `
DO $$
DECLARE
  rec RECORD;
  entry RECORD;
  decoded TEXT;
  newobj JSONB;
BEGIN
  FOR rec IN
    SELECT cms_page_description_id, content_i18n
    FROM cms_page_description
    WHERE content_i18n IS NOT NULL
      AND content_i18n <> '{}'::jsonb
      AND content_i18n::text LIKE '%&lt;%'
  LOOP
    newobj := '{}'::jsonb;
    FOR entry IN SELECT key, value FROM jsonb_each_text(rec.content_i18n)
    LOOP
      decoded := entry.value;
      decoded := replace(decoded, '&lt;', '<');
      decoded := replace(decoded, '&gt;', '>');
      decoded := replace(decoded, '&quot;', '"');
      decoded := replace(decoded, '&#039;', '''');
      decoded := replace(decoded, '&#39;', '''');
      decoded := replace(decoded, '&apos;', '''');
      decoded := replace(decoded, '&amp;', '&');
      newobj := newobj || jsonb_build_object(entry.key, decoded);
    END LOOP;
    IF newobj IS DISTINCT FROM rec.content_i18n THEN
      UPDATE cms_page_description
      SET content_i18n = newobj
      WHERE cms_page_description_id = rec.cms_page_description_id;
    END IF;
  END LOOP;
END $$;
`;

export default async (connection: PoolClient): Promise<void> => {
  await execute(connection, DECODE_CONTENT_I18N_SQL);
};
