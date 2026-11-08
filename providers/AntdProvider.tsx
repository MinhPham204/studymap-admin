"use client";

import React from "react";
import { ConfigProvider, theme } from "antd";
import { App as AntApp } from "antd";

export default function AntdProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <ConfigProvider
      theme={{
        algorithm: theme.defaultAlgorithm,
        token: {
          colorPrimary: "#0ea5e9",
          colorInfo: "#0369a1",
          colorSuccess: "#16a34a",
          colorWarning: "#d97706",
          colorError: "#dc2626",
          colorText: "#0f172a",
          colorTextSecondary: "#475569",
          colorBorder: "#e2e8f0",
          colorBgLayout: "#f8fafc",
          borderRadius: 8,
          fontFamily: 'var(--font-dm-sans), "DM Sans", sans-serif',
        },
        components: {
          Layout: {
            siderBg: "#ffffff",
            headerBg: "#ffffff",
            bodyBg: "#f8fafc",
          },
          Menu: {
            itemBg: "#ffffff",
            itemSelectedBg: "#e0f2fe",
            itemSelectedColor: "#0369a1",
            itemHoverBg: "#f1f5f9",
          },
          Table: {
            headerBg: "#f8fafc",
            rowHoverBg: "#f0f9ff",
            borderColor: "#e2e8f0",
          },
          Card: {
            paddingLG: 24,
          },
        },
      }}
    >
      <AntApp>{children}</AntApp>
    </ConfigProvider>
  );
}
