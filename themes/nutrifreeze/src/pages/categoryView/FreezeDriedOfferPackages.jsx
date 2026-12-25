import { ProductList } from '@components/frontStore/catalog/ProductList.js';
import React from 'react';

/**
 * Freeze-dried fruits page only: also lists the offer packages from the
 * "العروض والباكدجات" category (/bundles-offers) at the top of the product
 * list, before the page's own products (fruits, then the two boxes), so
 * visitors from the ads see the offers first and the single fruits right
 * after. The packages stay in their own category.
 *
 * Rendered with core's ProductList, the same component as the main list, so
 * the cards, links and add to cart (and its Meta Pixel AddToCart event)
 * behave exactly like the other cards on the page.
 *
 * The offers category is looked up by id (15) — `categories` ignores a
 * urlKey filter — and checked by urlKey, so if that category is ever
 * replaced nothing is shown rather than the wrong products.
 */
const PAGE = 'freeze-dried-fruits';
const OFFERS = 'bundles-offers';

export default function FreezeDriedOfferPackages({ category, offers }) {
  if (category?.urlKey !== PAGE || offers?.urlKey !== OFFERS) {
    return null;
  }
  const items = offers.products?.items || [];
  if (items.length === 0) {
    return null;
  }
  return (
    <div className="nf-offer-packages">
      <ProductList products={items} layout="grid" gridColumns={3} />
    </div>
  );
}

export const layout = {
  areaId: 'categoryProductsBefore',
  sortOrder: 10
};

// EverShop needs each component to declare the fragments its query uses.
// Same name as core's `Product` fragment (CategoryView), so the build merges
// them into one: these cards get the same fields as the main list, plus the
// theme's weight (`pages/all/ProductWeight.js`).
export const fragments = `
  fragment Product on Product {
    productId
    name
    sku
    variantGroupId
    price {
      regular {
        value
        text
      }
      special {
        value
        text
      }
    }
    inventory {
      isInStock
    }
    image {
      alt
      url
    }
    url
  }
`;

export const query = `
  query Query {
    category: currentCategory {
      urlKey
    }
    offers: category(id: 15) {
      urlKey
      products {
        items {
          ...Product
        }
      }
    }
  }
`;
