import React, { useEffect } from 'react';
import PropTypes from 'prop-types';
export default function RtlHandler({ setting }) {
    // Direction is fixed for this theme — it must NOT follow the store's
    // default language (storeLanguage), or switching the default in admin
    // flips the whole site. `lang` still reflects the current page locale.
    const currentLocale = typeof window !== 'undefined' && window.eContext?.locale || setting?.storeLanguage || 'ar';
    useEffect(()=>{
        document.documentElement.setAttribute('dir', 'rtl');
        document.documentElement.setAttribute('lang', currentLocale);
    }, [
        currentLocale
    ]);
    return null;
}
RtlHandler.propTypes = {
    setting: PropTypes.shape({
        storeLanguage: PropTypes.string
    })
};
export const layout = {
    areaId: 'body',
    sortOrder: 1
};
export const query = `
  query Query {
    setting {
      storeLanguage
    }
  }
`;
