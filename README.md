# memap-admin-frontend

Admin panel for MeMap — user management, invitation management, roadmap oversight.

**Port:** `4000` (dev)

## Tech Stack

| Technology | Version | Purpose |
|---|---|---|
| Next.js | 16 (App Router) | Framework |
| TypeScript | 5.x | Language |
| Ant Design | 6.x | UI component library |
| Tailwind CSS | 4.x | Utility styling |
| Keycloak JS | — | Auth (`@react-keycloak/web`) |

## Project Structure

```
app/
├── (protected)/        # Admin-only routes (Keycloak guard)
│   ├── layout.tsx      # Auth gate — redirects non-admins
│   ├── users/          # User listing, search, management
│   ├── invitations/    # Send/revoke/resend invitations
│   └── roadmaps/       # Roadmap oversight
├── forbidden/          # 403 page
lib/
├── keycloak.ts         # Keycloak instance (NEXT_PUBLIC_* env vars)
├── keycloakAuth.ts     # hasAdminAccess() helper
providers/              # Context providers (Keycloak, Antd)
constant/               # Shared constants
```

## Running

```bash
cd memap-admin-frontend
yarn dev        # http://localhost:4000
yarn build
yarn lint
```

## Environment Variables

Create `.env.local`:

```env
NEXT_PUBLIC_KEYCLOAK_URL=http://localhost:8080
NEXT_PUBLIC_KEYCLOAK_REALM=memap
NEXT_PUBLIC_KEYCLOAK_CLIENT_ID=memap-admin-client
```

## Auth

Protected layout checks `hasAdminAccess(keycloak)` — users without ADMIN role are redirected to `/forbidden`. Non-authenticated users are redirected to Keycloak login.
