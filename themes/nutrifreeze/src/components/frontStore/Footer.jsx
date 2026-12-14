import Area from '@components/common/Area.js';
import React from 'react';

/**
 * Theme override of the core footer. Identical layout, but the footerBottom
 * area's built-in copyright component is removed — the copyright + developer
 * credit line is rendered by the `FooterCredit` page component instead, so it
 * can read the shop metafields (footer_credit_text/name/url) that make the
 * credit editable in admin.
 */
export function Footer() {
  return (
    <footer className="footer mt-20 border-t border-border bg-muted/30 pt-14 pb-8">
      <Area
        id="footerTop"
        className="footer__top"
        isGlobal
        editableInPageBuilder
      />
      <div className="footer__middle page-width flex flex-wrap items-start justify-between gap-10">
        <Area
          id="footerMiddleLeft"
          className="footer__middle__left"
          isGlobal
          editableInPageBuilder
        />
        <Area
          id="footerMiddleCenter"
          className="footer__middle__center"
          isGlobal
          editableInPageBuilder
        />
        <Area
          id="footerMiddleRight"
          className="footer__middle__right"
          isGlobal
          editableInPageBuilder
        />
      </div>
      <Area
        id="footerBottom"
        className="footer__bottom mt-12 border-t border-border pt-6"
        isGlobal
        editableInPageBuilder
      />
    </footer>
  );
}
