import { toPrice } from '@evershop/evershop/checkout/services';
import { toLatinDigits } from '../../../lib/priceFormatting.js';
export default {
    PriceRange: {
        minText: (range)=>toLatinDigits(toPrice(range.min, true)),
        maxText: (range)=>toLatinDigits(toPrice(range.max, true))
    }
};
