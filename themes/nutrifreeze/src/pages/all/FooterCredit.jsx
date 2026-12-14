import { PoweredByEverShop } from '@components/common/PoweredByEverShop.js';
import React from 'react';

function creditField(shopSetting, key) {
  const field = shopSetting?.metafields?.find((m) => m.key === key);
  const value = field?.value;
  return typeof value === 'string' && value.trim() !== ''
    ? value.trim()
    : null;
}

/**
 * Footer bottom line, fully driven by shop metafields editable in
 * admin → Settings → Store setting:
 *  - custom.copyright metafield via themeConfig.copyRight (core behavior)
 *  - nutrifreeze.footer_credit_{text,name,url} for the developer credit
 * The credit is hidden entirely when its metafields are unset.
 */
export default function FooterCredit({ themeConfig, shopSetting }) {
  const copyRight = themeConfig?.copyRight ?? '';
  const showPoweredBy = themeConfig?.showPoweredBy === true;
  const creditText = creditField(shopSetting, 'footer_credit_text');
  const creditName = creditField(shopSetting, 'footer_credit_name');
  const creditUrl = creditField(shopSetting, 'footer_credit_url');

  return (
    <div className="page-width">
      <div className="copyright text-center text-sm text-muted-foreground">
        <span>{copyRight}</span>
        {creditName && (
          <>
            <span aria-hidden="true">{' · '}</span>
            <span>
              {creditText ? `${creditText} ` : ''}
              {creditUrl ? (
                <a
                  href={creditUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-inherit hover:text-inherit underline-offset-4 hover:underline"
                >
                  {creditName}
                </a>
              ) : (
                creditName
              )}
            </span>
          </>
        )}
        {showPoweredBy && (
          <>
            <span aria-hidden="true">{' · '}</span>
            <PoweredByEverShop
              utmSource="footer_store"
              className="underline-offset-4 hover:text-foreground hover:underline"
            />
          </>
        )}
      </div>
    </div>
  );
}

export const layout = {
  areaId: 'footerBottom',
  sortOrder: 10
};

export const query = `
  query Query {
    themeConfig {
      copyRight
      showPoweredBy
    }
    shopSetting: setting {
      metafields(namespace: "nutrifreeze") {
        key
        value
      }
    }
  }
`;
