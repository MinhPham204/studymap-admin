"use client";

import React, { useState } from "react";
import { Layout, Menu, Button, Drawer } from "antd";
import {
  DashboardOutlined,
  TeamOutlined,
  UserOutlined,
  MenuOutlined,
  MailOutlined,
  LogoutOutlined,
  TagsOutlined,
  CreditCardOutlined,
  SearchOutlined,
  CloudServerOutlined,
  AlertOutlined,
  AuditOutlined,
  CommentOutlined,
  FlagOutlined,
} from "@ant-design/icons";
import { useKeycloak } from "@react-keycloak/web";
import { useRouter, usePathname } from "next/navigation";
import { ADMIN_HOME_PATH } from "@/lib/authRoutes";

const { Header, Sider, Content } = Layout;

type TokenIdentity = {
  name?: string;
  preferred_username?: string;
  email?: string;
};

interface AdminLayoutProps {
  children: React.ReactNode;
}

const menuItems = [
  {
    key: "/admin",
    icon: <DashboardOutlined />,
    label: "Dashboard",
  },
  {
    key: "/admin/users",
    icon: <TeamOutlined />,
    label: "Users",
  },
  {
    key: "/admin/teachers",
    icon: <TeamOutlined />,
    label: "Teachers",
  },
  {
    key: "/admin/students",
    icon: <UserOutlined />,
    label: "Students",
  },
  {
    key: "/admin/invitations",
    icon: <MailOutlined />,
    label: "Invitations",
  },
  {
    key: "/admin/payment-catalog",
    icon: <CreditCardOutlined />,
    label: "Payment Catalog",
  },
  {
    key: "/admin/payment-support",
    icon: <SearchOutlined />,
    label: "Payment Support",
  },
  {
    key: "/admin/roadmap-storage",
    icon: <CloudServerOutlined />,
    label: "Roadmaps & Storage",
  },
  {
    key: "/admin/operations-jobs",
    icon: <AlertOutlined />,
    label: "Background Jobs",
  },
  {
    key: "/admin/operations-audit",
    icon: <AuditOutlined />,
    label: "Admin Audit Log",
  },
  {
    key: "/admin/community-submissions",
    icon: <CommentOutlined />,
    label: "Community Review",
  },
  {
    key: "/admin/community-reports",
    icon: <FlagOutlined />,
    label: "Community Reports",
  },
  {
    key: "/admin/roadmap-categories",
    icon: <TagsOutlined />,
    label: "Roadmap Categories",
  },
];

export default function AdminLayout({ children }: AdminLayoutProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const { keycloak } = useKeycloak();
  const router = useRouter();
  const pathname = usePathname();
  const tokenIdentity = keycloak.tokenParsed as TokenIdentity | undefined;
  const displayName =
    tokenIdentity?.name ||
    tokenIdentity?.preferred_username ||
    tokenIdentity?.email ||
    "Admin user";

  const handleMenuClick = (key: string) => {
    router.push(key);
    setMobileOpen(false);
  };

  const handleLogout = () => {
    void keycloak.logout({
      redirectUri: `${window.location.origin}${ADMIN_HOME_PATH}`,
    });
  };

  return (
    <Layout className="admin-shell" style={{ minHeight: "100vh" }}>
      {/* Desktop Sidebar */}
      <Sider
        trigger={null}
        collapsible
        collapsed={collapsed}
        breakpoint="lg"
        collapsedWidth={0}
        style={{
          background: "#fff",
          borderRight: "1px solid #f0f0f0",
          position: "fixed",
          left: 0,
          top: 0,
          bottom: 0,
          zIndex: 100,
        }}
        width={250}
        className="admin-sider"
      >
        <div
          className={`h-16 flex items-center justify-center border-b border-gray-200 font-bold ${
            collapsed ? "text-sm" : "text-lg"
          }`}
        >
          {collapsed ? "Admin" : "Roadmap Admin"}
        </div>
        <Menu
          mode="inline"
          selectedKeys={[pathname]}
          items={menuItems}
          onClick={({ key }) => handleMenuClick(key)}
          style={{ borderRight: 0 }}
        />
      </Sider>

      {/* Mobile Drawer */}
      <Drawer
        title="Menu"
        placement="left"
        open={mobileOpen}
        onClose={() => setMobileOpen(false)}
        size={250}
      >
        <Menu
          mode="inline"
          selectedKeys={[pathname]}
          items={menuItems}
          onClick={({ key }) => handleMenuClick(key)}
        />
      </Drawer>

      <Layout className={`${collapsed ? "ml-0" : "ml-[250px]"} transition-all`}>
        <Header
          style={{
            padding: "0 16px",
            background: "#fff",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderBottom: "1px solid #f0f0f0",
          }}
        >
          <div className="flex items-center gap-2">
            <Button
              type="text"
              icon={<MenuOutlined />}
              onClick={() => setMobileOpen(true)}
              style={{
                display: "none",
              }}
              className="mobile-menu-btn"
            />
            <Button
              type="text"
              icon={<MenuOutlined />}
              onClick={() => setCollapsed(!collapsed)}
              className="desktop-collapse-btn"
            />
          </div>
          <div className="flex items-center gap-3">
            <div className="hidden text-right md:block">
              <div className="text-sm font-semibold text-slate-800">
                {displayName}
              </div>
              <div className="text-xs text-slate-500">ADMIN</div>
            </div>
            <Button icon={<LogoutOutlined />} onClick={handleLogout}>
              Logout
            </Button>
          </div>
        </Header>
        <Content className="m-[24px] p-[24px] min-h-[280px]">
          {children}
        </Content>
      </Layout>

      <style jsx global>{`
        @media (max-width: 768px) {
          .admin-sider {
            display: none !important;
          }
          .mobile-menu-btn {
            display: block !important;
          }
          .desktop-collapse-btn {
            display: none !important;
          }
          .ant-layout {
            margin-left: 0 !important;
          }
        }
      `}</style>
    </Layout>
  );
}
