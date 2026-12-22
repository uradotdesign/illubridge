# Illubridge

Illubridge is a searchable digital security illustration library built with Vue, Express and MongoDB. Browse topic collections, change the shared accent color, copy an SVG, or download it as a transparent PNG. Bookmarks live in the current browser and can be exported together as a ZIP with credits.

## Local development

Use Node.js 24 and npm. Run MongoDB locally or supply a development database URI through the server environment. CI uses MongoDB 8.0.

From `backend/`, copy `.env.example` to `.env` and run

```sh
npm ci
npm run seed
npm run dev
```

From `frontend/` in another terminal, run

```sh
npm ci
npm run dev
```

Visit the URL printed by Vite. The development server proxies `/svgs` to port 3000. If you change the backend port, set `ILLUBRIDGE_API_PORT` to the same number in `frontend/.env.development.local`. The existing `npm run serve` command still starts Vite.

The optional seed command adds the 60 original SVGs in `backend/library` to the configured database. It only inserts missing keys, preserving edits and unrelated records. Running it after deleting a starter illustration restores that illustration. These files are a new collection, separate from the old hosted database.

## Library controls

- Press `/` to search titles, descriptions, tags and topics. Search terms, sorting and topic filters persist in the URL.
- Open a card and use the arrow keys to browse the loaded results. Escape closes the preview. Shuffle picks from all matching results, including later pages.
- Choose Full page for a permanent illustration URL and related artwork. Copy link includes the current accent color. The guide at `/guide` includes a live preview.
- Enter a six-digit hex color or choose a swatch. PNG exports support custom widths from 32 to 4096 pixels, transparent backgrounds and three solid backgrounds.
- Open `/packs` to search ten themed sets by pack name, illustration title or tag. Each starter illustration belongs to one pack.
- Create a pack at `/packs/new` with or without bookmarks. Add artwork searches the full catalog and keeps picks across topic changes and pages. Applying a selection changes only the current pack. Drag rows in Arrange or use the arrow controls to change the order in saved packs, links, sheets and archives.
- Save pack stores a name, selection and accent in this browser. My packs holds up to 50 sets of up to 100 illustrations each. Open a set to rename it, adjust its color, add bookmarks or narrow the selection. Update pack saves the changes. Removing a pack keeps bookmarks intact. Clearing site data removes both.
- Copy link shares up to 100 public artwork IDs and the accent in the URL fragment. The name stays local. Anyone with the link can view the current artwork. Opening it applies the accent and leaves bookmarks unchanged until the recipient chooses Bookmark.
- Download ZIP exports SVG files and credits. Open the adjacent arrow for PNGs with a preset or custom width and background. The browser renders one image at a time. Cancel export stops the job without downloading a partial archive.
- Print sheet previews the selected downloadable illustrations in groups of six with credits. Edit the sheet title independently, then choose Print or save PDF to use the browser’s print dialog. The layout is designed for portrait A4 and US Letter.
- Bookmark up to 100 illustrations per browser. Bookmarks and color choices sync across tabs on the same origin. The unfiltered Saved page lets you remove unavailable bookmarks. Download all exports the saved set with the accent color selected when the export started. Preview-only files are excluded.
- In `/manage`, drop or select a static SVG, enter a title and topic, and add tags, alt text, creator and license details. Press Enter or comma to add a tag. The editor uses the server write token entered for this session. It does not persist that token in browser storage. Use HTTPS outside localhost.
- Use `#ff6037` for editable accents in the source artwork. Use presentation attributes instead of CSS classes, embed a viewBox, and convert fonts to outlines. Only a static subset of SVG is accepted. The editor limits files to 250 KiB within the 256 KiB request limit.
- Confirm distribution rights and set each illustration’s license before public release. The starter set has no assigned license.

## Configuration and rollout

