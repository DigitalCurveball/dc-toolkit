# dc-toolkit

The code every Digital Curveball site runs unchanged: the Astro and Cloudflare setup, the quality gate, the comparison of a port with its concept and the copy check, the brand files, the contact form's server side, `robots.txt`, a few small helpers and the QA workflow. Each site is an Astro project (static output, Keystatic for content, Cloudflare Workers for hosting) made from a private template; this package holds the parts that must be the same everywhere, so a fix reaches every site through one update instead of a copy in each.

It ships source (`.mjs`, `.ts`, `.astro`) with no build step, and is installed from a version tag:

```json
"dc-toolkit": "github:DigitalCurveball/dc-toolkit#vX.Y.Z"
```

where `vX.Y.Z` is the newest tag, the top entry in `CHANGELOG.md`.

Its peers (Astro, the Cloudflare adapter, React, Keystatic, the sitemap, Playwright, axe, sharp and Wrangler) are the site's own dependencies, at the site's versions. `astro` being a peer is also what makes Astro compile this package's files.

MIT licence.

## `defineSite()`

A site's whole `astro.config.mjs`:

```js
// @ts-check
import { fontProviders } from 'astro/config';
import { defineSite } from 'dc-toolkit';

export default defineSite({
  site: 'https://example.com',
  fonts: [/* the site's families, self-hosted */],
  contactForm: true,
  sitemap: { filter: (page) => !page.includes('/drafts/') },
});
```

It takes any Astro setting, plus two of its own: `contactForm` (off unless set) injects `/api/contact`, and `sitemap` passes options to `@astrojs/sitemap`. A site's own `integrations` come after the toolkit's, and its `vite` settings are merged with them. It is a wrapper rather than an integration because Astro 7 moves `config.adapter` into the integration list once, before any hook runs, so an integration cannot add the adapter.

What it adds, and why each is there:

