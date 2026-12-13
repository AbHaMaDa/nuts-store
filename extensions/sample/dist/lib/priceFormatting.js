import { getActiveLocale } from '@evershop/evershop/lib/locale/localeContext';
import { getStoreCurrency } from '@evershop/evershop/setting/services';
const ARABIC_INDIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';
const PERSIAN_INDIC_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
export function formatCurrency(value, currency) {
    const price = parseFloat(value);
    const activeCurrency = currency || getStoreCurrency();
    return new Intl.NumberFormat(getActiveLocale(), {
        style: 'currency',
        currency: activeCurrency,
        numberingSystem: 'latn'
    }).format(price);
}
export function toLatinDigits(value) {
    return value.replace(/[٠-٩۰-۹]/g, (digit)=>{
        const arabicIndex = ARABIC_INDIC_DIGITS.indexOf(digit);
        const index = arabicIndex >= 0 ? arabicIndex : PERSIAN_INDIC_DIGITS.indexOf(digit);
        return String(index);
    });
}
