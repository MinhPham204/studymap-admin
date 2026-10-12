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
          colorPrimary: "#1677ff",
          borderRadius: 6,
          fontFamily:
            '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
        },
        components: {
          Layout: {
            siderBg: "#ffffff",
            headerBg: "#ffffff",
            bodyBg: "#f5f5f5",
          },
          Menu: {
            itemBg: "#ffffff",
            itemSelectedBg: "#e6f4ff",
            itemSelectedColor: "#1677ff",
          },
          Table: {
            headerBg: "#fafafa",
            rowHoverBg: "#f5f5f5",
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
