"use client";

import { useKeycloak } from "@react-keycloak/web";
import { useEffect } from "react";
import { Spin } from "antd";
import { useRouter } from "next/navigation";
import { FORBIDDEN_PATH } from "@/lib/authRoutes";
import { hasAdminAccess } from "@/lib/keycloakAuth";

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { keycloak, initialized } = useKeycloak();
  const router = useRouter();
  const isAdmin = initialized && hasAdminAccess(keycloak);

  useEffect(() => {
    if (!initialized) {
      return;
    }

    if (!keycloak.authenticated) {
      void keycloak.login({
        redirectUri: window.location.href,
      });
      return;
    }

    if (!isAdmin) {
      router.replace(FORBIDDEN_PATH);
    }
  }, [initialized, isAdmin, keycloak, router]);

  if (!initialized || !keycloak.authenticated) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <Spin size="large" description="Checking admin access..." />
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <Spin size="large" description="Redirecting..." />
      </div>
    );
  }

  return children;
}

export default ProtectedRoute;
