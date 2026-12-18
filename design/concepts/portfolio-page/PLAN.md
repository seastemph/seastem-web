# Seastem Portfolio page and CMS

**Implementation plan** · The public design and header motion are approved. The editor references show the agreed workflow. The project detail page will use the same visual system. Its exact layout still needs a visual review.

## Design references

| Surface | Reference | What to preserve |
| --- | --- | --- |
| Public page | [Desktop](references/portfolio-1440.png) · [Tablet](references/portfolio-834.png) · [Mobile](references/portfolio-390.png) | Header, copy, filter, grid, contact banner and footer |
| Animated header | [Open the approved animation in a browser](references/approved-motion.html) | The four gradients, curve geometry, speed and placement behind the filters |
| Project editor | [Desktop](references/editor-desktop.png) · [Mobile](references/editor-mobile.png) · [Without images](references/editor-no-image.png) | Short form, optional sections, upload area and live card preview |

These references stay outside the application build. The six fictional projects are visual test examples only. Start the public catalog empty and let staff choose what to publish.

## 1. Match the public page

Replace the placeholder at `/portfolio`. Keep the shared navigation and footer, local Inter font, pale blue background (#e7f4fb), and navy text (#0e3e61). Preserve the approved copy and order.

> THE WORK BEHIND THE WAVE<br>
> **OUR PORTFOLIO**<br>
> Explore the websites, brands, and campaigns we’ve created.

Place **All Projects**, **Website** and **Marketing** on the stationary navy control. All Projects starts selected. Preserve the light active tab, thin outline and soft shadow.

| Viewport width | Grid | Wave height | Offset from hero bottom |
| --- | --- | --- | --- |
| 1200 px and up | 3 columns | 181 px | 12 px |
| 700–1199 px | 2 columns | 149 px | 11 px |
| Below 700 px | 1 column | 124 px | 3 px |

**Wave fidelity.** Port the approved preview’s SVG, gradients, timing and drawing function into a Portfolio component. Use its 1900 × 365 viewBox and continuous 22-second rightward sweep. Preserve the slight differences between the layers. Keep elapsed time continuous through the end of each sweep and across filter changes. Pause offscreen and in hidden tabs. Show the initial still frame for reduced motion. Keep the wave clear of the description and behind the controls, with pointer events disabled. Leave the earlier corner waves out. Keep layout adjustments local to Portfolio.

**Cards.** Use the 1240 px maximum grid width, 28 px desktop column gaps, 36 px row gaps and 17 px card corners. Show the 3:2 cover, optional industry and year, project name, service tags, short description and **View project →**. Hide empty fields and separators. Finish with the approved **Have a project in mind?** banner, its separate layered wave, **Contact us** link to `/contact` and the existing footer.

## 2. Connect projects and filters

Save a project once. Use stable service IDs from the existing packages so pricing, billing periods and package publication never control portfolio visibility.

| Filter | A project qualifies if it includes any of these services |
| --- | --- |
| Website | Landing Page, Business Website, Booking Website |
| Marketing | Social Media Management, SEO, Email Marketing, Branding & Design |

For example, a Booking Website with SEO appears under both filters and once in All Projects. Branding alone appears under Marketing and All Projects. Show six projects initially, with **Load more projects** only when more exist. Apply filters to the entire published catalog. On return from a detail page, restore the filter, visible results and scroll position.

## 3. Build the staff workflow

Add **Portfolio** alongside **Packages** under the existing `/admin` sign-in. Keep package editing independent. Provide a projects list with search, status filters, **Add project**, edit, featured placement and ordering.

1. **Enter the basics.** Ask for a project name, short description with a 120-character counter, and at least one service. Show which filters apply. These are the only required inputs when no images or links are supplied.
2. **Add images if desired.** Choose multiple files, paste a screenshot with Ctrl+V or ⌘V, or drop files into the same gallery. Keep ordinary text paste working. Support JPG, PNG and WebP. Give per-file feedback and retain successful uploads if another fails.
3. **Pick a cover.** Use the first image initially. One click changes the cover. Preserve it by image ID through additions and reordering. Allow cover cropping independently of the full image. Offer keyboard reorder controls, replace, remove and undo. Require a description for each supplied image before publishing. Captions are optional. Without images, use the Seastem wave cover.
4. **Expand optional sections.** Project links support website, Figma, view or download PDF, social and custom links with editable labels. More details holds client, industry, year, gallery layout, overview, challenge, solution, results and testimonial. Keep both sections collapsed by default.
5. **Review and publish.** Update the card preview while typing. Save partial drafts and reopen them after sign-in. Flag missing fields next to the input and preserve edits after errors. Review the visitor page before publishing. Warn on unsaved navigation and conflicting edits.

Unpublish hides the public listing and detail page. Archive removes a project from active work and preserves it for restoration as a draft. Offer permanent deletion only from the archive, with explicit confirmation naming the project.

## 4. Show each project

Use a stable, shareable `/portfolio/:slug` page. Reuse its rendering for staff review. Present the name, service tags, project information, gallery and optional sections only where content exists. Offer Grid, Full width and Carousel galleries. Preserve image proportions and keep long email designs readable. Use the contact banner and a clear way back to the portfolio.

For branding, show logo variations and a brand guide. For email campaigns, show full-length designs. Neither needs a website address. Validate external links, use view-only Figma destinations and label PDF downloads only when the destination supports downloading. PDF delivery uses links in this release.

## 5. Store and protect content

- **Records.** Use a separate `portfolio_projects` collection in `seastem-cms` only. Store a stable ID and slug, draft, last published version, revision, timestamps, display order, archive state and media references. Editing a published project must leave its last published version and cover visible until the next publish.
- **Access.** Add Portfolio endpoints to the local Vite middleware and Netlify Functions. Reuse the existing staff session, password-change checks and same-origin write protection. Public list, detail and image reads must expose only the current published version. Update Portfolio metadata at launch and keep the editor private and excluded from indexing.
- **Recommended image storage.** Use a persistent [Netlify Blobs store](https://docs.netlify.com/build/data-and-storage/netlify-blobs/#getstore) for image files and keep only references and metadata in MongoDB. Separate development, preview and production data. Confirm storage availability and cost before enabling it.
- **Uploads.** Send each optimized image through a dedicated authenticated upload route. Keep individual payloads within [Netlify function limits](https://docs.netlify.com/build/functions/configuration/#default-values). Verify files on the server, generate card and gallery sizes and keep draft images private. Delete unused files only after checking draft, archived and published references.

## 6. Build order and release checks

| Milestone | Verify before moving on |
| --- | --- |
| Public page and motion with local examples | Compare against the approved desktop, tablet and mobile images. Check the wave at 0, 5.5, 11, 16.5 and 22 seconds and across the cycle boundary. Switching filters leaves it running smoothly. |
| Project storage and media | Verify authenticated writes, draft isolation, reload persistence, upload failures, cover changes, conflicts and removal of public access after unpublishing. |
| Editor and project details | Try a branding project without a website, a long email screenshot, a mixed Website + SEO project, multiple links and a project without images. Compare the staff preview with the public result. |
| Final review | Test 320, 390, 699, 700, 834, 1199, 1200, 1440 and 1920 px widths. Check keyboard navigation, touch, reduced motion, empty results, loading, errors and unavailable projects. Verify direct links, back navigation, lint, tests and production build. Recheck Packages and Contact. |

Review the working version against the references before release. Keep all fictional examples out of production and leave existing package and contact data untouched.
