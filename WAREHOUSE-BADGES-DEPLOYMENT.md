# Warehouse Jobz badge service update

This is the complete simulator source based on the latest available saved project, `warehousejobz-button-fix.zip`. The existing game and recruitment source are preserved.

## Deploy the project
1. Extract the ZIP.
2. Merge the included project files into your current Warehouse Jobz repository. If the live repository has changed since the December 14 saved version, **do not overwrite newer game code**; copy the additions and homepage header change instead.
3. Run `npm ci` under Node 22, then `npm run build`. The build output is `dist/`.
4. Deploy the Vite project to your normal Vercel project. The homepage header and footer link to `/warehouse-badges/`; the badge page and local images are copied from `public/warehouse-badges/` into the production build. Vercel rewrites also support the badge route without a trailing slash.
5. Submit the updated sitemap at `https://warehousejobz.com/sitemap.xml` to Search Console.

## WordPress option
If WordPress hosts the badge page instead, copy all of `wordpress/warehouse-badges-custom-html.txt` into one Custom HTML block on a Full Width or Blank Canvas page. Use slug `warehouse-badges`; the sample photos are embedded. Configure page title, description, canonical and social preview image in your SEO plugin. Admin permission for inline CSS and JS is required. Add `wordpress/header-button.html` in a header block, or add a custom navigation link called **Warehouse Badges** pointing to `https://warehousejobz.com/warehouse-badges/`. Use one canonical badge page only.

## Quote and pricing
The contact address is warehousejobz@icloud.com. The estimator prepares a prefilled mailto draft and allows copying; it never sends on its own or takes payment. The packages use base rates of $8 (10–49), $6.50 (50–99), and $5 (100+), with custom access stock quoted separately including a proposed 25% sourcing markup. Standard PVC stock is included, print-only stock is supplied by the customer, complete stock is a custom quote. Upgrades and delivery are additional. The new score-and-certification two-sided option is proposed at +$3/card; confirm actual double-sided print and labor overhead first. Verify all pricing, minimums and same-day terms before going live.

## Score and certification previews
The nine department previews use fictional workers and illustrative scores, not real employee records. An employer-approved score may be printed under the photo, with actual, verified training/certification records on the back. Consent and employer approval are required, and game scores cannot establish real-world operator certification or security access. This update has no live score lookup, verification service, credential encoding, gate activation or certification issuance. An authorized facility security administrator must review the credential stock and retain control over enrollment, access and revocation.

## Main files
- `index.html`: visible mobile-safe badge CTA in the existing header and footer link.
- `public/warehouse-badges/index.html`: service landing page, interactive front/back badge previews, pricing, quote calculator and FAQs.
- `public/warehouse-badges/assets/`: local generated illustrative badge photos and portrait details.
- `public/sitemap.xml`, `public/robots.txt`, `vercel.json`: SEO and route updates.
- `wordpress/`: standalone copy-and-paste WordPress fragment and header button.

No environment variables, Supabase secrets, payments or simulator score logic were changed.

The saved simulator source referenced ten missing homepage images. This ZIP includes original generated warehouse visuals at those paths to avoid broken background image requests; retain your live production art instead if you already have newer images.
