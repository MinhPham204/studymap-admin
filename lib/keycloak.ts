import Keycloak from "keycloak-js";

const url = process.env.NEXT_PUBLIC_KEYCLOAK_URL;
const realm = process.env.NEXT_PUBLIC_KEYCLOAK_REALM;
const clientId = process.env.NEXT_PUBLIC_KEYCLOAK_CLIENT_ID;

if (!url || !realm || !clientId) {
  throw new Error(
    `Missing Keycloak env vars: ${[
      !url && "NEXT_PUBLIC_KEYCLOAK_URL",
      !realm && "NEXT_PUBLIC_KEYCLOAK_REALM",
      !clientId && "NEXT_PUBLIC_KEYCLOAK_CLIENT_ID",
    ]
      .filter(Boolean)
      .join(", ")}`,
  );
}

const keycloak = new Keycloak({ url, realm, clientId });

// Next.js dev Strict Mode mounts client providers twice to detect unsafe effects.
// The legacy @react-keycloak provider calls init() on every mount, while a
// Keycloak instance only permits initialization once. Keep the initialization
// promise for this browser module and share it across provider remounts.
const initialize = keycloak.init.bind(keycloak);
let initialization: ReturnType<typeof initialize> | undefined;
keycloak.init = (...args) => {
  initialization ??= initialize(...args);
  return initialization;
};

export default keycloak;
