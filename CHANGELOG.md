# Changelog

## 0.13.1 (2026-12-02)

- **The contact form's note is a line of copy** (`Copy.astro`), so `[a link](/a/page/)` and `**bold**` in it work, as a site's own copy of the form allowed: a client's note linked its privacy policy in its own words, which 0.13.0 printed with the brackets. `privacy` still adds the standard sentence after it.

## 0.13.0 (2026-12-02)

- **A Content Security Policy on every site** (`CSP`, exported; README, "defineSite()"), through Astro's `security.csp`: Astro's hashes, the site's own files, Turnstile and Cloudflare's analytics; style attributes allowed; `blob:` workers and images for the motion library; no objects, no `<base>`, forms only to the site. Middleware leaves the editor (`/keystatic`) out of it, where Keystatic's interface was unstyled under it. Checked before release on digitalcurveball.com's build: every page loaded, scrolled through and pointed at with no violation, Turnstile loading, and the editor's sign-in styled with the middleware and unstyled without it. A site that needs another source spreads `CSP` into its own `security`.
- **`dc-qa` fails a page whose Content Security Policy refuses anything as it loads.** Its motion checks bypass the policy, since they hide text with a `<style>` of their own to measure what is behind it.
- **The contact form is here: `dc-toolkit/ContactForm.astro`** (README, "The contact form"), where each site copied it. Each field shows its error under it once the visitor has been in it and left it wrong, or tried to send (`:user-invalid`), with `aria-invalid` and `aria-describedby` kept in step and one polite announcement; the email field turns off autocorrect, capitals and spellcheck; `privacy` links the privacy policy under the note. **A site moves to it** by importing it in place of its own copy, which it deletes, passing `siteKey={TURNSTILE_SITE_KEY}` from its `src/lib/contact.ts`, its `buttonClass`, and `privacy` and `linkClass` where it has a policy, and moving the copy's styles onto the page as `:global(.contact-form …)`, with a colour for `.contact-form .error`.
- **`dc-qa` checks the first screen's images** (`src/first-screen.mjs`), at 320 and 1280px, before anything scrolls: the largest paint, if it is an image, loads eagerly with `fetchpriority="high"` (or an image on the first screen as large has it), and no image on the first screen loads lazily. Astro's `<Image>` is lazy unless given `priority` or `loading="eager"`, and the largest paint was a lazily loaded image on six pages of three sites, which Lighthouse passed. **A site with either fails QA from this version**; the four sites pass it.
- **`dc-qa` checks hover and press** (`src/press-and-hover.mjs`, once a page): every rule whose selector has `:hover` must sit inside `@media (hover: hover) and (pointer: fine)`, or inside a query asking for `(hover: none)`, where a hover kept after a tap is on purpose, since a phone keeps a tapped element hovered until the next tap elsewhere, and every button, `[role="button"]` and link drawn as one must have a press state (`:active`). Text links, disabled and hidden buttons, links around a photo and a skip link above the page are left out. **A site with a hover rule outside the query, or a button with no `:active`, fails QA from this version**: every site had both (dc-pipeline `docs/site-stack.md` has the house rule, `scale(0.97)` over about 150ms).
- **`defineSite()` puts a passive touch listener on every page**, in its head, since iOS Safari applies `:active` on a tap only when one is on the element or above it (WebKit bugs 138816 and 281755). Exported as `PRESS_LISTENER`, for a concept to write itself.
- **The spotlight, the scroll story's line and the stack restyle only what draws from their values on each frame.** A custom property set on an element is inherited by everything inside it, so each frame restyled the whole section or card. On digitalcurveball.com's `/motion/`, built both ways, with the CPU slowed four times: the spotlight under a moving mouse restyled 31 elements a frame in 5.5 ms, and now 21 in 4.1 ms; the scroll story as it scrolled, 17 in 1.72 ms, and now 8 in 1.15 ms; the stack, 0.59 ms, and now 0.49 ms. `--dc-spotlight-x`, `--dc-spotlight-y` and `--dc-spotlight-on`, `--dc-story-total` and `--dc-stack-depth` are now registered as not inheriting (`@property`), the spotlight sets its light on the section and on each card in the card's own pixels (`--dc-spotlight-left` and `--dc-spotlight-top` are gone), and the story sets its total on `.dc-story-steps`, whose `::after` is the line. A scroll story's markup must have `.dc-story-steps`, as `ScrollStory.astro` writes it.
- **The Markdown email plugin is here: `dc-toolkit/markdown-email-links`**, a Sätteri hast plugin that renders each `mailto:` link in Markdown the `EmailLink` way, so the address never appears in the HTML; the page loads `dc-toolkit/email-links` to join it. Two sites carried copies. **A site moves to it** by importing it in `astro.config.mjs` in place of its `src/lib/markdown-email-links.mjs`, which it deletes.
- **`dc-compare` serves a concept from the nearest folder above it named `concepts`**, or its own folder where there is none. A page of the set, `concepts/pages/<page>.html`, loads its fonts and images from `../`, which serving its own folder left out, so it rendered in a fallback font and every text box differed: a client's privacy page went from 11 differences to none.

