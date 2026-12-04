export default function AdminRouteTemplate({
  children,
}: {
  children: React.ReactNode;
}) {
  return <div className="admin-route-transition">{children}</div>;
}
