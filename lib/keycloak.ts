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

export default keycloak;
