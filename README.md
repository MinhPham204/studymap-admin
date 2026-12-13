# studymap-admin

Admin panel of [StudyMap](https://github.com/MinhPham204/studymap-platform), a learning platform built around visual roadmaps. Administrators use it to manage accounts and content, moderate the community, and support payments.

**Stack:** Next.js 16 (App Router) · React 18 · TypeScript 5 · Ant Design 6 · Tailwind CSS 4 · Keycloak

## Features

| Section | Route | Purpose |
| --- | --- | --- |
| Dashboard | `/admin` | Overview |
| Users | `/admin/users` | Search accounts, deactivate, view account history |
| Teachers and students | `/admin/teachers`, `/admin/students` | Look up people, a teacher's roadmaps and their files |
| Invitations | `/admin/invitations` | Invite by email, resend, revoke |
| Categories | `/admin/roadmap-categories` | Roadmap categories and groups |
| Community | `/admin/community-submissions`, `/admin/community-reports` | Approve posts, resolve reports |
| Plans and prices | `/admin/payment-catalog` | Publish plan and credit package versions |
| Payment support | `/admin/payment-support` | Search orders, payments and credits; handle support cases |
| Storage | `/admin/roadmap-storage` | Storage used and file health |
| Operations | `/admin/operations-jobs`, `/admin/operations-audit` | Failed jobs, log of admin actions |

Only accounts with the `ADMIN` role can enter. Others are sent to `/forbidden`, and every backend service checks the role again.

## Getting started

You need Node.js 20.9+ and the backend running as described in the [platform setup guide](https://github.com/MinhPham204/studymap-platform#getting-started).

```bash
cp .env.example .env
npm install
npm run dev
```

Open http://localhost:4000. Keep this port, because it is the redirect URL registered in Keycloak. The local admin account is listed in the [local Keycloak guide](https://github.com/MinhPham204/studymap-platform/blob/main/keycloak/README.md).

### Environment variables

| Variable | Local value |
| --- | --- |
| `NEXT_PUBLIC_API_BASE_URL` | `http://localhost:8090`; gateway address, without a service path |
| `NEXT_PUBLIC_KEYCLOAK_URL` | `http://localhost:8080` |
| `NEXT_PUBLIC_KEYCLOAK_REALM` | `tech_map` |
| `NEXT_PUBLIC_KEYCLOAK_CLIENT_ID` | `memap-admin` |

These values are visible in the browser and fixed at build time.

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Development server on port 4000 |
| `npm run build` | Production build |
| `npm run start` | Serve the production build |
| `npm run lint` | ESLint |

The project has no automated tests yet.

To run it in Docker, pass the environment file explicitly, because the values are build arguments:

```bash
docker compose --env-file .env up -d --build
```

## Project structure

```text
app/(protected)/admin/   # Admin pages
app/services/            # Clients for the backend APIs
app/components/          # Tables, dialogs and layout
providers/               # Keycloak and Ant Design providers
lib/                     # Keycloak instance and role checks
constant/                # Gateway address
```
