# Illubridge maintenance review

Reviewed commit `f08f74e` on 22 December 2026. The review covered both npm packages, the API and gallery source, and the repository’s build and test configuration.

## Before rollout

1. **Rotate the database credential immediately.** The old connection string appeared in public Git history. Revoke it at the provider, check database access logs, and configure a replacement through `MONGODB_URI`. The review did not connect to that database or verify the credential's status.
2. Configure same-origin routing for `/svgs`. Update writers to use the server token and list clients to follow the cursor. See [setup and API changes](README.md).
3. Verify the first hosted CI run. The workflow was checked locally with actionlint. Deployment configuration and production data were outside this review.

## Findings and changes

| Area | Original behavior | Change |
| --- | --- | --- |
| API startup | The server started before the connection succeeded. The homepage used reversed handler arguments. | Wait for MongoDB, fail startup on errors, and test the homepage. |
| API writes | The routes had no application-level write check. Create ignored the body and update ignored the requested ID. | Disable writes by default, require a bearer token, validate XML and body size, and update only the requested document. |
| API reads | Invalid IDs and database failures lacked consistent responses. Listing fetched the entire collection. | Return JSON errors and fetch bounded pages ordered by ID. |
| Gallery | The component inserted database markup into the DOM, used a fixed localhost URL, and lacked request error handling. | Use image elements, same-origin requests, retry and empty states, and incremental loading. |
| Build and testing | Vue CLI, placeholder backend tests, no CI or automated dependency updates. | Use Vite and Node 24, add ESLint, Node tests, Chromium checks, GitHub Actions and Dependabot. |

## Dependency checks

The counts below are npm audit results for each lockfile, including development packages. They can overlap across packages and change as advisories are published.

| Package | Before | High | Critical | After |
| --- | ---: | ---: | ---: | ---: |
| Backend | 19 | 12 | 3 | 0 |
| Frontend | 64 | 26 | 5 | 0 |

Clean installs, lint, the production build, six backend tests including MongoDB 8.0.40, and two Chromium tests passed locally. Browser tests used fixture API responses. The security portion was a defensive source review. The full isolated security assessment was unavailable. No live site, access history, or external infrastructure was tested.
