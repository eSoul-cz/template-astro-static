<!-- esoul-guidelines:begin tools -->
# Project guidelines - Tools

This file lists the tools the project uses and how to run them.

## Versions

| Area            | Tool                                                          | Version / source                                  |
| --------------- | ------------------------------------------------------------- | ------------------------------------------------- |
| Runtime         | Node.js                                                       | 26 (`engines` in `package.json`, `.nvmrc`)        |
| Package manager | pnpm                                                          | 12 (latest release, `packageManager`)             |
| Framework       | Astro                                                         | 7 (`package.json` is authoritative)               |
| Islands         | Vue (React only by an ADR)                                    | [architecture.md](architecture.md#islands)        |
| Type checks     | `astro check`; plus `vue-tsc --noEmit` when the site has Vue islands | `tsconfig.json` (and the Vue tsconfig)     |
| Lint            | ESLint flat config (Astro and TypeScript rules, Vue rules only with Vue islands; `@typescript-eslint/no-explicit-any` on) | `eslint.config.js` |
| Format          | Prettier with the Astro plugin                                | `prettier.config.mjs`                             |
| Browser tests   | Playwright                                                    | `playwright.config.ts`, `e2e/`                    |
| Delivery        | static (`deployStaticSite`), or the publisher image of a CMS site via Komodo, Jenkins | [deployment.md](deployment.md#delivery-paths) |

`package.json` and `pnpm-lock.yaml` are authoritative for versions. Use the Astro documentation for the installed major (the Astro Docs MCP when available) and check the installed source before concluding that a feature does not exist. Use the pinned pnpm from `packageManager`; where pnpm reads its settings is in [dependencies.md](dependencies.md#pnpm-repositories).

`tsc --noEmit` alone does not type-check `.vue` files; that is why a site with Vue islands adds `vue-tsc --noEmit` to `pnpm check`.

## Where tools run

- Run the Astro CLI through pnpm: **`pnpm astro ...`, never `npx`** (and no `npx` for any other CLI the project installs).
- Start the dev server with `pnpm dev`; an agent runs it in the background and stops it when done.
- Zod comes from `astro/zod`. Invalid HTML is a compile error; close every non-void element.
- Jenkins runs the same scripts as local development, in a Node 26 image ([Jenkins `Checks` stage](#jenkins-checks-stage)).
- Do not keep the working copy in a cloud-synchronised folder (OneDrive, iCloud, Dropbox): the synchroniser creates duplicate files such as `index 5.html`, which Astro turns into phantom routes. When the build behaves oddly, `rm -rf dist && pnpm build`.

## pnpm hardening

The install hardening (`minimumReleaseAge`, the `allowBuilds` allow-list, `pnpm audit` in CI with dated `auditConfig.ignoreGhsas`) holds for every pnpm repository and is stated in [dependencies.md](dependencies.md#install-hardening). `pnpm audit` runs in the [Checks stage](#jenkins-checks-stage). Adding a dependency needs approval ([workflow.md](workflow.md#repository-rules)).

## Read-only verification

```bash
pnpm audit          # known advisories (ignores documented in pnpm-workspace.yaml)
pnpm eslint         # ESLint, read-only
pnpm format:check   # Prettier, read-only
pnpm check          # astro check (+ vue-tsc --noEmit with Vue islands)
pnpm test           # Vitest for islands and helpers with logic, where the project has such tests
pnpm build          # astro build
pnpm verify         # checks the built dist/ (scripts/verify-dist.mjs)
pnpm test:e2e       # Playwright smoke and SEO specs at 1440 and 390 px
```

Run them before every push; Jenkins runs the same commands. They MUST NOT rewrite tracked files.

## Formatting and lint autofixes

`pnpm format` (Prettier `--write`) and `pnpm eslint:fix` (ESLint `--fix`) rewrite files. Run them deliberately, review the diff, then rerun the read-only checks. CI uses the read-only commands only.

## Jenkins `Checks` stage

The `Jenkinsfile` has a **`Checks` stage that is mandatory** and runs before any image is built or any file is deployed. It fails the build when any step fails:

1. `pnpm install --frozen-lockfile`, then `pnpm audit`;
2. `pnpm eslint` and `pnpm format:check`;
3. `pnpm check`: `astro check`, plus `vue-tsc --noEmit` when the site has Vue islands; then `pnpm test` (Vitest) where the project has Vitest tests;
4. `pnpm build`, then **`pnpm verify`**: the output is checked after the build, because Astro and its integrations only log many errors and still finish. Verification covers at least a title and canonical URL on every page, a Content-Security-Policy without `unsafe-inline` or `unsafe-eval` scripts, no internal addresses or `TODO` placeholders in the output, `robots.txt`, and a sitemap that lists exactly the indexable pages (none while `PUBLIC_NOINDEX=true`). A headless site (archetype `C-headless`) adds the **build provenance check**: the build writes the content export it was made from next to the build, and `pnpm verify` compares `dist/` with it (every page and media file of the export exists, nothing else does) ([content.md](content.md#c-headless-edited-in-a-separate-backend));
5. **Playwright smoke** against the built site (the template serves `dist/` with `e2e/serve.mjs`), at **1440x900 and 390x844**, failing on a console error, a failed request or a broken image;
6. **SEO spec**: every indexable route has a title and description within limits, one `h1`, a canonical URL, Open Graph tags and an image; the sitemap lists exactly the indexable routes; `robots.txt` and `llms.txt` exist ([seo.md](seo.md)).

## Playwright

- Configuration is in `playwright.config.ts`; specs live in `e2e/*.spec.ts`. The base URL comes from **`E2E_BASE_URL`**; without it the config serves the built `dist/` on **`E2E_PORT`** (default 4330) through `e2e/serve.mjs`. `E2E_BASE_URL` also points the read-only specs at a running or deployed site.
- CI defaults of the template stay: `forbidOnly` in CI, `retries: 1` in CI, `trace: 'retain-on-failure'` and `screenshot: 'only-on-failure'`, and `reuseExistingServer` only outside CI.
- Two projects match the design frames: `desktop` (1440x900) and `mobile` (390x844, touch).
- A spec that logs a console error fails, unless the test lists that error explicitly as expected.
- Wait for islands to hydrate before interacting with them.
- A test that changes content never runs against a deployed environment (`E2E_BASE_URL` pointing at it).
- Admin end-to-end tests (archetype `B-admin`) log in once in a setup project and never log out the shared session.
- The Astro dev toolbar can cover mobile tap targets; disable it in the Playwright runs (`devToolbar.enabled: false`) so a click on the `mobile` project hits the page.

## Design system

<!-- from: package/design-system -->
The kit is code in the project's repository, copied from the `design-system` template addon: there is no package, no registry and no token for it. The Versions tables of the framework and package layers name no styling system; this section is the one for the design system.

### Dependencies

- `reka-ui`, `@floating-ui/dom` and the polyfill packages are ordinary dependencies of the project, and so are Storybook, Playwright, `@axe-core/playwright` and `stylelint-declaration-strict-value` (the last three, and Storybook, as dev dependencies). They follow the project's normal dependency rules (the pnpm settings, the release-age rule, the update routine); the design system needs no scope line in `.npmrc`, no token and no exception in `pnpm-workspace.yaml`, in CI or in an image build.
- A project component MAY build on `reka-ui` ([Project interactive components](frontend.md#project-interactive-components)).

### Commands

```bash
pnpm storybook         # Storybook dev server: the stories of the kit and of the project's own components that have them, with the project's tokens
pnpm storybook:build   # static Storybook build into storybook-static/ (read-only: writes only the ignored output)
pnpm stylelint         # stylelint with the project's configuration (read-only)
pnpm test:a11y         # Playwright keyboard and axe specs of the widgets (playwright.a11y.config.ts) against storybook-static; local only
```

- `pnpm stylelint` is read-only and runs with the other checks of the stack. `pnpm storybook:build` runs before a pull request that adds or changes a component, a variant or a token, because the specs of [testing.md](testing.md#design-system-tests) run against its output.
- **`pnpm test:a11y` runs on a developer's machine only.** No Jenkinsfile, CI step or image build references it; the pull request that changes a widget's behaviour records the result.
- `pnpm stylelint --fix` is an autofix, a developer action like `eslint:fix` and `format`: review the diff, then rerun the read-only command.
- An agent runs `pnpm storybook` in the background and stops it when done, like the dev server.

### Storybook

- Configuration is in `.storybook/main.ts` and `.storybook/preview.ts`; `preview.ts` imports the project's global CSS entry ([CSS architecture](frontend.md#css-architecture)), so every story renders with the project's tokens and layers.
- `main.ts` loads the stories beside every component (`<Name>.vue.stories.ts`, and `<Name>.astro.stories.ts` for an Astro component, which uses `@storybook-astro/framework`; the two forms of a component have distinct titles). Storybook is the catalogue of the project's design system; stories of the project's own components are opt-in ([Design system](frontend.md#design-system)).
- Storybook is a development tool: a dev dependency, never part of the production build or image, and not published as a site.

### Stylelint

- `stylelint.config.mjs` is the project's own file at the root, copied from the template; it extends the preset `lint/stylelint-preset.mjs` of the design-system folder, which uses `stylelint-declaration-strict-value`, and lists the file that declares the custom properties in `referenceFiles`: `tokens.css`. Without it the rule against unknown custom properties cannot tell a token from a typo. The preset also has the rule `design-system/component-scope`: every selector of a `ui/**/<Name>.css` contains the component's root class `.app-<kebab-name>` ([CSS architecture](frontend.md#css-architecture)).
- It enforces strict values, no hex colours, no `!important`, no ids, no unknown custom properties and a description on every disable. A disable is the exception of [Design-system exceptions](frontend.md#design-system-exceptions); the configuration is not loosened per project.
- It covers the project's stylesheets, component CSS included.

### ESLint

- The design-system folder holds `lint/eslint-plugin.mjs` and `lint/eslint-config.mjs` (Astro: `src/components/ui/lint/`), wired through the slots of the project's `eslint.config.js`. Its rules are prefixed `design-system/`: `no-engine-imports` bans `reka-ui`, `@floating-ui/*` and the polyfill packages outside the design-system folder (an own component inside it may use `reka-ui`), `no-deep-imports` allows outside it only the entry, `polyfills.ts` and the island entry, and `no-inline-style` and `no-style-binding` ban inline styles and `:style` outside it, while `no-style-block` reports a `<style>` block outside it as a warning, not an error (scoped styles in a page are discouraged, not forbidden), and inside it as an error (a component's CSS is its `<Name>.css`); inside the design system (`components/ui/`, `design-system/`) a `style` attribute MAY set custom properties only, for per-instance values, and elsewhere `no-inline-style` forbids any `style` attribute.
- A project does not widen the rules; a deviation is the exception of [Design-system exceptions](frontend.md#design-system-exceptions).

### Updates from the template

- A fix or a new component of the template reaches the project as a template changelog entry. `esoul-project-update` applies the entries since the commit recorded in `.esoul/template.json` with a 3-way merge, one commit each, in one pull request; the project's edits of the copied files are the merge's "ours" side.
- The project MAY decline an entry with a reason. A conflict is resolved in favour of the recorded deviation in `docs/design-system/components.md`, or the deviation is dropped there in the same pull request.
- After an update: `pnpm stylelint`, `pnpm storybook:build`, a look at the stories of the changed components, and `pnpm test:a11y` locally when a widget changed ([testing.md](testing.md#design-system-tests)).

### Committed and generated files

| Path | Kind |
|---|---|
| `<js-root>/design-system/` (Astro: `src/components/ui/`) | committed: the entry, `polyfills.ts` and one directory per component (component, CSS, story, widget spec); the project edits it |
| `<css-root>/design-system/` (`layers.css`) | committed: the foundation, copied from the template |
| `tokens.css` and the CSS entries (the global one and any section entry) | committed; `tokens.css` is copied with neutral values and edited in place to the design ([Design tokens](frontend.md#design-tokens)) |
| `.storybook/`, `stylelint.config.mjs`, the lint folder of the design system (`lint/`), `playwright.a11y.config.ts` | committed |
| `docs/design-system/tokens.md`, `docs/design-system/components.md` | committed, updated with every token and component change and every deviation from the template |
| `.esoul/template.json` | committed, written by `esoul-project-update`; never edited by hand |
| `storybook-static/`, `playwright-report/`, `test-results/` | output: ignored, never edited and never committed |

- Nothing is generated from the design: there is no export or sync step, and no committed file claims to be one.

> Local additions go below this managed block. Content outside the block is preserved when the guidelines are synced.
<!-- esoul-guidelines:end tools -->
