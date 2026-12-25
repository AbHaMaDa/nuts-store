import React from 'react';
import { InputField } from '@evershop/evershop/components/common/form/InputField.js';
import { _ } from '@evershop/evershop/lib/locale/translate/_';
/**
 * Meta (Facebook) Pixel ID field. Injected into the `storeInfoSetting` area,
 * which lives inside the store-settings <Form>, so `metaPixelId` is submitted
 * to the generic saveSetting endpoint with the rest of the form. The storefront
 * reads it back through `setting { metaPixelId }` (Setting.graphql).
 */ export default function MetaPixelId({ setting }) {
    return /*#__PURE__*/ React.createElement(InputField, {
        name: "metaPixelId",
        label: _('Meta Pixel ID'),
        placeholder: "1234567890123456",
        defaultValue: setting?.metaPixelId ?? '',
        helperText: _('Found in Meta Events Manager under Data Sources → your pixel. Digits only. Leave empty to disable the pixel.'),
        validation: {
            pattern: {
                value: /^\d+$/,
                message: _('Enter a valid Meta Pixel ID (digits only).')
            }
        }
    });
}
export const query = `
  query MetaPixelId {
    setting {
      metaPixelId
    }
  }
`;
export const layout = {
    areaId: 'storeInfoSetting',
    sortOrder: 40
};
