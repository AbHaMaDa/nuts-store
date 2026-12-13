import { formatCurrency } from '../../../lib/priceFormatting.js';
export default {
    Price: {
        text: (rawPrice, { currency })=>formatCurrency(rawPrice, currency)
    }
};
