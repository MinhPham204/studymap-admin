"use client";

import { useKeycloak } from "@react-keycloak/web";
import { Button, Result, Spin } from "antd";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { ADMIN_HOME_PATH, FORBIDDEN_PATH } from "@/lib/authRoutes";
import { hasAdminAccess } from "@/lib/keycloakAuth";

export default function Home() {
  const { keycloak, initialized } = useKeycloak();
  const router = useRouter();

  useEffect(() => {
    if (!initialized) {
      return;
    }

    if (!keycloak.authenticated) {
      void keycloak.login({
        redirectUri: `${window.location.origin}${ADMIN_HOME_PATH}`,
      });
      return;
    }

    if (hasAdminAccess(keycloak)) {
      router.replace(ADMIN_HOME_PATH);
      return;
    }

    router.replace(FORBIDDEN_PATH);
  }, [initialized, keycloak, router]);

  if (!initialized || !keycloak.authenticated) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <Spin size="large" description="Redirecting to login..." />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-6">
      <Result
        status="403"
        title="Admin access required"
        subTitle="Your account is authenticated, but it does not have the ADMIN role for this application."
        extra={
          <Button
            type="primary"
            onClick={() => {
              void keycloak.logout({
                redirectUri: window.location.origin,
              });
            }}
          >
            Sign out
          </Button>
        }
      />
    </div>
  );
}
