# StudyMap Admin Frontend

Admin application for StudyMap: teacher/student lookup, invitations, roadmap categories, teacher roadmaps, and file oversight. The current source uses **Next.js App Router**, **React 18.3.1**, TypeScript 5, Ant Design 6, Tailwind CSS 4, and `keycloak-js` through `@react-keycloak/web`.

`package.json` requests Next `^16.2.0-canary.100`; the npm lockfile currently resolves Next 16.4.0. The dependency range and lockfile resolution are different facts. Dev and production scripts both listen on **4000**. This README was checked against workspace source on 2026-10-22.

## Setup

Use a Node version meeting the installed Next engine requirement (currently Node >=20.9; Node 22.12+ also works with StudyMap's Vite frontend). Install dependencies before starting:

```powershell
npm install
npm run dev
```

Open [localhost:4000](http://localhost:4000). Commands run from this repository directory. Both npm and Yarn lockfiles are present; Docker currently installs with Yarn, so npm and Docker can resolve different dependency trees.

Create/review `.env.local` for StudyMap's imported local realm:

```dotenv
NEXT_PUBLIC_KEYCLOAK_URL=http://localhost:8080
NEXT_PUBLIC_KEYCLOAK_REALM=tech_map
NEXT_PUBLIC_KEYCLOAK_CLIENT_ID=memap-admin
NEXT_PUBLIC_PROFILE_BASE_URL=http://localhost:8090
```

These are browser-facing values, not container DNS names or confidential client credentials. Missing Keycloak values cause [lib/keycloak.ts](lib/keycloak.ts) to throw during initialization. The local realm's registered redirect/origin uses port 4000.

[constant/api-config.ts](constant/api-config.ts) resolves the **whole Gateway base URL** in this order: `NEXT_PUBLIC_PROFILE_BASE_URL`, then `NEXT_PUBLIC_API_BASE_URL`, then `http://localhost:8090`. Despite its name, `NEXT_PUBLIC_PROFILE_BASE_URL` must not already include `/profile`, because clients append `/profile`, `/roadmap`, or `/storage` themselves.

`VITE_MEMAP_BACKEND_API` is passed by older Docker/Next configuration, but the active service modules use `API_GATEWAY_BASE_URL` above. Restart after environment changes; public Next variables are embedded during build, so rebuild deployed assets when changing them.

Start the backend/Keycloak using the [StudyMap setup guide](https://github.com/MinhPham204/studymap-platform#readme). Root Compose does not launch this frontend. Local demo administrator: `admin.dev`, password `DevPassword123!`, when using the imported development realm.

## Routes and project layout

Route groups in parentheses are source directories, not URL segments.

| Browser route | Screen |
| --- | --- |
| `/` | Auth initialization, login, or redirect to admin home |
| `/admin` | Admin dashboard |
| `/admin/teachers` | Teacher lookup |
| `/admin/students` | Student lookup |
| `/admin/invitations` | Create/list/revoke/resend invitations |
| `/admin/payment-catalog` | Publish PRO and credit package prices, benefits, visibility and version history |
| `/admin/payment-support` | Search paginated orders, payments, subscriptions and credit; assign and document support cases |
| `/admin/roadmap-storage` | Search roadmap metadata, quota usage and read-only file health candidates |
| `/admin/operations-jobs` | Review paginated persisted Profile email delivery and Roadmap import failures |
| `/admin/operations-audit` | Search admin action audit events by actor, target, action, time and outcome |
| `/admin/roadmap-categories` | Category management |
| `/admin/teachers/[teacherId]/roadmaps` | Selected teacher's roadmaps |
| `/admin/teachers/[teacherId]/roadmaps/[roadmapId]/storages` | Roadmap file oversight |
| `/forbidden` | Authenticated user lacks admin access |

```text
app/(protected)/admin/   # Admin pages
app/(protected)/layout.tsx
app/services/           # Profile, invitation, roadmap/category, storage HTTP clients
app/components/         # Shared tables, dialogs, admin layout
app/utils/              # Spreadsheet helpers
lib/                    # Keycloak instance, role and redirect helpers
providers/              # ReactKeycloakProvider and Ant Design provider
constant/               # Gateway base resolution
```

## Authentication and integration behavior

- [ReactKeycloakProvider](providers/ReactKeycloakProvider.tsx) initializes `check-sso` with login iframe checks disabled.
- [Protected layout](<app/(protected)/layout.tsx>) waits for initialization, sends unauthenticated users to Keycloak, and redirects non-admin users to `/forbidden`.
- [hasAdminAccess](lib/keycloakAuth.ts) accepts `ADMIN` or `admin` from realm roles or client role maps. This client-side guard does not replace backend authorization; backend endpoints may require a specific realm-role spelling.
- HTTP service modules refresh the Keycloak token and send `Authorization: Bearer ...` using browser `fetch`.
- Teacher/student services currently support **view/search/count**, with create/update/delete methods throwing a view-only error. Do not infer complete user CRUD from shared form components. Invite users through the invitation flow instead.
- Profile lookups use `/profile/users`; invitations use `/profile/invitations`; categories use `/roadmap/api/roadmap-category`; teacher roadmap lookup uses `/roadmap/api/roadmap/{teacherId}/roadmaps`; file listing uses `/storage/file/roadmap/{roadmapId}`.
- Some displayed user fields, such as active status or dates, are adapter defaults rather than fields returned by the Profile lookup API.

## Build, lint, and Docker

```powershell
npm run lint
npm run build
npm run start
```

`start` runs Next on port 4000 after a successful build. No `test` script or dedicated automated test suite is defined in the current package manifest. Listing scripts does not imply they have passed.

[next.config.ts](next.config.ts) uses `output: 'standalone'`. [Dockerfile](Dockerfile) uses `node:20-alpine`, installs from `yarn.lock`, builds Next, and runs the standalone `server.js` as a non-root user on port 4000.

The [service Compose file](docker-compose.yml) passes Keycloak/API values as **build arguments**. Compose does not automatically read Next's `.env.local` for its own `${...}` substitutions; select that file explicitly:

```powershell
docker compose --env-file .env.local up -d --build
```

The backend is not provisioned by this Compose file. Keep public URLs reachable by the user's browser. Changing only runtime environment after the image was built does not rewrite already embedded public configuration.

## Troubleshooting

- For missing Keycloak variables, check `.env.local` spelling, realm/client, and restart/rebuild.
- For login redirect errors, check the Keycloak public client `memap-admin` and port 4000 URLs.
- For an authenticated 403, inspect actual realm/client roles and backend authorization; the frontend's role check is broader than some backend checks.
- For malformed API URLs, use a Gateway root URL without `/profile` in `NEXT_PUBLIC_PROFILE_BASE_URL`.

## StudyMap automation

[notify-studymap.yml](.github/workflows/notify-studymap.yml) sends `memap-admin-frontend-main-updated` on pushes to `main` or manual runs when `STUDYMAP_DISPATCH_TOKEN` is configured. Missing credentials warn and skip sending.

StudyMap's published updater resolves this repository's latest `main`, updates the submodule pointer on its default branch, and also supports 15-minute scheduled checks/manual runs. [Admin frontend main](https://github.com/MinhPham204/studymap-admin/tree/main) opens the branch directly.
