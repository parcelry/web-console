# Changelog

## 4.6.0 (2026-11-24)

- Badges for suspended customers and disabled users.
- Dependency updates (react-router, axios, typescript-eslint).

## 4.5.0 (2026-10-08)

- Image: short upstream names (`core-api:8000`) now resolve in Kubernetes;
  the pod's search domain is appended at start-up. See README.

## 4.4.0 (2026-09-15)

- Image: nginx answers a JSON 502 in the usual error envelope when a backend
  is down or not resolvable, instead of an HTML error page.

## 4.3.1 (2026-06-18)

- Fix: SKU input collapsed in order lines on narrow screens.
- CI smoke-tests the pushed image.

## 4.3.0 (2026-04-02)

- Sign out when the token expires while the tab is open.
- Build and CI on Node 22.

## 4.2.0 (2026-01-22)

- Notifications: webhook subscriptions, delivery log with retry, e-mail
  preferences, templates (staff).
- Users page for staff and merchant admins.

## 4.1.0 (2025-10-14)

- Shipments list and detail: tracking timeline, label viewer, void (staff).

## 4.0.0 (2025-07-03)

- Migrated from Create React App to Vite and TypeScript.
- New typed API client (`src/api`); dashboard, orders, new-order form and
  inventory rewritten on top of it.
- Order form shows a live quote and submits with an `Idempotency-Key`.
- Image is based on `nginx-unprivileged` and listens on 8080 (was 80).
- API paths moved to `/api/<service>/`; upstreams are configurable via env.

## 3.2.0 (2025-02-11)

- Inventory: stock table, receive stock and adjustments for staff.

## 3.1.0 (2024-11-19)

- API keys page.
- Sign out and return to the login page when the API answers 401.

## 3.0.0 (2024-09-05)

- Customers admin for staff.
- Role-aware navigation (staff vs merchant).

## 2.1.0 (2024-06-12)

- Order timeline, cancel order.

## 2.0.0 (2024-04-23)

- Products: list, create, edit.
- Login moved to JWT (`/v1/auth/login`); cookie sessions removed.

## 1.0.0 (2024-02-13)

- First release: login, orders list, order detail.
