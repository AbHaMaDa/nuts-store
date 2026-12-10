import { select } from '@evershop/postgres-query-builder';
import { localizedText } from '../../../lib/i18n.js';

export default {
  ListingCategory: {
    name: async (category, _, { pool }) => {
      const row = await select('name', 'name_i18n')
        .from('category_description')
        .where(
          'category_description_category_id',
          '=',
          category.categoryId
        )
        .load(pool);

      return localizedText(
        row?.name_i18n ?? category.nameI18n,
        row?.name ?? category.name
      );
    }
  }
};
