"use client";

import { useKeycloak } from "@react-keycloak/web";
import { Button, Result, Space } from "antd";
import { useRouter } from "next/navigation";
import { ADMIN_HOME_PATH } from "@/lib/authRoutes";

export default function ForbiddenPage() {
  const { keycloak } = useKeycloak();
  const router = useRouter();

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-6">
      <Result
        status="403"
        title="403"
        subTitle="You are signed in, but your account does not have ADMIN access to the admin console."
        extra={
          <Space>
            <Button
              onClick={() => {
                if (keycloak.authenticated) {
                  void keycloak.logout({
                    redirectUri: window.location.origin,
                  });
                  return;
                }

                router.replace("/");
              }}
            >
              Sign out
            </Button>
            <Button type="primary" onClick={() => router.replace(ADMIN_HOME_PATH)}>
              Retry admin access
            </Button>
          </Space>
        }
      />
    </div>
  );
}