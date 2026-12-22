# Illubridge

Illubridge displays SVG illustrations stored in MongoDB. The Vue gallery reads from an Express API.

## Local development

Use Node.js 24 and npm. Run MongoDB locally or supply a development database URI through the server environment. CI uses MongoDB 8.0.

From `backend/`, copy `.env.example` to `.env` and run

```sh
npm ci
npm run dev
```

From `frontend/` in another terminal, run

```sh
npm ci
npm run dev
```

Visit the URL printed by Vite. The development server proxies `/svgs` to port 3000. If you change the backend port, update the proxy in `frontend/vite.config.js` too. The existing `npm run serve` command still starts Vite.

## Configuration and rollout

- Set `MONGODB_URI` in the backend environment, including the intended database name. Revoke the credential committed in earlier revisions before deploying. Removing it from the current source leaves it in Git history.
- Leave `SVG_WRITE_TOKEN` empty for read-only operation. To enable changes, generate a long random secret and send it as a bearer token from a trusted client over HTTPS. Keep it out of the frontend and all public build variables. Reads are public.
- Run `npm start` in `backend/` and serve the output of `npm run build` in `frontend/`. Route `/svgs` and its subpaths to the backend on the same origin before applying the SPA fallback to `index.html`. The gallery uses data URLs for images. Allow `data:` in the site's `img-src` policy.
- The API accepts XML documents with an SVG root and no doctype. Treat all returned markup as untrusted. Render it as an image and avoid inserting it into the page as HTML. See [SVG as an image](https://developer.mozilla.org/en-US/docs/Web/SVG/Guides/SVG_as_an_image).

## API

| Method | Path | Result |
| --- | --- | --- |
| GET | `/svgs` | Up to 24 documents ordered by ascending MongoDB ID |
| GET | `/svgs/get/:id` | One document |
| POST | `/svgs/new` | Created document, status 201 |
| PUT | `/svgs/update/:id` | Updated document |
| DELETE | `/svgs/delete/:id` | Deleted document |

When the list response includes `X-Next-Cursor`, request `/svgs?after=<cursor>` to continue. Clients that assumed a single unbounded response must follow this header.

All writes require `Authorization: Bearer <token>`. POST and PUT require `Content-Type: application/json` with a body up to 256 KiB, for example

```json
{ "svg": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 20 20\"><circle cx=\"10\" cy=\"10\" r=\"5\"/></svg>" }
```

## Verification

In each package, run `npm ci --ignore-scripts`, `npm run lint` and `npm audit`.

- In `backend/`, run `npm test`. Set `TEST_MONGODB_URI` to a disposable local MongoDB server to include the integration test. It creates and drops a uniquely named test database.
- In `frontend/`, run `npx playwright install --only-shell chromium`, `npm run build` and `npm test`. Playwright tests the production bundle with fixture responses.
- GitHub Actions runs both suites for pull requests and pushes to main. Dependabot checks npm and workflow dependencies weekly.
