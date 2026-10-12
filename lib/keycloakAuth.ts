import type Keycloak from 'keycloak-js';

type TokenRoleMap = {
  realm_access?: {
    roles?: unknown;
  };
  resource_access?: Record<string, { roles?: unknown } | undefined>;
};

const ADMIN_ROLE_NAMES = new Set(['ADMIN', 'admin']);

const toRoleSet = (roles: unknown): Set<string> => {
  if (!Array.isArray(roles)) {
    return new Set();
  }

  return new Set(
    roles.filter((role): role is string => typeof role === 'string'),
  );
};

export const hasAdminAccess = (keycloak: Keycloak): boolean => {
  if (!keycloak.authenticated) {
    return false;
  }

  const token = keycloak.tokenParsed as TokenRoleMap | undefined;
  const realmRoles = toRoleSet(token?.realm_access?.roles);

  const clientRoles = Object.values(token?.resource_access ?? {}).flatMap(
    (access) => [...toRoleSet(access?.roles)],
  );

  for (const roleName of ADMIN_ROLE_NAMES) {
    if (
      realmRoles.has(roleName) ||
      clientRoles.includes(roleName) ||
      keycloak.hasRealmRole(roleName)
    ) {
      return true;
    }
  }

  return false;
};
