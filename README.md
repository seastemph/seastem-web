# Seastem website

Company website built with React, Vite, React Router, and locally bundled Inter.

## Run locally

```cmd
npm install
npm run dev
```

Open the local address printed by Vite. For a production build, run `npm run build`; use `npm run preview` to inspect that build. Run `npm run lint` for the existing Oxlint checks.

## Deploy to Netlify

The root `netlify.toml` configures Node.js 24, the `npm run build` command, and the `dist` publish directory. Deploy both the Vite build and Netlify Functions for the package catalog, portfolio, staff editors, and contact integration.

For a Git-connected deployment, commit `netlify.toml`, `public/_redirects`, and the existing `package-lock.json` alongside the source. If this project is inside a larger repository, set Netlify's base directory to the folder containing this `package.json`.

Vite copies `public/_redirects` into `dist/_redirects` for direct visits to React Router paths. A static-only upload of `dist` serves the frontend only. Use a Git-connected Netlify build or the Netlify CLI with function bundling for the complete site.

After deploying, open `/about` directly and refresh it to verify the route fallback. These settings follow [Netlify's Vite guidance](https://docs.netlify.com/build/frameworks/framework-setup-guides/vite/) and [SPA rewrite guidance](https://docs.netlify.com/manage/routing/redirects/rewrites-proxies/).

For the contact page, enable [form detection](https://docs.netlify.com/manage/forms/setup/#enable-form-detection) before deploying. Inquiries appear under `contact` and newsletter signup requests under `newsletter` in Netlify. Keep each static form in `index.html` in sync with its visible React form. With `npm run dev`, the localhost contact form can send to the sheet using the private URL in your project’s `.env`. Newsletter requests are collected separately in production.

To send verified contact inquiries to the **EMAIL INQUIRIES** Google Sheet, follow the [spreadsheet connection and verification steps](integrations/contact-inquiries/README.md). This integration needs a deployment that includes Netlify Functions.

## Package estimator and staff login

Open `/services#packages` to use the estimator. Open `/admin` to sign in with your Seastem email and password, manage package drafts, preview them, and publish. Follow the [MongoDB, staff login, and first-publication setup](integrations/package-catalog/README.md). With no database configured, `npm run dev` offers a read-only preview using the supplied Landing Page prices.

The Marketing Services tab supports monthly plans and one-time custom-quote services. Run `npm run marketing:seed` once for the intended database to add 22 editable offerings in seven unpublished groups. Monthly prices start at 0 until an admin enters positive PHP and USD prices. Review the suggested content in `/admin`, preview it, then publish each service/billing group. Seeding never replaces existing edits or publishes drafts.

## Portfolio

Sign in at `/admin` and choose **Portfolio**, or go straight to `/admin/portfolio`. Select **Add project**, enter a name and short description, and choose at least one service. Save a draft at any point. **Review project** opens the visitor view and **Publish project** makes it public. Edits to a published project stay private until **Publish changes**.

- The public listing at `/portfolio` starts empty. No data seeding is required. A project with both website and marketing services appears in both filters and once under **All Projects**.
- Choose, paste or drop JPG, PNG and WebP files. Select a thumbnail to set the cover. Under **Edit images**, adjust its crop, rearrange images, and describe each image before publishing. A project without images gets a Seastem cover.
- **Project links** accepts external destinations, including Figma and PDF links. Check viewer access in a signed-out browser. Only use **Download PDF** for links that deliver a download. Select **More details** for the gallery layout, case study text, featured placement and display order.
- **Unpublish** hides the project, its page and any images no longer used by other published projects. **Archive** also removes it from active work. Filter by **Archived** to restore it as a draft or permanently delete it.

The editor reuses the [package staff session and MongoDB settings](integrations/package-catalog/README.md). The database user needs permission to create project records and indexes. Use a separate development database for each local machine because local images live on that machine. Check the site's Netlify Blobs availability and usage allowance before publishing the first gallery.

| Environment | MongoDB collection | Image storage |
| --- | --- | --- |
| Local Vite dev server | `portfolio_projects_local` | Private, gitignored `.seastem-portfolio.local/` |
| Non-production Netlify deploys | `portfolio_projects_preview` | `portfolio-preview` Blobs store |
| Netlify production | `portfolio_projects` | `portfolio-production` Blobs store |

Images are uploaded individually. The browser resizes large files to fit the 4 MiB upload limit. The server validates each image and generates a gallery WebP and a smaller card WebP. Unsaved uploads are eligible for cleanup after seven days. Later uploads trigger cleanup. Back up the database and its corresponding image store together.

Run `node --test`, `npm run lint` and `npm run build` for local checks. The portfolio tests use isolated fixtures and a local Blobs emulator. The approved [layout and animation references](design/concepts/portfolio-page/PLAN.md) are excluded from the build.

## Organization

- `src/main.jsx` mounts the application; `src/App.jsx` provides the router.
- `src/router.jsx` owns routes and page metadata.
- `src/layouts/MainLayout.jsx` composes the navbar, route content, footer, metadata, and scroll restoration.
- `src/pages/HomePage/index.jsx` assembles the homepage from adjacent section components.
- Every other page has its own folder and `index.jsx`.
- `src/config/navigation.js` contains shared navigation and footer items.
- Component styling uses CSS Modules; `src/index.css` contains shared tokens and accessibility defaults.
- Supplied logos are bundled from `src/assets/brand/`. The original wave PNG is retained as a design reference; the animated wave artwork is defined in `src/pages/HomePage/HeroWaves.jsx` and its CSS Module.

## Current behavior

The navbar becomes a rounded floating panel after 40px of scrolling. Below 1200px it uses a keyboard-accessible disclosure menu. The footer gradient wordmark spans the full available screen width; navigation and copyright retain their centered responsive content area.

The hero responds to viewport width and height, with space reserved below its copy and discovery-call link for the artwork. Following the supplied video reference, connected navy, white, cyan, and pale-blue SVG bands roll smoothly from right to left. The slightly taller waves use coordinated 22-second passes and gentle, staggered 8–14-second swells anchored at the bottom, giving each layer ocean-like movement while keeping the wave full across the screen. Short screens and enlarged text extend the page naturally instead of clipping content.

Our Approach uses single icons in stationary navy boxes. Icons and their text fade together over 500ms, staggered by 150ms within each visible row. Its heading keeps a short downward fade. The grid uses four columns from 1024px, two from 600px, and one below 600px; each row starts independently and does not replay on scrolling back or resizing.

The homepage Package section retains its navy panel, one-time content reveal, and decorative SVG waves. “Explore Packages” opens the estimator on the Services page. The secondary link opens Contact.

Testimonials and FAQs always use normal document flow, without parallax, pinned stages, extra scroll distance, or automatic scroll corrections. Their headings, testimonial lanes, and FAQ questions fade in independently over 500ms once per homepage mount. Keyboard focus reveals the relevant section immediately.

The testimonial carousel has two screen-wide lanes: top right-to-left and bottom left-to-right, at 28px/second on desktop and 18px/second on phones. Cards are 360px/280px wide, capped for narrow screens. Two-line quote previews expand vertically over 280ms on hover or through individual Read more / Read less controls. Long quotes scroll inside the card while the sample label, attribution, and controls remain visible. The expansion cap follows available viewport height and a 22rem target, allowing enlarged controls to take the space they need. Both lanes pause during reading and resume from the same position. Keyboard entry shows the four unique cards in a still grid, retained while a keyboard-open quote is being read. Escape closes the quote and restores disclosure focus. Decorative copies do not add keyboard stops or duplicate accessible testimonials. There is no section-wide Read all button and no testimonial wave.

The compact FAQ rows keep one answer open at a time and use 280ms natural-height, opacity, and plus/minus transitions. Answers remain mounted, with closed content inert and hidden from assistive technology. Open cards, FAQ answers, and completed reveals survive resizing. One full-width decorative wave sits below the accordion, before the footer, on staggered 18/22/26/30-second loops. It occupies its own space and never covers answers.

Decorative autoplay pauses offscreen and in hidden tabs. Reduced motion shows static artwork and testimonial cards with immediate disclosures. Missing observers leave sections readable and testimonials in a static grid. All testimonial quotes and FAQ answers remain clearly marked preview content awaiting approval.

The About Us heading and introduction fade up between two SVG side waves. Each side has four gradient bands whose outlines roll independently on 14–24 second loops. The waves stay inside the side margins, pause offscreen or in hidden tabs, and use static curves when reduced motion is enabled.

Values and Digital Solutions share one animated SVG divider: pale bands on the Values side and a curved navy underside above Digital Solutions. When the process grid reaches the viewport midpoint, its four cards fade up once, starting 300ms apart. The “Why choose us” panel stays still and its “Let’s Talk” link opens /contact. On phones the cards and panel stack, and reduced motion shows the content immediately.

The About page ends with a navy “Work with Seastem” banner linking to /contact. Three cyan lines ripple in its lower-right corner and stay still with reduced motion. On narrow screens the contact button sits below the copy.

The Services hero leads into “Types of Services.” The package estimator follows its Website Services and Marketing Services rows. Older `/packages` links open the estimator. The marketing variant opens the Marketing Services row, where visitors can contact the team.

Home, About Us, Services, Portfolio, published projects and Contact use `index, follow`. The staff editors, unavailable projects, FAQs and the not-found route use `noindex, follow`. Social labels remain unlinked until official destinations are supplied.

## Before production launch

This phase is client rendered. Production hosting must serve the application for valid route requests, and should handle missing URLs with the appropriate HTTP status. The in-app not-found view alone does not set an HTTP 404. Prerendering, production redirects, final social destinations, booking integration, and the remaining page content are separate work.
