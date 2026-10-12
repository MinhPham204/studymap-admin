import React from "react";
import AdminLayout from "../../components/AdminLayout";

export default function AdminRoutesLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <AdminLayout>{children}</AdminLayout>;
}