## 0.12.1 (2026-11-27)

- **The scroll story's still sets each picture beside its lines** where the story is 720px wide or more, and above them where it is narrower, as before. Stacked at the story's full width, the still, which a visitor who asks for less motion sees, stood a square picture as tall as the story is wide: five of them 1200 by 1200 on a laptop, in a client's concept. The columns are on the step alone, which is `display: contents` while the story moves, so the moving layout is unchanged; `.dc-story` is a size container in the still too.

## 0.12.0 (2026-11-26)

- **Motion effects** (`dc-toolkit/motion`, README "Motion"; dc-pipeline issue #48): a runtime every effect shares (the still first, nothing until the page has loaded, reduced motion as the still, one pause control for the page, nothing drawn off-screen, a lost WebGL context handled, an effect that plays once held at its first moment until it is seen, WebGL effects only on a graphics chip and their stills where WebGL is drawn in software), `MotionToggle.astro`, and the first effects: `Gradient.astro`, a moving background in the brand's colours (#50), `ParticleLogo.astro`, the logo formed from particles (#51), `Ripple.astro`, photos that ripple under the cursor or a tap (#52), `ScrollStory.astro` with `StoryStep.astro`, a pinned scroll story (#53), kinetic type, `Scramble.astro` and `Band.astro` (#54), `Reveal.astro`, photos that open as they arrive, and `Stack.astro` with `StackCard.astro`, sections that stack like cards (#55), with `Reveal`'s `from="dither"`, which forms a photo from its own pixels (#56). Then `Count.astro` and `Spotlight.astro`, count-ups and a cursor spotlight (#57). The effects that answer a tap share `tap.js`. `MotionSwitch.astro` switches one group of effects to their stills and back, for a page that shows motion off beside it (digitalcurveball#31).
- **`dc-qa` checks motion** on a page that has it: a still without scripts and under reduced motion, each effect starting, the pause control pausing and resuming, and the text over each effect measured against its still and eight moments of its movement, a stacked card's only where no other card covers it, and a spotlight's with the light behind it (`src/motion-checks.mjs`).

- **Every page's Lighthouse scores in the QA run's summary**, performance, accessibility, SEO, best practices and blocking time, from a run that passed as from one that failed: a page near its budget is seen before it fails one (dc-pipeline #61). With them, each page's largest tasks as they ran and its long tasks as Lighthouse estimates them on a phone, with the script each was in: a baseline for a slower run, where the trace itself, several MB a page, would spend the Actions storage.

## 0.11.0 (2026-10-25)

- **Lighthouse runs once a page, and the first page twice**, where it ran three times a page. Lighthouse CI asserts the best of a page's runs, and over 41 pages of three sites, three runs a page agreed within a point everywhere except a run's first page, cold; so that page runs again as its own warm-up, whose worse score is dropped. Lighthouse takes about a third of the time: 251 seconds for a 21-page site, where it took 698. The workflow sets `numberOfRuns`, so a site's `lighthouserc.json` no longer needs it.
- **Lighthouse's reports are uploaded only when it fails**, as the artifact `lighthouse-reports`, kept 7 days. Uploaded from every run, at 15 to 27 MB a run on the larger sites, they held 2.4 GB of the account's Actions storage, of which the Free plan includes 500 MB.

## 0.10.0 (2026-10-19)

- **The QA workflow spends about half the Actions minutes.** One job, `checks`, in place of `accessibility-and-layout` and `lighthouse`, which each installed and built the site; Lighthouse still runs when the checks fail, so a run shows both. A push to `main` that merges a pull request is skipped, since its pull request was checked on the same content, and that second run was half of what a release cost across the sites. A newer run on the same branch, with the same inputs, cancels an older one. The account's 2,000 monthly minutes ran out on 2026-10-19. The check's name changes, so anything that waits for a check by name needs the new one.

## 0.9.2 (2026-10-19)

- **`dc-compare --shots` photographs each band to the whole device pixel below its bottom edge**, no longer rounding to the nearest. A last row the band only partly covers belongs to the next band too, and Chromium 156, which Playwright 1.64 brings, paints it in the next band's colour where Chromium 155 painted it in this one's, so an identical band was reported as different whenever the band below differed: the test of exactly that failed on the new browser.
- **`@astrojs/react` 7 is accepted beside 6**, as a peer. Tried on the template, 2026-10-19: no code changes (`defineSite()` calls `react()` with no options), and the build, QA, the routing check and Keystatic's editor all pass. The toolkit's own tests run on it.
- The toolkit's own lock file rebuilt: `pnpm audit` found 2 high advisories in its test dependencies, and finds none now.

## 0.9.1 (2026-10-19)

- **`heic.yml` survives a client saving again while it converts.** It works from the branch as it is when it runs, not the commit that started it, puts its commit on top of any save made meanwhile, and runs one at a time per repo. Before, a second save within the minute would have had its push refused, leaving the HEIC in place and every later build failing, since a later save adds no HEIC to start it again.

## 0.9.0 (2026-10-19)

- **`dc-qa` fails another site's link only when its server says the page is not there**, a 404 or a 410. A 403, a 429 or LinkedIn's 999, or a connection still dropped after the retries, is a site turning checkers away or a bad moment: it is listed as "could not check", in `links.unchecked` and a ⚠️ line, and fails nothing, the care reports' rule. The site's own links must all resolve, as before.
- **`.github/workflows/heic.yml`**, new: a reusable workflow that converts a HEIC or HEIF photo under `src/` to a JPEG, points the content at it and commits it. An iPhone or a Mac saves HEIC, which a site cannot build (sharp reads HEIF's AVIF only), and Keystatic's image field takes any image, so a client's upload of one failed the build and their save never appeared. A site calls it from its own workflow (the README, "Photos from an iPhone").
- **The workflows on current actions**: `actions/checkout` 7, `pnpm/action-setup` 6 and `actions/setup-node` 7, off the Node 20 runtime GitHub has deprecated.

## 0.8.1 (2026-10-19)

- **`Banner.astro`'s own rules carry no specificity** (`:where`), so a site's rule for the same property wins. Scoped, they outranked a site's `:global(.dc-banner-bar)`, one class against a class and Astro's attribute, so a site could not move the short line: one with a column stuck down its left edge needs the short line to start beside it, not over its lettering.

## 0.8.0 (2026-10-19)

- **`Banner.astro`**, new: a banner across the top of the page whose short line stays at the top of the screen once the banner has scrolled away, for a demo site's "this business is made up", which a screenshot from anywhere on the page should show too. The banner scrolls with the page as before; as its last line leaves, the short line slides down in its place, a transform, so nothing moves and there is no layout shift, with no slide for anyone who asks for reduced motion. The short line is hidden from screen readers and the keyboard, since the banner says it first, and `scroll-padding-top`, measured from it, keeps a tabbed-to link below it. Its look is the site's, through `:global(.dc-banner)` and `:global(.dc-banner-bar)`. Three demo sites each carried a banner of their own, written three ways, and all three want this.
- A comment in the link check no longer names a demo site.

## 0.7.1 (2026-10-18)

- **`dc-qa`'s link check tries a link again when the failure may be the network's**: a dropped connection ("fetch failed"), a 429 or a 5xx, up to three tries a second and then two apart, and only that link, not the run. A 404 still counts at once. A live check failed a page twice with "fetch failed" while it answered 200, and the whole run had to go again.
- **Each link is fetched once a run**, however many pages carry it: the header's and footer's links were fetched again on every page, about 28 of them on each of a ten-page site's.

## 0.7.0 (2026-10-17)

- **`parseCopy`, `plainCopy` and `telHref`** in `dc-toolkit/text`, and **`Copy.astro`**, new: a line of copy with `**bold**`, `[a label](/a/page/)` links, and the site's phone number and email address linked wherever they appear, the address through `EmailLink`. One demo site carried this as its own `src/lib/copy.ts` and `CopyLine.astro`, and a second needed it. The same parts as that copy's, with the email address added; the phone and the address are named in an options object, `parseCopy(text, { phone, email })`, where that copy took the phone alone. A site's own copy keeps working beside it, so nothing changes for a site until it switches.
- **`dc-toolkit/demo-form`**, new: a demo's form never sends; a submit shows the notice the form keeps in a `<template>`, in its live region. Two demo sites each carried the same lines in their forms' scripts, and their markup already works with this one.
- **`EmailLink`'s address may break after its @.** An address such as "hello@a-longer-business-name.example.com.au" is wider than a 320px column, and the script wrote the address as one unbreakable word. Nothing changes where an address fits.

## 0.6.1 (2026-10-13)

- `dc-compare` refuses a page that does not answer 200, the built page or the concept, rather than photographing the server's "not found" as if it were the page: a mistyped `--path` did exactly that.

## 0.6.0 (2026-10-13)

- **`dc-compare --shots` writes `review.html`** beside `index.html`: the report picturing only what needs a look, each band that differs and each page no concept drew, with a matching band a tick in its page's table. It is the one to send from a checkpoint; on one Growth port about 330 of its 2,198 pictures needed a look, and its largest checkpoint, 1,142 pictures, was refused whole as an artifact. The run's last line says how many pictures the review holds.
- **A page no concept drew is photographed whole**, one picture per width, rather than band by band: nothing needs lining up, and its pictures were most of a checkpoint's. Its band in `data.json` is "The whole page".
- **`dc-check-copy`**, new: every fragment of a client's approved copy must appear in a page, word for word, ignoring case, curly quotes and spacing; `--from`, `--to` and `--ignore` pick the copy out of the brief or the intake. Until now one site carried its own copy check. Tests in `test/copy.test.mjs`.
- **`dc-outline-text`**, new: lettering in a font as SVG paths, for a wordmark whose font may not be served, on fontkit like `dc-favicon`. Until now each site carried a copy of an opentype.js script for it, which this reproduces pixel for pixel.

## 0.5.0 (2026-10-12)

- **`dc-brand-assets`**, new: `public/favicon.ico` at 16, 32 and 48px from `public/favicon.svg`, and `src/assets/social-card.jpg` from the site's `scripts/social-card.html`, a page opened from disk so it uses the site's fonts and photos. Until now each site carried its own copy of a script for this, and the copies had begun to drift.
- **`dc-favicon`**, new: `public/favicon.svg` as one letter of the site's font, as paths, on a tile, for a brand with no mark; a variable font's axes, the tile's corner and the letter's height are options. It unpacks a WOFF2 to TTF first, since fontkit cannot make a variable instance from one.
- New dependencies `fontkit` and `wawoff2`. Tests in `test/brand.test.mjs`, with an open-licensed variable font as their fixture.

## 0.4.0 (2026-10-11)

- `dc-compare --shots` without `--concept` photographs a page no concept drew, such as one of several detail pages made from a designed pattern, into the same report, which says so. The pages a set never drew are the ones most in need of a look.

## 0.3.0 (2026-10-11)

- `dc-qa` checks **menu buttons** at every width where one shows: Enter opens the menu with `aria-expanded` saying so, Tab goes from the button into the menu, Escape closes it and puts focus back on the button, and two clicks open and close it. axe sees none of that, and an approved concept had its menu earlier in the source than its button, so Tab skipped it. It checks buttons with `aria-expanded` and `aria-controls` whose target is a `<nav>`, holds one or sits in one. A site that passed before can now fail, hence the minor version. Tests in `test/menu-buttons.test.mjs`.
- **`dc-compare --shots <dir>`**, new: each band of the page (the banner, header, each section, the footer) photographed in the build and the concept at each width, compared pixel by pixel with photos left out, and written to a report at `<dir>/index.html` that reads on a phone. It catches what moves no box: a colour, a border, a weight, a crop. Each band is put on a whole pixel before it is photographed, so identical text paints identically however far down the page it starts. Tests in `test/shots.test.mjs`, one of them end to end.
- New dependency `pixelmatch`, and `sharp` as a peer, which every site already has directly (the stack's traps).

## 0.2.0 (2026-10-07)

- `dc-qa` checks for **covered text** at every width: a line of visible text that another element paints over, such as copy under a positioned photo. Neither the overflow check nor axe sees it, and an approved concept had it. It fails only when what is on top paints there (an image, or a background inside a positioned element or other stacking context), so transparent overlays, visually hidden text, clipped wordmarks and closed `<details>` pass. A site that passed before can now fail, hence the minor version. Tests in `test/covered-text.test.mjs`, in a real browser, so the test workflow now installs Chromium.
- **`dc-compare`**, new: the side-by-side pass of a port, measured. It compares every element of every class the built page and its concept share, at each width, and lists the boxes that differ, with each box's position down the page measured from the top of its section, so a change above does not flag everything below. It reports and never fails.
- The static server both use moves out of `dc-qa` into `src/serve.mjs`, unchanged.

## 0.1.2 (2026-10-06)

- The contact route's work moves, unchanged, into `src/contact-handler.ts`, with tests of every refusal and of the one success: Origin, size, the dev path, missing bindings, the rate limit (checked first), the honeypot, an invalid form, a test secret off localhost, a token that fails or belongs to another form or site, the email reaching only the owner, and a failed send logging only its code.
- `defineSite()` keeps a site's `vite.resolve.alias` when it is a list, which it broke into an object; the site's entries come first, so they win.
- The type test also checks the package's own source and tests.
- README: the examples name the newest tag rather than 0.1.0, and "What the checks caught on the first site" is back.

## 0.1.1 (2026-10-06)

`defineSite()` is typed as Astro's `defineConfig` is, generic over locales and font providers, so a site's `astro check` accepts a font's `options` (a local font's `variants`). A type test covers it.

## 0.1.0 (2026-10-06)

The first release: `defineSite()`, `dc-qa`, `dc-check-routing`, the contact route and its rules, `robots.txt`, the CMS stand-in for previews, `EmailLink`, `isCurrentPage`, `parseBold`, and the reusable QA workflow, moved out of `dc-astro-template`.
