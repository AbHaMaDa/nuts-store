import { execute, select } from '@evershop/postgres-query-builder';
import { camelCase } from '@evershop/evershop/lib/util/camelCase';
import { localizedDescription, localizedText } from '../../../lib/i18n.js';

export default {
  Category: {
    name: (category) => localizedText(category.nameI18n, category.name),
    description: (category) =>
      localizedDescription(category.descriptionI18n, category.description),
    path: async (category, _, { pool }) => {
      const categoryId = Number(category.categoryId);
      if (!Number.isInteger(categoryId)) return [];

      const result = await execute(
        pool,
        `WITH RECURSIVE category_path AS (
          SELECT category_id, parent_id, ARRAY[category_id] AS visited
          FROM category
          WHERE category_id = ${categoryId}
          UNION ALL
          SELECT c.category_id, c.parent_id, cp.visited || c.category_id
          FROM category c
          INNER JOIN category_path cp ON cp.parent_id = c.category_id
          WHERE NOT c.category_id = ANY(cp.visited)
        )
        SELECT category_id FROM category_path
        ORDER BY cardinality(visited) DESC`
      );

      const categories = await Promise.all(
        result.rows.map(async ({ category_id }) => {
          const query = select().from('category');
          query
            .leftJoin('category_description', 'des')
            .on(
              'des.category_description_category_id',
              '=',
              'category.category_id'
            );
          query.where('category.category_id', '=', category_id);
          return query.load(pool);
        })
      );

      return categories.filter(Boolean).map((row) => camelCase(row));
    }
  }
};
