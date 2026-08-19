# AGENTS.md

## Cursor Cloud specific instructions

### What this repo is
This is **ARJ Capital · ХАБЭА (HSE/OSH) platform** — a self-contained static
Progressive Web App. There is **no build step, no `package.json`, and no
lint/test/build tooling** in this repository. The whole app is:

- `index.html` — the app itself, with CSS and the React app (`app.js`) inlined.
- Data modules loaded via `<script>` tags: `catalog.js`, `legal.js`,
  `official.js`, `manuals.js`, `shopmanuals.js`, `workplaces.js`.
- `sw.js` (service worker) + `manifest.webmanifest` + icons (PWA assets).
- Cyrillic-named `*.md` docs (e.g. the admin guide `ЗААВАР-АДМИН.md` explains
  the production backend env vars).

React, ReactDOM and xlsx are loaded from a CDN (`cdnjs.cloudflare.com`), so the
app needs outbound internet access to boot.

### How to run it (development)
Serve the repo root as static files and open it over `http://localhost` — do
**not** open `index.html` via `file://` (the service worker and `fetch` calls
require an http origin; `localhost` counts as a secure context so the SW
registers). Any static server works; the simplest with zero dependencies:

```bash
python3 -m http.server 8080 --bind 127.0.0.1
# then open http://127.0.0.1:8080/
```

There is no separate lint/test/build command to run — this repo ships only the
static frontend.

### Backend behavior (important, non-obvious)
- The Supabase project **URL and anon key are hard-coded in `index.html`**, so
  the app connects to the real hosted Supabase directly from the browser. The
  login screen (worker **Код** + **Нууц үг**) authenticates against that real
  project. There is **no self-registration** — accounts are created by an
  admin/HSE user, so you cannot log in without existing credentials.
- `netlify.toml` maps `/api/ai`, `/api/users`, `/api/legal-sync`,
  `/api/attendance-digest` to Netlify Functions. Those functions (and the
  `netlify/functions/`, `sql/`, `scripts/` directories mentioned in the docs)
  are **not present in this repo checkout**. When serving locally these
  `/api/*` paths return 404, and the app **degrades gracefully to
  offline/localStorage mode** — this is expected, not a bug.

### Testing without an account (guest deep-link)
A worker "scans a machine QR sticker" via a deep-link that opens a machine
safety guide **without logging in**:

```
http://127.0.0.1:8080/?g=<SHOP_DOC_ID>      e.g.  /?g=shop-tyre
```

Valid `<SHOP_DOC_ID>` values are the `id` fields in `shopmanuals.js` (e.g.
`shop-tyre`, `shop-compressor`, `shop-chopsaw`). This is the easiest core flow
to exercise/screenshot when no credentials are available.

### Misc
- The `?v=…` version markers on the data `<script>` tags are normally bumped by
  `scripts/pwa-build.mjs` (not in this repo). Do not hand-edit them.

### File delivery (user preference)
When the user asks for a zip / deploy package / “file-aar өг”, put the file in
`/opt/cursor/artifacts/` **and** the workspace root, then reply with an HTML
download link (`<a href="..." download="filename.zip">`) so it opens the
browser download immediately. Do not only mention the path in prose.
