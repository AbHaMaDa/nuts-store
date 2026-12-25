import React from 'react';

/**
 * Marks the category page with its URL key (`data-nf-category`), rendered on
 * the server so page-specific CSS in `products.scss` applies from the first
 * paint, before any JavaScript runs.
 *
 * On the freeze-dried fruits page it also orders the products:
 *  - the single fruits first, in a random order per visitor (kept for the
 *    visitor in localStorage, so the order does not jump when they come back
 *    from a product page), so no fruit is always first;
 *  - the boxes (bundles) after them, starting on a new row.
 * Only CSS `order` changes; the DOM and React's tree stay as rendered, so add
 * to cart, links and the Meta Pixel events are untouched. Skipped when the
 * shopper picked a sort order (`?ob=`), so sorting keeps working.
 */
const FREEZE_DRIED = 'freeze-dried-fruits';
const SEED_KEY = 'nf_fd_order_seed';

const isBundle = (item) =>
  Boolean(item.querySelector('a[href*="bundle"]'));

function visitorSeed() {
  try {
    let seed = Number(window.localStorage.getItem(SEED_KEY));
    if (!seed) {
      seed = Math.floor(Math.random() * 2147483646) + 1;
      window.localStorage.setItem(SEED_KEY, String(seed));
    }
    return seed;
  } catch {
    return Math.floor(Math.random() * 2147483646) + 1;
  }
}

/** Deterministic shuffle (Park–Miller generator) for a given seed. */
function shuffled(list, seed) {
  const out = [...list];
  let s = seed % 2147483647;
  const next = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(next() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export default function CategoryPageMarker({ category }) {
  const urlKey = category?.urlKey || '';

  React.useEffect(() => {
    if (urlKey !== FREEZE_DRIED) return undefined;
    const seed = visitorSeed();

    // Sorting and filtering update the list without a page load (the URL
    // changes through history.pushState and the cards re-render), so the
    // order is re-applied whenever the product list changes.
    const apply = () => {
      const marker = document.querySelector('[data-nf-category]');
      // The page's own list, not the offer packages grid shown above it
      // (FreezeDriedOfferPackages.jsx).
      const grid = [
        ...document.querySelectorAll('.category__right__column .product__grid')
      ].find((g) => !g.closest('.nf-offer-packages'));
      if (!grid) return;
      const items = [...grid.querySelectorAll(':scope > .product__list__item')];
      const sorted = Boolean(
        new URLSearchParams(window.location.search).get('ob')
      );
      if (sorted) {
        // A sort was chosen: let it decide the order.
        marker?.setAttribute('data-nf-sorted', '1');
        items.forEach((item) => {
          item.style.order = '';
          item.style.gridColumnStart = '';
        });
        return;
      }
      marker?.removeAttribute('data-nf-sorted');
      const fruits = items.filter((item) => !isBundle(item));
      const bundles = items.filter(isBundle);
      shuffled(fruits, seed).forEach((item, index) => {
        item.style.order = String(index + 1);
        item.style.gridColumnStart = '';
      });
      bundles.forEach((item, index) => {
        item.style.order = String(100 + index);
        // The first box starts a new row, so the two boxes sit together.
        item.style.gridColumnStart = index === 0 ? '1' : '';
      });
    };

    apply();
    let frame = 0;
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(apply);
    };
    // childList only: the style changes made by `apply` do not re-trigger it.
    const column = document.querySelector('.category__right__column');
    const observer = column ? new MutationObserver(schedule) : null;
    observer?.observe(column, { childList: true, subtree: true });
    window.addEventListener('popstate', schedule);
    return () => {
      cancelAnimationFrame(frame);
      observer?.disconnect();
      window.removeEventListener('popstate', schedule);
    };
  }, [urlKey]);

  return <span hidden data-nf-category={urlKey} />;
}

export const layout = {
  areaId: 'categoryPageTop',
  sortOrder: 1
};

export const query = `
  query Query {
    category: currentCategory {
      urlKey
    }
  }
`;