- Set `MONGODB_URI` in the backend environment, including the intended database name. Revoke the credential committed in earlier revisions before deploying. Removing it from the current source leaves it in Git history.
- Leave `SVG_WRITE_TOKEN` empty for read-only operation. To enable changes, generate a long random secret and send it as a bearer token from a trusted client over HTTPS. Keep it out of the frontend and all public build variables. Reads are public.
- For a single server, run `npm run build` in `frontend/`, set `SERVE_FRONTEND=true` in the backend environment, then run `npm start` in `backend/`. Set `HOST=127.0.0.1` for local access or a local reverse proxy.
- Set `SITE_URL` to the public origin (for example, `https://example.org`) for absolute canonical and social links. Express serves page metadata, structured data, `/robots.txt` and a database-backed `/sitemap.xml`. Without this setting the sitemap returns 503. Keep `frontend/src/metadata.js` and `frontend/package.json` alongside the built frontend for the Node host. Static hosting only updates metadata after JavaScript loads.
- Ship `frontend/src/packs.js` and `frontend/package.json` with the API even for separate hosting. The directory endpoint uses the same pack definitions as the frontend to select available artwork. Custom selections and shared links are excluded from the sitemap.
- For separate hosting, serve `frontend/dist` with an SPA fallback and route `/svgs` and its subpaths to Express on the same origin. The gallery uses data URLs for images. Allow `data:` in the site's `img-src` policy.
- The API accepts XML documents with an SVG root and no doctype. Treat all returned markup as untrusted. Render it as an image and avoid inserting it into the page as HTML. See [SVG as an image](https://developer.mozilla.org/en-US/docs/Web/SVG/Guides/SVG_as_an_image).

## API

| Method | Path | Result |
| --- | --- | --- |
| GET | `/healthz` | Database readiness, 200 or 503 |
| GET | `/svgs/catalog` | Search results with total count and available topics |
| GET | `/svgs/topics` | Topic covers and counts |
| GET | `/svgs/packs` | Available pack items with searchable titles and tags, plus up to three cover SVGs per pack |
| GET | `/svgs/artwork/:slug` | Illustration by starter key or MongoDB ID and up to four related items |
| GET | `/svgs` | Up to 24 documents ordered by ascending MongoDB ID |
| GET | `/svgs/get/:id` | One document |
| POST | `/svgs/new` | Created document, status 201 |
| PUT | `/svgs/update/:id` | Updated document |
| DELETE | `/svgs/delete/:id` | Deleted document |

The catalog accepts `q`, `category`, `sort` (featured, newest or title), `page` (starting at 1) and either `ids` (up to 100 comma-separated MongoDB IDs) or `keys` (up to 24 comma-separated starter keys). Results include at most 24 items. The separate `/svgs` list retains its cursor API. When that response includes `X-Next-Cursor`, request `/svgs?after=<cursor>` to continue.

Each catalog item includes an `etag`. Single-record reads and successful saves also return it in the `ETag` response header. Send that value, including its quotes, as `If-Match` on updates and deletions. If another editor saved or deleted the illustration first, the API returns 412 and leaves the newer version intact. The web editor keeps the draft open so you can copy your changes before reloading. Older clients that omit the header still write unconditionally.

All writes require `Authorization: Bearer <token>`. POST and PUT require `Content-Type: application/json` with a body up to 256 KiB, for example

```json
{
  "title": "Signal",
  "category": "Networks",
  "tags": ["wireless"],
  "svg": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\"><circle cx=\"10\" cy=\"10\" r=\"5\" fill=\"#ff6037\"/></svg>"
}
```

## Verification

In each package, run `npm ci --ignore-scripts`, `npm run lint` and `npm audit`.

- In `backend/`, run `npm test`. Set `TEST_MONGODB_URI` to a disposable local MongoDB server to include the integration test. It creates and drops a uniquely named test database.
- In `frontend/`, run `npx playwright install --only-shell chromium`, `npm run build` and `npm test`. Playwright tests the production bundle with fixture responses. Set `PLAYWRIGHT_PORT` if port 4173 is busy.
- GitHub Actions runs both suites for pull requests and pushes to main. Dependabot checks npm and workflow dependencies weekly.
