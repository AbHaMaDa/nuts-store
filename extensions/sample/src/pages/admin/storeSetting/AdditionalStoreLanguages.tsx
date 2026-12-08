import React from 'react';
import { ReactSelectField } from '@evershop/evershop/components/common/form/ReactSelectField.js';
import { LANGUAGES } from '@evershop/evershop/lib/locale/languages';
import { _ } from '@evershop/evershop/lib/locale/translate/_';

/**
 * Re-adds the "Additional languages" multi-select that core comments out in
 * StoreSetting.tsx. It is injected into the `storeInfoSetting` area, which
 * lives INSIDE the store-settings <Form>, so the field registers with the
 * same react-hook-form instance and submits `storeLanguages` (array) to the
 * generic saveSetting endpoint — persisted as JSON (is_json=1) exactly like
 * core intended. The default language is always enabled implicitly, so it is
 * excluded from the options.
 */

interface SettingProp {
  storeLanguage?: string;
  storeLanguages?: string[];
}

/** Display name for a locale code in a target language; `undefined` if unresolved. */
function displayName(inLocale: string, code: string): string | undefined {
  try {
    const name = new Intl.DisplayNames([inLocale], { type: 'language' }).of(
      code
    );
    // Intl echoes the input code back when it can't resolve a name — treat that
    // as "unknown" so callers can fall back to the curated English label.
    return name && name.toLowerCase() !== code.toLowerCase() ? name : undefined;
  } catch {
    return undefined;
  }
}

export default function AdditionalStoreLanguages({
  setting
}: {
  setting?: SettingProp;
}) {
  const storeLanguage = setting?.storeLanguage || 'en';
  const storeLanguages = setting?.storeLanguages || [];

  const options = React.useMemo(
    () =>
      LANGUAGES.map(({ value, text }) => {
        const english = displayName('en', value) ?? text;
        const native = displayName(value, value);
        const showNative =
          !!native && native.toLowerCase() !== english.toLowerCase();
        return {
          value,
          label: showNative ? `${english} (${native})` : english
        };
      }).sort((a, b) => a.label.localeCompare(b.label)),
    []
  );
  const additionalOptions = options.filter((o) => o.value !== storeLanguage);

  return (
    <ReactSelectField
      name="storeLanguages"
      label={_('Additional languages (storefront)')}
      isMulti
      defaultValue={storeLanguages}
      options={additionalOptions}
      helperText={_(
        'Extra languages shoppers can switch to, on top of the default language. The default is always available — you do not add it here.'
      )}
    />
  );
}

export const query = `
  query AdditionalStoreLanguages {
    setting {
      storeLanguage
      storeLanguages
    }
  }
`;

export const layout = {
  areaId: 'storeInfoSetting',
  sortOrder: 30
};