- **The Cloudflare adapter, for builds only.** With the adapter present, `astro dev` runs server routes inside workerd, which has no filesystem and no CommonJS, so Keystatic's editor dies with "exports is not defined" and its local mode cannot write files. Dev runs on Node, production on workerd.
- **`react-dom/server` aliased to `react-dom/server.edge` for builds.** React 19 on Cloudflare needs the edge build, or the deployed Worker fails with "MessageChannel is not defined".
- **`cloudflare:workers` aliased to a stand-in under `astro dev`.** Server routes read bindings from that module, which only exists inside workerd. The stand-in has no bindings, so a route that needs one takes a dev path, as the contact route does by printing the message.
- **`session: false`.** Nothing uses Astro sessions, and with them on the adapter adds a `SESSION` KV binding with no ID, which `wrangler preview` refuses, so every branch preview fails to deploy.
- **The CMS left out of branch previews.** Keystatic Cloud reads and saves `main` from any deployment, so a preview's editor would show `main`'s content and could commit fields `main`'s schema rejects. Workers Builds sets `WORKERS_CI_BRANCH`; when it is set and not `main`, React and Keystatic are left out and a stand-in answers `/keystatic`. The stand-in also keeps a Worker script in the build: without one the adapter emits a static-only deployment, and Wrangler refuses `assets.run_worker_first` when there is no script to run first. `main` must match the production branch in Cloudflare's build settings.
- **A Content Security Policy on every page** (`CSP`, exported), through Astro's `security.csp`: each prerendered page carries a `<meta>` with the hashes of the scripts and styles Astro emitted for it, a page rendered on demand gets the same as a header, and nothing else runs but the site's own files, Turnstile and Cloudflare's analytics beacon. Style attributes are allowed, since components set custom properties in them and a style attribute can't run code; workers and images may be `blob:` URLs, which the motion library makes; no objects, no `<base>`, and forms post only to the site. Framing stays the zone's `X-Frame-Options`, which a `<meta>` can't set. The editor is left out (`src/routes/editor-csp.ts`, middleware on `main`'s builds): Keystatic's interface adds its styles as it runs and loads a Google font, and was unstyled under the policy; it is behind Keystatic Cloud's sign-in and shows visitors nothing. Astro's CSP doesn't run under `astro dev`, so check it in a build. Every build warns twice, as it should: Shiki's inline styles, which the style-attribute allowance covers, and `style-src`'s `'self'` not reaching `style-src-attr`, which is the intent (Astro refuses `'self'` there). `dc-qa` fails a page whose policy refuses anything as it loads. A site that needs another source passes `security: { csp: { ...CSP, … } }` to `defineSite()`.
- **A touch listener on every page**, passive and doing nothing, injected into each page's head. iOS Safari applies `:active` on a tap only when a touch listener is on the element or above it ([WebKit 138816](https://bugs.webkit.org/show_bug.cgi?id=138816), [281755](https://bugs.webkit.org/show_bug.cgi?id=281755)), so without it a button's press state never shows on an iPhone. A concept, which has no Astro, writes the same line itself: `PRESS_LISTENER`, exported.
- **The sitemap and `robots.txt`** (below).

What stays in each site: `site`, fonts, Markdown settings and its own integrations; `wrangler.jsonc`, including `assets.run_worker_first`, which lists `/api/contact` only when `contactForm` is on; `lighthouserc.json`; and everything with a look.

## The checks

`dc-qa` runs axe-core (WCAG 2 A and AA), a horizontal-overflow check, a covered-text check and a menu-button check at 320, 400, 768 and 1280px, plus link, heading-order, meta, Content Security Policy, and press and hover checks once per page, and a first-screen check at the narrowest and widest. On a page with a motion effect it also checks, once, the still without scripts and under reduced motion, that each effect starts, the pause control, and the contrast of the text over each effect at its still and across its movement, which axe can't measure in a canvas ([Motion](#motion)). axe runs at the narrowest and widest widths only; the middle two rarely differ and each scan costs a second or two. The QA workflow then runs Lighthouse against the budgets in the site's `lighthouserc.json` (performance 95, accessibility 100, SEO 95), once a page and the first page twice, because Lighthouse CI asserts the best of a page's runs and only a run's first page, cold, ever scored apart from itself (the workflow's comments have the measurements). Every page's scores and blocking time go into the run's summary, and its log, from every run, with its largest tasks as they ran and its long tasks as Lighthouse estimates them on a phone, each with its script: a page near its budget is seen before it fails, and a slower run has a baseline to compare with; the reports themselves are kept, for 7 days, only from a run whose Lighthouse failed.

| When | Target | How |
|---|---|---|
| Before porting a concept | The approved concept in `public/concepts/` | Actions tab, "Run workflow", target `concept`; or locally, `pnpm exec dc-qa --dir public/concepts --path /<file>.html` |
| Every push to `main`, and every pull request, touching design, dependencies or the runtime | The build, served inside the runner | automatic |
| Locally, before pushing | The build | `pnpm build && pnpm qa` |
| After launch | The live public site | `pnpm exec dc-qa --url https://… --external` |
| Every month on a care plan, and once at launch | The live public site | a scheduled workflow runs this package, at the version the template uses, with `--json <file>`, which also writes the results as data for the report |

Running it against the concept **before** porting gives a baseline. The port should equal or beat it, and a concept usually carries a few failures of its own, which is much better found before rebuilding it than after.

Local runs need browser system libraries once, which a WSL machine lacks: `sudo npx playwright install-deps chromium`, from a real terminal.

**A red run never blocks a deploy.** Cloudflare builds from `main` independently, which is deliberate: a client's CMS save must always reach the site. What a red run blocks is the launch checklist, which is a human step.

**Path filters matter.** Keystatic commits on every save, and content cannot change contrast or layout. Running a browser on each save would spend both GitHub's Actions minutes and Cloudflare's build minutes for nothing.

Bare `href="#"` links are counted, not failed: they are expected until launch. External links are only checked with `--external`, so a flaky third party cannot turn a design check red. Each link is fetched once a run, however many pages carry it, and a failure that may be the network's, a dropped connection, a 429 or a 5xx, is tried twice more, a second and then two apart, before it counts; a 404 counts at once (from 0.7.1). Another site's link fails only when its server says the page is not there, a 404 or a 410; anything else that outlasts the retries, such as a 403, a 429 or LinkedIn's 999, is listed as "could not check", the care reports' rule, and fails nothing. The site's own links must all resolve (from 0.9.0).

**Every page must be listed.** The gate checks the paths in the site's `package.json` `qa` script (`"qa": "dc-qa --dir dist/client --path /,/about/,/contact/"`), the QA workflow hands the same paths to Lighthouse, and `dc-check-routing` reads them too, so a new page means one edit there. Unlisted pages are never checked, and nothing warns you.

### The routing check

`pnpm check:routing` (`"check:routing": "dc-check-routing"`) builds the site, runs the built Worker under `wrangler dev` with every call to it logged, and requests each page, a made-up URL and the CMS, both as a browser page load and as a bot. It fails unless pages and made-up URLs are answered by the static asset layer without the Worker, and the paths in `run_worker_first` always reach it. It also asks `wrangler deploy --dry-run` whether the deploy config would be accepted. It leaves `dist/` holding the build it checked, so after `--branch preview`, run `pnpm build` before `pnpm qa` or comparing output: a preview build has no CMS.

| When | How |
|---|---|
| After changing `wrangler.jsonc`'s `assets`, adding a server route, or updating the Cloudflare adapter | `pnpm check:routing`, then `pnpm check:routing --branch preview` |
| Before launch | Both, once more |

Run both forms: a branch build leaves the CMS out, and differs enough to fail on its own. It is not in CI: it needs two builds and a local Workers runtime per run, and routing changes are rare and deliberate.

It refuses to start while any `workerd` process is running. Killing a `wrangler dev` wrapper leaves `wrangler` alive, watching the build folder and holding the port; the next run then answers from an old server against rebuilt files, and everything 404s. That once produced a false "not_found_handling breaks asset serving". Stop the process tree: `workerd`'s parent is `wrangler`, which `ps` names "MainThread".

### What the checks caught on the first site, within a day

Both will recur, so check them early rather than waiting for the gate.

**No canonical URL and no Open Graph tags at all.** Every link shared with the client, or posted anywhere, would have been a bare URL with no title card. That is why the meta check exists, why a site needs `site` set in `astro.config.mjs`, and why it needs a social card image.

**A Google Fonts `<link>` cost about 2,040ms of render-blocking**, holding performance at 91 and first contentful paint at 2.8s, because text cannot paint until a third party responds. Self-hosting through Astro's `fonts` config fixed it: performance 98 to 99, first contentful paint 0.8s, layout shift 0, and no requests to Google from visitors' browsers at all.

### What axe does not catch

A careful manual pass on one site found three contrast failures where axe reported two: it does not evaluate `::placeholder` text. The gate is a floor, not a ceiling. Translucent text, placeholders and disabled states still need eyes on them.

Nor does axe see **text another element paints over**, and neither does the overflow check: an approved concept passed both with its hero photo covering the ends of the intro's lines from 800 to 1440px, because the photo's box was positioned (for its absolutely placed image) and the copy beside it was not. So `dc-qa` asks, at three points along each line of visible text, what is on top (`src/covered-text.mjs`). It fails only when that thing paints there: an image, or a background inside a positioned element or another stacking context. An ordinary block's background is painted beneath all text, so a block pulled up by a negative margin passes, as do transparent overlays (a stretched link), visually hidden text, a wordmark clipped by its box and the answer in a closed `<details>`. Each line is scrolled to the middle of the viewport first, where a sticky header is not in the way.

Nor does axe, or Lighthouse's pass, see **a photo that opens the page loading last**. Astro's `<Image>` is lazy unless it is given `priority` (eager, with `fetchpriority="high"`) or `loading="eager"`, so an opening photo waits for layout before it is even fetched: on 2026-11-28 the largest paint was a lazily loaded image on six pages of three sites, and Lighthouse, which only lowers the score for it, passed them all. So at 320 and 1280px, as soon as the page has loaded, `dc-qa` reads the largest contentful paint (`src/first-screen.mjs`): if it is an image, it must load eagerly with `fetchpriority="high"`, or an image on the first screen as large must have it, since of equal images, a row of cards, whichever paints first is the largest; and no image on the first screen may load lazily. A site's components take `load` for it (dc-pipeline `docs/site-stack.md`, "Images").

Nor does axe see **a hover that stays on after a tap, or a button that doesn't answer a press**. A phone applies `:hover` on a tap and keeps it until the next tap somewhere else, so a hover rule a mouse doesn't gate leaves a button dark, or a card lifted, after it is tapped; and a button with no `:active` state answers only when the finger lifts. Every site had both (2026-11-27): 36 hover rules outside the query across four sites and 16 in a client's concepts, and no press state on any button. So `dc-qa` reads the page's own style sheets (`src/press-and-hover.mjs`): every rule whose selector has `:hover` must sit inside `@media (hover: hover) and (pointer: fine)`, or inside a query asking for `(hover: none)`, where a hover that stays on after a tap is written for a touch screen on purpose (digitalcurveball.com's drawings, which rise on a tap), and every button, `[role="button"]`, and link drawn as one (a box of its own with a background, or a border all round, and no photo inside) must match a rule with `:active`. Text links, disabled and hidden buttons, links around a photo and a skip link waiting above the page are left out. The house press is `transform: scale(0.97)` over about 150ms (dc-pipeline `docs/site-stack.md`); the check asks only that there is one. On an iPhone it shows only with a touch listener on the page, which `defineSite()` adds.

Nor does axe see whether **a Menu button's menu can be used from the keyboard**. It checks the button's name and its `aria-expanded`, and an approved concept passed with its menu earlier in the source than the button, moved below the header by CSS `order`: a keyboard user who opened it tabbed straight past it into the page. So at each width where a Menu button shows, `dc-qa` presses it (`src/menu-buttons.mjs`): Enter must open the menu with `aria-expanded` saying so, Tab must go from the button into it, Escape must close it and put focus back on the button, and two clicks must open and close it. It checks buttons with `aria-expanded` and `aria-controls` whose target is a `<nav>`, holds one or sits in one; a disclosure that isn't a menu, such as a question and its answer, is left alone, since nobody expects Escape to close one.

### Comparing a port with its concept

`dc-compare` is the side-by-side pass of a port, measured rather than eyeballed. After a build:

```sh
pnpm exec dc-compare --concept public/concepts/<file>.html            # the home page
pnpm exec dc-compare --concept public/concepts/pages/about.html --path /about/
```

It loads both at 320, 400, 640, 768, 1024, 1280 and 1440px (`--widths` takes the concept's own breakpoints too) and compares every element of every class the two pages share, in document order: a port lifts the concept's CSS as it stands, so the class names match and nothing needs listing. A box's x, width and height are compared as they are, and its position down the page from the top of its section, so a change above does not flag everything below. It lists classes found in only one page, which is how a missing part shows, and an element shown in one and hidden in the other. Differences within a pixel are ignored (`--tolerance`).

It reports and never fails: a change made to the concept on purpose shows in it for good. On the first port it was run on, every box matched except the three changes made deliberately, which also confirmed the self-hosted fonts set text at the concept's widths.

**The pictures**, with `--shots <dir>`, catch what moves no box: a colour, a border, a shadow, a weight, a crop. Each band of both pages is photographed at each width and compared pixel by pixel ([pixelmatch](https://github.com/mapbox/pixelmatch)). A band is a child of `<body>` or `<main>`: the banner, the header, each section, the footer. The bands tile the page, so nothing goes uncompared, and comparing band by band keeps a difference where it is, as the boxes do.

```sh
pnpm exec dc-compare --concept public/concepts/pages/about.html --path /about/ --widths 320,400,768,1024,1280,1440 --shots /tmp/port-check
pnpm exec dc-compare --path /services/second-service/ --widths 320,400,768,1024,1280,1440 --shots /tmp/port-check   # no concept drew it
```

The folder goes outside the repo: the pictures are for looking at, not for committing.

- **The report** is `<dir>/index.html`, and covers every page compared into that folder, in the order first run, so a checkpoint's pages run one after another make one report. A table of bands against widths comes first; then each width's bands stacked in page order, so they read as the whole page, with the concept and a difference picture under any band that differs. It is written to be read on a phone, and to the rules of a page published as an artifact on claude.ai (strip the outer `<html>`, `<head>` and `<body>` tags to publish it), so a checkpoint can be looked at away from the desk.
- **The review**, `<dir>/review.html` beside it, is the one to send. It pictures only what needs a look: each band that differs, with the concept, the build and the difference, and each page no concept drew. A band that matches is a tick in its page's table, with no picture, so a checkpoint where everything matches is a few tables. On one Growth port, about 330 of its 2,198 pictures needed a look; the rest were matching bands. The run's last line says how many pictures it holds.
- **Photos are left out of the count**, and shown pale blue in the difference. The concept loads a photo library's JPEGs and the build serves its own resized copies, so every photo would differ a little everywhere. They stay in the pictures, for their crops to be looked at.
- **Each band is put on a whole pixel first.** Chrome puts each line of text on a whole pixel counted from where it falls, so a band starting a fraction of a pixel lower in one page painted identical lines a pixel apart, one line in two. Before each band is photographed, the page is moved down by less than a pixel, until the band's top is on a whole CSS pixel (a whole device pixel was not enough at 2x).
- Below 1024px the pictures are taken at twice the pixels, so they are sharp on a phone's screen. Lazy photos are loaded first, so none is blank.
- **A page no concept drew**, such as one of several detail pages made from a designed pattern, is photographed whole, one picture per width: `--shots` without `--concept`. It goes into the same report and the review, which say so, with nothing to compare.
- Band pairs are found in page order by tag, classes and label, then by tag and classes, then by tag alone, so a section whose classes changed is still compared with its counterpart; one in only one page is listed as New or Gone.

### The copy check

On Presence and Practice the client supplies the words, so a dropped word or a lost comma is a defect, and on a long page the eye misses it. `dc-check-copy` checks that every fragment of the approved copy appears in a page, word for word: run it on the concept before the port and on the build after it.

```sh
pnpm exec dc-check-copy --copy brief/design-brief.md --from "### Approved copy" --to "### The facts" dist/client/index.html
pnpm exec dc-check-copy --copy intake/responses.md --from "**The top**" --to "20. Do you have" --ignore '^(Button|Under it): ' public/concepts/concept-a.html
```

`--from` and `--to` are the lines that start and end the copy in the file. Headings, blank lines and lines that are only a bold label are not copy; `--ignore` removes a pattern from each line first, such as the label a line of copy is written under, and a line it empties is skipped. Each line is split at the end of each sentence and at each colon, since layout may set the pieces apart, and each piece must appear in the page's text, ignoring case, curly quotes and spacing. A missing piece is listed, and the exit code is 1. It is for the port, never CI: once the site is live, the copy is the client's to change. On the first port it was run on, it found all 88 fragments of the owner's copy, in the concept and in the build. Tests in `test/copy.test.mjs`.

## The QA workflow

`.github/workflows/qa.yml` here is a reusable workflow. A site's own `.github/workflows/qa.yml` keeps the triggers and calls it:

```yaml
on:
  push:
    branches: [main]
    paths: [/* design, dependency and runtime files */]
  pull_request:
    paths: [/* the same */]
  workflow_dispatch:
    inputs:
      target: { type: choice, default: build, options: [build, concept] }
      concept_file: { type: string, default: index.html }

jobs:
  qa:
    uses: DigitalCurveball/dc-toolkit/.github/workflows/qa.yml@vX.Y.Z   # the same tag as the dependency
    with:
      target: ${{ inputs.target || 'build' }}
      concept_file: ${{ inputs.concept_file || 'index.html' }}
```

Its inputs: `target` (`build` or `concept`), `concept_dir` (default `public/concepts`) and `concept_file` (default `index.html`).

One job, `checks`, installs and builds the site once, runs `pnpm qa`, then Lighthouse, which runs even when the checks failed, so a run shows both. It skips a push to `main` that merges a pull request, since the pull request was checked on the same content, and a newer run on the same branch with the same inputs cancels an older one. Actions minutes ran out on 2026-10-19 with two jobs each building the site and every merge checked twice (from 0.10.0).

## Photos from an iPhone

An iPhone or a Mac saves photos as HEIC, which a site cannot build (sharp reads HEIF's AVIF only), and Keystatic's image field takes any image, with no setting to refuse one. So a client's HEIC upload would fail the build, and their save would never appear. `.github/workflows/heic.yml` converts it on the way in: each HEIC or HEIF file under `src/` becomes a JPEG beside it, the content that names it is pointed at the JPEG, and the change is committed, which deploys a minute after the failed build it replaces. A site calls it from its own `.github/workflows/heic.yml`, which Renovate moves with the package (from 0.9.0):

```yaml
name: HEIC to JPEG
on:
  push:
    branches: [main]
    paths: ['src/**/*.heic', 'src/**/*.HEIC', 'src/**/*.heif', 'src/**/*.HEIF']
jobs:
  convert:
    permissions:
      contents: write
    uses: DigitalCurveball/dc-toolkit/.github/workflows/heic.yml@vX.Y.Z
```

## The contact form

A form that sends each message to the owner's inbox through a route on the site's own Worker, `/api/contact`, and Cloudflare Email Service. No other company receives the message, nothing is stored on the site, and no form account is needed per site. The route, its rules and the form are here: `dc-toolkit/ContactForm.astro`, structure only, which a site styles from outside with `:global()` and passes its button class, its Turnstile site key (`siteKey`, from its `src/lib/contact.ts`), and, where it has a privacy policy, `privacy` with its address, which links it under the note (Australian Privacy Principle 5). A field left empty, or an email address that can't be one, shows its error under it once the visitor has been in it and left it, or tried to send (`:user-invalid`), with `aria-invalid` and `aria-describedby` kept in step and the error said once from a polite region, as Chrome's Modern Web Guidance has it; the browser's own check still stops the send and moves focus to the first field to fix. The email field turns off autocorrect, capitals and spellcheck. Each site copied the form until 2026-11-28; a site moves to this one by importing it, passing `siteKey`, and moving its form styles onto the page with `:global(.contact-form …)`, the error's colour among them (`.contact-form .error`).

| Part | Where |
|---|---|
| The route | `src/routes/contact.ts`, injected by `defineSite({ contactForm: true })`; its work is `src/contact-handler.ts`, which `test/contact-route.test.ts` runs through every refusal |
| The rules the form and route share | `src/contact.ts`, exported as `dc-toolkit/contact` |
| The form | `src/ContactForm.astro`, exported as `dc-toolkit/ContactForm.astro` |
| The site key | the site's `src/lib/contact.ts`, passed to the form as `siteKey` |
| Routing and bindings | the site's `wrangler.jsonc`: `run_worker_first`, and the bindings block |

### How a message travels

1. The page is prerendered like every other. Without JavaScript the form is hidden and a line points to the email address, because the bot check needs scripts.
2. When the visitor first touches the form, Cloudflare Turnstile loads. Nothing contacts Turnstile before then.
3. On Send, Turnstile runs and issues a token, good for one message and five minutes. The script posts the form to `/api/contact` in the background, so a refusal keeps what was typed.
4. The route checks the request (below), then emails the owner, with the visitor's address as Reply-To. The owner presses Reply to answer.
5. The form is replaced by the "sent" text.

Under `astro dev` there is no Worker, so the route checks the form and prints the email to the terminal instead of sending it.

### What stops abuse

Everything the page checks, the route checks again: anything can post to `/api/contact` without the page.

| Threat | Defence |
|---|---|
| Using the form to email other people | The `send_email` binding is pinned to the owner's verified inbox (`destination_address`) and to one sender, so even a bug in the route cannot email anyone else. The route never sends to the address the visitor typed |
| Header injection (smuggling `Bcc:` or a second address in) | Name and email reject control characters and line breaks; the email must be one address with no commas, spaces, angle brackets or quotes. The subject is fixed text plus the name. The email is plain text, so nothing typed renders as HTML |
| Posts from other sites, or with no Origin | Astro's `security.checkOrigin` refuses cross-site form posts; the route also refuses any request whose `Origin` is missing or not this site |
| Huge requests | Anything over 32 KB is refused before it is read |
| Automated spam | Turnstile, verified server-side: the token must pass Cloudflare's check, be issued for this form's action, and on this hostname. A token works once |
| A bot that gets past Turnstile | The honeypot, a field only bots fill: the route tells it "sent" and sends nothing |
| Floods from one visitor | Three messages a minute per IP address, through the Workers rate-limiting binding, checked before any other work |
| A test key left in production | Cloudflare's test secrets pass every token, so the route accepts one only on localhost and refuses every message elsewhere |
| Leaking what visitors wrote | Logs carry outcome codes only, never the message. "Email preview" is turned off for the sending domain (below) |

None of it depends on this code being secret: the binding's limits, Turnstile and the rate limit are enforced by Cloudflare, and every secret is per site, in Cloudflare. **What none of it stops:** a person typing spam by hand, or a paid service solving Turnstile. The rate limit caps either, and the worst case is unwanted email in the owner's inbox. The form goes live only on Workers Paid, where a flood costs requests, not the whole account's daily allowance.

### Going live

Before or at launch. Where the client's DNS will be in the Cloudflare account, after it has moved; where it stays with the client, it never is, and the form sends from the sending subdomain of the account's own domain instead (dc-pipeline `docs/launch.md`, step 6).

In Cloudflare:

1. **Workers Paid** for the account, if it is not already. Email Sending is not on Workers Free.
2. **Onboard `forms.<domain>`** under Compute → Email Service → Email Sending → Onboard Domain, in the dashboard: only where the domain's DNS is in the account. A subdomain, never the root domain: onboarding writes a DMARC record, and the root domain's belongs to the email provider. Its records then sit under `forms.` only (`_dmarc.forms.`, `cf-bounce.forms.`); check the root's are untouched. Then turn off **Email preview** in that domain's settings, so Cloudflare keeps no copy of messages. Where the DNS stays the client's, skip this step: the sender is `<slug>@forms.<the account's domain>`, already onboarded.
3. **The Turnstile widget, its secret and the owner's inbox**: dc-pipeline's `bin/cf-site.sh form <slug> <inbox>`, from the site's repo. It makes the widget, Managed, with the domain and the workers.dev draft address as hostnames; writes its site key into `src/lib/contact.ts`; puts its secret on the Worker's runtime secrets as `TURNSTILE_SECRET_KEY`, never printed; adds the inbox as an Email Routing destination, which Cloudflare emails a link to click; and fails if the Worker has no `TURNSTILE_SECRET_KEY` at the end. By hand, the secret goes under the Worker's Settings → **Runtime** variables and secrets, the section at the top, as a **Secret**: not the Variables and Secrets section further down, under Build, which only the build sees, where it leaves the form answering "unavailable" (2026-12-01); and the inbox under Email Routing → **Destination Addresses**, never Email Routing's Onboard Domain, which takes the domain's MX records from its email provider.

In the site's repo:

4. `astro.config.mjs` has `contactForm: true`, and `wrangler.jsonc` lists `/api/contact` in `run_worker_first` and has the bindings block: the owner's inbox (in both `destination_address` and `CONTACT_TO`: if they differ, every send is refused), the sender, and a rate-limit `namespace_id` no other Worker in the account uses.
5. `pnpm check:routing`, push, then send a real message from the draft and reply to it: it should arrive from "Website contact form" at the sender, and Reply should go to the person who wrote.

Branch previews get none of the bindings (the adapter writes their `previews` block itself), so a preview's form answers "unavailable".

### Testing locally

The built Worker can run with the bindings simulated, so nothing is sent. With a real site key in the site's `src/lib/contact.ts`, set it back to `TEST_SITE_KEY` for the test build: a real key fails on localhost. Copy `dist/server/wrangler.json` with the bindings block added and `"vars": { "CONTACT_TO": "…", "CONTACT_FROM": "…", "TURNSTILE_SECRET_KEY": "1x0000000000000000000000000000000AA" }` (Cloudflare's always-pass test secret; `2x…AA` always fails), run `wrangler dev --config` on the copy, and post with an `Origin` header matching the local address. The simulated send is listed, Reply-To included, at `/cdn-cgi/local/explorer/api/local/email/sending`. The simulator refuses a message without `to`, which is why the route always passes `CONTACT_TO`. Stop the whole process tree afterwards and check `pgrep -x workerd` prints nothing (The routing check, above).

## `robots.txt`

A route, prerendered like a page, rather than a file in `public/`, so its Sitemap line is built from the site's `site` and stays right when `site` changes at launch. It allows everything, then asks 32 AI-training crawlers to stay out, with the list Cloudflare's managed robots.txt carried on 2026-10-03. Cloudflare's managed file is switched off on every site's zone, because its Content-Signal line fails Lighthouse's robots.txt audit, which held every live page's SEO score at 92. Unlike the managed file, this list does not update itself: compare it with Cloudflare's now and then, and release the change here so every site gets it.

## The helpers

- `dc-toolkit/EmailLink.astro`: an email link harvesters can't lift from the HTML. Neither `name@domain` nor `mailto:` is written into the page; the two halves sit in separate attributes and a script joins them in the browser. Without JavaScript it reads "info [at] example.com". Unstyled: a parent styles it with `:global(a)`. The address may break after its @, so a long one fits a phone's column (from 0.7.0).
- `dc-toolkit/email-links`: that script on its own, for pages whose Markdown renders addresses the same way.
- `dc-toolkit/markdown-email-links`: the Sätteri plugin that renders Markdown's `mailto:` links that way, for `astro.config.mjs`'s `markdown: { processor: satteri({ hastPlugins: [emailLinks] }) }`, with `@astrojs/markdown-satteri` a direct dependency of the site.
- `dc-toolkit/paths`: `isCurrentPage(href, pathname)`, for `aria-current` on the current menu link.
- `dc-toolkit/text`: `parseBold(text)`, which splits `**bold**` in content into parts a component renders as `<b>`, instead of storing HTML.
- `dc-toolkit/text`: `parseCopy(text, { phone, email })`, a line of copy as an owner writes it in the CMS, split into parts: `**bold**`, `[a label](/a/page/)` for a link, and the site's phone number and email address, each a link wherever the text has it. `plainCopy(text)` is the same line without its marks, and `telHref(phone)` the `tel:` link for a number as an Australian owner writes it. From 0.7.0; a demo site carried it first.
- `dc-toolkit/Copy.astro`: `<Copy text={line} phone={site.phone} email={site.email} />` renders `parseCopy`'s parts inline, the address through `EmailLink`, inside the page's own `<p>` or `<li>`. A parent styles its links with `:global(a)`.
- `dc-toolkit/Banner.astro`: `<Banner label="About this demo" text={line} short={few words} link={{ href, label }} />`, a banner across the top of the page whose short line stays at the top of the screen once the banner has scrolled away, for a demo site's "this business is made up", which a screenshot from anywhere on the page should show too. The banner scrolls with the page as before; as its last line leaves, the short line slides down in its place, a transform, so nothing moves. The short line is hidden from screen readers and the keyboard, since the banner says it first, and a link tabbed to stops below it. Its look is the site's: a parent styles it with `:global(.dc-banner)` and `:global(.dc-banner-bar)`; the file's comment says what to give each. Its own rules carry no specificity, so a site's rule wins, such as a `left` that starts the short line beside something stuck down one edge (from 0.8.1). From 0.8.0; one demo carried it first.
- `dc-toolkit/demo-form`: for a demo site's form, which never sends. Imported from the form's `<script>`, it stops every `form[data-demo]` from submitting and copies the notice in the form's `<template>` into its live region, `role="status"`; the file's comment has the markup. From 0.7.0; two demos carried it first.

## Motion

Effects that move, built to the gate: dc-pipeline's `docs/motion.md` holds the bar they meet and the plan (its issue #48). Released together as the first set in 0.12.0 (2026-11-26); a new effect goes into the toolkit, never into one site.

- **The runtime**, `dc-toolkit/motion` (`src/motion/runtime.js`), does what every effect needs, once. The still comes first, and is what shows without scripts. Nothing starts until the page has loaded, the browser is idle and the effect is near the screen, so its code costs the first paint nothing. Under reduced motion the still stays and no effect is fetched. One pause control serves the page (WCAG 2.2.2) and is remembered from page to page. Nothing draws off-screen or in a hidden tab, and a lost WebGL context shows the still until it returns. **WebGL effects run only on a graphics chip**: where the browser draws WebGL in software (SwiftShader, llvmpipe: a machine with no working GPU, and every lab test, CI's Lighthouse and PageSpeed Insights among them), they show their stills, since starting WebGL there is a long task however little is drawn (dc-pipeline #61). So Lighthouse scores a page's stills, and a phone checks the movement. `dc-qa`'s motion checks ask for the frames anyway (`window.dcMotionSoftware = true`), to measure the text over them. An effect that plays once holds its first moment until half of it is on the screen, so it isn't over before anyone sees it, and an effect can tell whether it was on the screen when the page opened. It is 2.3 KB gzipped. The file's comment has the markup and an effect's interface; `window.dcMotion` lists the effects and their states, pauses them and draws any moment, for the checks.
- **Plain JavaScript with no build**, so a concept runs the same files as the site: copy `src/motion/` beside the concepts (`cp -r node_modules/dc-toolkit/src/motion public/concepts/motion`), link `motion/motion.css`, and write the markup in the runtime's comment, with the effect's still from its `still()`.
- **`dc-toolkit/motion/MotionToggle.astro`**: `<MotionToggle />`, the page's pause control, a button hidden until a looping effect runs. Its look is the site's: `:global(.dc-motion-toggle)`, its paused state `[aria-pressed='true']`, and a press state, which `dc-qa` asks of every button. Put it where it is seen with the motion.
- **`dc-toolkit/motion/MotionSwitch.astro`**: `<MotionSwitch for="hero">Moving background</MotionSwitch>`, an on/off switch for one group of effects, for a page that shows motion off beside it, as digitalcurveball.com's showcase does: off, every effect in the element it names (its own, and those inside it) shows its still, as the editor's off does, in the state `off`; on again, each plays as if just scrolled to. Not remembered, and hidden without scripts and under reduced motion. A client's site doesn't need one, since its editor has the off, and it is not the pause control, which a looping effect still needs. Its look is the site's: `:global(.dc-motion-switch)`, and its state `[aria-checked='false']`.
- **`dc-toolkit/motion/Gradient.astro`**: `<Gradient as="section" colors={[ground, ...colours]} enabled={…}>…</Gradient>`, a moving background in the brand's colours (dc-pipeline #50). Soft fields of up to four colours drift over the ground through slowly warped space and lean toward a mouse or pen. Its still is the same fields as CSS gradients, which its first frame draws exactly, so the fade between them is barely seen. Options: `speed` (1), `pointer` (0.5; 0 ignores it), `grain` (0.03, a static texture against banding). 2.5 KB gzipped.
- **`dc-toolkit/motion/ParticleLogo.astro`**: `<ParticleLogo as="figure" enabled={…}><img src={logo.src} alt="…" /></ParticleLogo>`, the logo formed from particles (dc-pipeline #51). The logo inside, an inline SVG or an image of an SVG or of a PNG on a transparent ground, is the still. Its dots, in its own colours (an inline SVG's from the page's CSS), gather into it once it is seen, in a little over two seconds, move aside from a mouse or pen and spring back, and drift apart as it scrolls off the top of the screen, which is what a phone shows of it. It plays once, so it needs no MotionToggle of its own, and draws nothing while nothing moves. Give it room around the logo for the dots to gather from, and outline an SVG's text (`dc-outline-text`): an SVG drawn as an image can't load fonts. Options: `spacing` (3 CSS pixels between dots), `speed` (1), `pointer` (1; 0 ignores it), `scroll` (1; 0 keeps it whole). A 2D canvas, 2.4 KB gzipped.
- **`dc-toolkit/motion/Ripple.astro`**: `<Ripple class="card-photo" enabled={…}><Image src={…} alt="…" /></Ripple>`, photos that ripple (dc-pipeline #52). The cursor drops ripples where it moves over the photo, like a finger drawn through water, and they fade within about two seconds, leaving the photo exactly as it was; on a phone, the photo ripples once from its centre as it scrolls into view, and a tap ripples it where the finger lands (only a tap, never the start of a scroll, and never on a photo inside a link, which the tap opens). A photo on the screen when the page opens stays still until it is hovered or tapped. The photo is the still, kept for screen readers throughout; the ripple is drawn over it only while it moves, from a copy at the size the page draws it and cropped as the page crops it (`object-fit`, with `object-position` in percentages), so the photo comes back unchanged. It must be the site's own, as Astro's images are, or served with CORS. It plays once, so it needs no MotionToggle of its own. Options: `strength` (1), `pointer` (the cursor's and a tap's, 1; 0 leaves only the ripple as it scrolls in), `enter` (true; false leaves only the cursor's and a tap's). WebGL: while a photo ripples it has a canvas and context of its own, laid over it, and none once it settles; 3.6 KB gzipped with its WebGL and tap helpers. A context shared by several photos, each copying its frame from it, swapped photos in Firefox for Android: an effect drawing in several places gives each its own canvas.
- **`dc-toolkit/motion/ScrollStory.astro`** and **`StoryStep.astro`**: `<ScrollStory steps={n}>{… <StoryStep><Image slot="picture" … /><h3>…</h3><p>…</p></StoryStep>}</ScrollStory>`, a pinned scroll story (dc-pipeline #53). Steps that each pair a picture with a few lines: the picture pins beside them where the story is 720px wide or more, and across the top of the screen above them where it is narrower, and as each step reaches the middle of the screen its picture takes over with a cross-fade and a slow drift, while a thin line fills. The pinning is CSS's `position: sticky` (`motion/story.css`), so the browser does the scrolling, and the layout is there from the first paint, so nothing shifts when the script starts. Its still, without scripts or under reduced motion, is the steps one after another, each picture beside its lines where the story is 720px wide or more and above them where it is narrower (from 0.12.1; stacked at full width, a square picture stood as tall as the story is wide); the reading order never changes, and tabbing into a step shows its picture. It moves only as the visitor scrolls, so the pause control leaves it be (`pausable: false`, in the runtime). Options: `ratio` ('4 / 3'); on `.dc-story`, `--dc-story-top` for a sticky header and `--dc-story-gap`. 0.8 KB gzipped, and its CSS.
- **Kinetic type** (dc-pipeline #54), from the editor's text and read by screen readers as plain text, each with the text as written as its still:
  - **`dc-toolkit/motion/Scramble.astro`**: `<Scramble as="p">…</Scramble>`, a short label (plain text, up to 60 characters: an eyebrow, a button, a menu link, never body text) whose letters flicker and settle, left to right, once as it scrolls in and again on hover, in under a second. The real text stays in place, transparent, so nothing moves, with the letters laid over it and hidden from screen readers. 1.1 KB gzipped.
  - **`dc-toolkit/motion/Band.astro`**: `<Band>…</Band>`, display type in one row drifting sideways, faster for a moment when the page scrolls; screen readers hear the words once, not the copies. It moves by itself, so it needs a MotionToggle beside it. Options: `speed` (1, about 80 CSS pixels a second), `direction` ('left'), `separator` ('·'); `--dc-band-gap` on `.dc-band`. 0.7 KB gzipped, and `motion/band.css`.
- **`dc-toolkit/motion/Reveal.astro`**: `<Reveal from="left" enabled={…}><Image src={…} alt="…" /></Reveal>`, photos that open as they arrive (dc-pipeline #55). As the page scrolls a photo up the screen, its frame opens, a window growing from its centre to its edges or a wipe from its left, right or top, while the photo settles from 115% to its true size. It is tied to the scrolling, from the photo's top coming onto the screen until its middle reaches the screen's, trailing a fraction of a second behind, and never closes again; then the photo is as it was, with nothing of the effect left on it. A photo on the screen or above it when its effect starts stays as it is, so the largest paint is never hidden, and nothing hides a photo before the script runs. A photo still loading is asked to load at once, and waits, closed, until it has. A corner radius on the element is kept. It moves only as the visitor scrolls, so the pause control leaves it be, except that pausing opens it. Options: `from` ('centre'), `zoom` (0.15; 0 for none). **`from="dither"`** (dc-pipeline #56) forms the photo from its own pixels instead, in full colour, in the order of a 4 by 4 ordered dither, the darks first and the lights last, out of the paper behind it, and ends as the photo itself; afterwards a tap dissolves a circle around the finger back into its pixels for a moment (`motion/tap.js`, the ripple's rule), and the cursor stirs them where it moves, forming again once it rests, neither while motion is paused. It is CSS (`motion/reveal.css`): a grey copy of the photo, pushed toward white or black, averaged with the tile and thresholded by `contrast()`, laid over the photo with `lighten`, so the slot is rendered twice and the photo must fill the element as `object-fit: cover` does; under forced colours the photo is as it is. Its options: `paper` (white; the ground behind the photo), `pixel` (3 CSS pixels), `position` (the photo's object-position). 1.8 KB gzipped with its tap helper, and 0.8 KB of CSS.
- **`dc-toolkit/motion/Stack.astro`** and **`StackCard.astro`**: `<Stack>{… <StackCard as="article">…</StackCard>}</Stack>`, sections that stack like cards (dc-pipeline #55). Each card pins with CSS's `position: sticky` (`motion/stack.css`) as it reaches the top of the screen, a peek lower than the one before, so the next slides up over it, and the cards beneath shrink, so their top edges show like a deck. A card taller than the screen pins by its foot, so the next can't cover lines not yet read, and tabbing into a covered card scrolls back to where it is uncovered (WCAG 2.4.11). Each card needs a background of its own, and in the stacking layout every card is at least `--dc-stack-min` tall, so a taller card beneath doesn't show below a shorter one. Its still, without scripts or under reduced motion, is the cards one after another; the layout is CSS's from the first paint, so nothing shifts when the script starts. It moves only as the visitor scrolls, so the pause control leaves it be. On `.dc-stack`: `--dc-stack-top` for a sticky header, `--dc-stack-peek` (12px), `--dc-stack-gap` (24px), `--dc-stack-shrink` (0.05) and `--dc-stack-min` (min(80svh, 640px); auto for none). An ancestor with `overflow: hidden` or `auto` stops the cards pinning, as it does the scroll story's picture; to round a frame's corners around them, `overflow: clip`, which makes no scroll container, keeps them pinning (digitalcurveball's `/motion/`, 2026-11-26). `dc-qa` measures a card's text only where no other card covers it. 0.8 KB gzipped, and its CSS.
- **Count-ups and a cursor spotlight** (dc-pipeline #57; the magnetic button was built and dropped, Mena finding it distracting):
  - **`dc-toolkit/motion/Count.astro`**: `<Count>{stat.figure}</Count>`, a number that counts up from zero in its own format ("$4,900", "98%", "120+"), once, in about a second and a half, when half of it is on the screen. The number stays in the page as written, transparent while the count is laid over it, so screen readers have it throughout, and figures of equal width from the first paint keep the count inside its width. One on the screen when the page opens, or while motion is paused, is as written. Plain text holding one number, and only the client's own figures. 0.7 KB gzipped.
  - **`dc-toolkit/motion/Spotlight.astro`**: `<Spotlight as="section" color={brand}>…<article class="dc-spotlight-card">…</article></Spotlight>`, a faint glow following a mouse or pen across a dark section, and the cards near it lit inside and at their edges, in CSS gradients (`motion/spotlight.css`), its ::before and the cards' ::before and ::after its own; on a phone a tap lights the spot for a moment (`motion/tap.js`, which takes taps beside a section's links and buttons, never on them). Text over the glow must pass contrast at its brightest: `dc-qa` places the light behind each line to measure it. Options on the element: `--dc-spotlight-size` (420px), `--dc-spotlight-glow` (0.14), `--dc-spotlight-edge` (0.6). 0.9 KB gzipped with its tap helper, and 0.5 KB of CSS.
  Neither loops, so neither needs a MotionToggle.
- **`enabled`**, on every effect, is the editor's on/off: off, the element keeps its still and nothing loads. A site gives the section a checkbox in Keystatic, `motion: fields.checkbox({ label: 'Moving background', defaultValue: true })`, with `motion: z.boolean().default(true)` in its Zod schema so an entry saved before the field existed keeps its motion, and passes it on: `<Gradient … enabled={hero.motion}>`.
- **Text over an effect** must pass against every colour it passes through: `dc-qa` measures it at the still and at eight moments across the movement, and names the moment it is worst.
- **A value an effect sets on every frame goes on what draws from it**, never on a container for what is inside to inherit: an inherited custom property restyles everything below the element it is set on, on every frame. Where what draws is the container's own `::before` or `::after`, the value is registered as not inheriting (`@property --name { syntax: '*'; inherits: false; }`) and the pseudo-element takes it with `inherit`. On digitalcurveball.com's `/motion/`, with the CPU slowed four times, the spotlight's light set on the section for its cards to inherit restyled 31 elements a frame in 5.5 ms, and set on the section and each card, registered, 21 in 4.1 ms; the scroll story's line, set on the story, restyled 17 in 1.72 ms, and set on `.dc-story-steps`, registered, 8 in 1.15 ms (2026-11-27). The stack's shrinking is registered the same way.

## The brand files

Three commands, run from the site's root once per brand and again after a change; what they make is committed with the site. What the files look like stays the site's: its `public/favicon.svg`, its card's page, `scripts/social-card.html`, and its wordmark.

- **`pnpm exec dc-brand-assets`** writes `public/favicon.ico`, transparent PNGs of `public/favicon.svg` at 16, 32 and 48px, and `src/assets/social-card.jpg`, the 1200 × 630 link-preview card, by photographing `scripts/social-card.html` in Playwright's Chromium. The card's page is opened from disk, so it uses the site's own font files and photos by relative path (`url(../src/assets/fonts/<file>.woff2)`). A site with no card page keeps the card it has.
- **`pnpm exec dc-favicon --font <file> --char <letter> --fg <#hex> --bg <#hex>`** draws `public/favicon.svg` for a brand with no mark: one letter of the site's font, as paths, since a favicon cannot load a font, in the middle of a 128-unit tile. `--axes wght=600,opsz=24` sets a variable font's instance, `--radius` the tile's corner as a share of its side (0 is square, 0.2 the default), `--ink` the letter's height as a share of the tile (0.57), and `--note` the SVG's comment. It reads TTF, OTF or WOFF2: fontkit cannot make an instance of a variable font from its WOFF2 (the instance has no character map, and its glyphs no path), so a WOFF2 is unpacked to TTF with wawoff2 first. Then run `dc-brand-assets` for the ICO, and keep the command with the site's brand notes, so the favicon can be drawn again.
- **`pnpm exec dc-outline-text --font <file> --out wordmark.svg "Digital=#666666" "Curveball=#ff3333"`** sets lettering in a font and writes it as SVG paths, so a wordmark can appear without its font being served. Desktop font licences usually forbid web embedding but allow artwork made from typesetting: read the licence first, and never put the font file in `public/`. Each argument is one run of text with its fill; the runs sit on one baseline, kerned, separated by the font's space or by `--gap` in em. The viewBox is cropped to the ink, and each run is a path with the class `run-1`, `run-2` and so on, so a page can recolour it. `--size` is the font size in SVG units (100), and `--axes` a variable font's instance. It reproduces, pixel for pixel, the wordmark its earlier opentype.js version made.

Tests in `test/brand.test.mjs`, the letter's and the lettering's on a variable WOFF2 (Big Shoulders Display, SIL Open Font License, `test/fixtures/OFL.txt`).

## Releasing

1. `pnpm test`.
2. Nothing client-specific in the repo: a grep for every client's name and for a Turnstile site key prints nothing (the command, with its list of names, is kept with the business's records).
3. Bump `version` in `package.json` and add a `CHANGELOG.md` entry.
4. Commit, then `git tag vX.Y.Z && git push origin main vX.Y.Z`.

A site with Renovate receives it in one pull request, which moves the `github:` dependency and the QA workflow's `@vX.Y.Z` together and is checked by QA before it is merged. A site without Renovate is bumped by hand: the dependency and every workflow's `@vX.Y.Z` (`qa.yml` and `heic.yml`) in one commit, then its gate.
