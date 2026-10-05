# web-console

The Parcelry console: the web app merchants and Parcelry staff use to place and
follow orders, manage products and stock, look at shipments and configure
notifications.

It is a single-page app. All API calls are same-origin (`/api/<service>/...`);
nginx in the production image forwards them to the backend services.

| Path prefix            | Service       |
| ---------------------- | ------------- |
| `/api/core/`           | core-api      |
| `/api/inventory/`      | inventory     |
| `/api/shipping/`       | shipping      |
| `/api/notifications/`  | notifications |

## Getting started

You need Node 22 (see `.nvmrc`) and the backend services running locally (see
the `infra` repo for a compose file that starts all of them).

```sh
cp .env.example .env.local
yarn install
yarn start
```

The app opens on http://localhost:3000 and talks to the API configured in
`REACT_APP_API_URL`.

Sign in with the bootstrap admin of your local core-api
(`BOOTSTRAP_ADMIN_EMAIL` / `BOOTSTRAP_ADMIN_PASSWORD`).

## Development

| Command             | What it does                                   |
| ------------------- | ---------------------------------------------- |
| `npm run dev`       | Vite dev server on http://localhost:5173       |
| `npm test`          | Unit and component tests (vitest, jsdom)       |
| `npm run test:watch`| Tests in watch mode                            |
| `npm run lint`      | ESLint                                         |
| `npm run typecheck` | `tsc --noEmit`                                 |
| `npm run build`     | Type-check and build to `dist/`                |
| `npm run preview`   | Serve the production build locally             |

The dev server proxies the four `/api/<service>` prefixes. Targets come from
`.env.local`:

| Variable                 | Default                 |
| ------------------------ | ----------------------- |
| `VITE_CORE_API_URL`      | `http://localhost:8000` |
| `VITE_INVENTORY_URL`     | `http://localhost:8080` |
| `VITE_SHIPPING_URL`      | `http://localhost:3000` |
| `VITE_NOTIFICATIONS_URL` | `http://localhost:8085` |
| `VITE_PORT`              | `5173`                  |

## Project layout

```
src/
  api/          typed fetch client, one module per backend service
  auth/         session (token storage), JWT helpers, AuthProvider, route guards
  components/   layout, tables, badges, modal, toasts, form fields
  hooks/        useAsync, useDebounced
  pages/        one folder per area (orders, products, inventory, ...)
  services/     axios client used by the older screens
  styles/       plain CSS: tokens (base.css), layout, components
  utils/        formatters, order form validation
docker/         nginx template + entrypoint hook for the production image
```

Conventions:

- New screens are function components in TypeScript and use `src/api`.
- Money is integer cents everywhere; format with `formatMoney`.
- The shipping API is camelCase, all other services are snake_case. Types in
  `src/api/types.ts` mirror the wire format, we do not convert.
- Roles come from the JWT (`staff`, `merchant_admin`, `merchant_user`).
  Staff see all customers and have to pick one when creating things.

## Auth

`POST /api/core/v1/auth/login` returns a JWT. It is kept in memory and in
`sessionStorage` (so a reload keeps you signed in, a new tab does not). Any API
call that answers 401 signs the user out and sends them to the login page.

## Production image

```sh
docker build -t web-console .
docker run --rm -p 8080:8080 \
  -e CORE_API_UPSTREAM=core-api:8000 \
  -e INVENTORY_UPSTREAM=inventory:8080 \
  -e SHIPPING_UPSTREAM=shipping-api:3000 \
  -e NOTIFICATIONS_UPSTREAM=notifications-api:8085 \
  web-console
```

nginx runs as a non-root user (uid 101) and listens on 8080.

| Variable                 | Default                  | Notes                                             |
| ------------------------ | ------------------------ | ------------------------------------------------- |
| `CORE_API_UPSTREAM`      | `core-api:8000`          | `host:port`                                       |
| `INVENTORY_UPSTREAM`     | `inventory:8080`         | `host:port`                                       |
| `SHIPPING_UPSTREAM`      | `shipping-api:3000`      | `host:port`                                       |
| `NOTIFICATIONS_UPSTREAM` | `notifications-api:8085` | `host:port`                                       |
| `NGINX_RESOLVER`         | from `/etc/resolv.conf`  | DNS server(s) nginx uses to resolve the upstreams |
| `NGINX_RESOLVER_VALID`   | `10s`                    | How long a resolved address is cached             |
| `UPSTREAM_DNS_SUFFIX`    | from `/etc/resolv.conf`  | Appended to upstream hosts without a dot          |

Upstream names are resolved per request, not at startup, so the container
starts even if a backend does not exist yet; calls to it answer 502 with the
usual error envelope until it does.

nginx does not apply the `search` domains from `/etc/resolv.conf`. In
Kubernetes a short service name such as `core-api` is therefore expanded with
the pod's `<namespace>.svc.<cluster-domain>` search domain at start-up. Use a
fully qualified name for a service in another namespace.

The config is rendered into `/etc/nginx/conf.d` at start-up, so that directory
and `/tmp` must be writable (mount an `emptyDir` when running with a read-only
root filesystem).

Endpoints served by nginx itself:

- `GET /healthz` → `200 {"status":"ok"}`
- everything that is not a file or an `/api/` path → `index.html`

## Releases

Images are built by GitHub Actions and pushed to
`ghcr.io/parcelry/web-console`:

- every push to `main`: `sha-<short sha>` and `main`
- every `vX.Y.Z` tag: `X.Y.Z`

To release, bump `version` in `package.json`, add a section to
`CHANGELOG.md`, and tag the merge commit.
