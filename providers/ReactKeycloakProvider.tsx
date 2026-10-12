"use client";

import { ReactKeycloakProvider } from "@react-keycloak/web";
import keycloak from "@/lib/keycloak";

const eventLogger = (event: unknown, error: unknown) => {
  if (process.env.NODE_ENV !== "production") {
    console.log("Keycloak event:", event, error);
  }
};

export default function KeycloakProviders({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <ReactKeycloakProvider
      authClient={keycloak}
      initOptions={{
        onLoad: "check-sso",
        checkLoginIframe: false,
      }}
      onEvent={eventLogger}
    >
      {children}
    </ReactKeycloakProvider>
  );
}
