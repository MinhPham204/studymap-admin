"use client";

import {
  invitationRoleOptions,
  invitationService,
  invitationStatusColors,
  type Invitation,
  type InvitationRole,
} from "@/app/services/invitationService";
import {
  MailOutlined,
  ReloadOutlined,
  StopOutlined,
  UserAddOutlined,
  UploadOutlined,
} from "@ant-design/icons";
import {
  Alert,
  App,
  Button,
  Card,
  Form,
  Input,
  Table,
  Select,
  Space,
  Tag,
} from "antd";
import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import type { TablePaginationConfig } from "antd/es/table";
import PageContent from "../../../components/PageContent";
import ImportUsersDialog from "../../../components/ImportUsersDialog";

interface InviteFormValues {
  fullName?: string;
  email: string;
  role: InvitationRole;
}

const formatDateTime = (value: string) => {
  if (!value) return "";
  return new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
};

const getErrorMessage = (error: unknown) =>
  error instanceof Error ? error.message : "Something went wrong.";

export default function InvitationsPage() {
  const { message } = App.useApp();
  const searchParams = useSearchParams();
  const [form] = Form.useForm<InviteFormValues>();
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [emailSearch, setEmailSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<Invitation["status"] | undefined>(() => {
    const value = searchParams.get("status");
    return value === "PENDING" || value === "ACCEPTED" || value === "EXPIRED" || value === "REVOKED" ? value : undefined;
  });
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(10);
  const [total, setTotal] = useState(0);
  const [listError, setListError] = useState("");
  const [importOpen, setImportOpen] = useState(false);

  const loadInvitations = useCallback(async (email = emailSearch, pageNumber = page) => {
    setLoading(true);
    try {
      const response = await invitationService.getInvitations({
        page: pageNumber,
        pageSize,
        status: statusFilter,
        email,
      });
      setInvitations(response.data);
      setTotal(response.total);
      setListError("");
      if (!response.data.length && pageNumber > 0 && pageNumber * pageSize >= response.total) {
        const validPage = Math.max(0, Math.ceil(response.total / pageSize) - 1);
        setPage(validPage);
        // Changing page triggers the existing effect, which refetches the last valid page.
      }
    } catch (error) {
      setListError(getErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }, [emailSearch, page, pageSize, statusFilter]);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      void loadInvitations(emailSearch);
    }, 300);

    return () => window.clearTimeout(timeoutId);
  }, [emailSearch, page, pageSize, statusFilter, loadInvitations]);

  const handleInvite = async (values: InviteFormValues) => {
    setSubmitting(true);
    try {
      await invitationService.inviteMember(values);
      message.success("Invitation sent successfully.");
      form.resetFields();
      setPage(0);
      await loadInvitations(emailSearch, 0);
    } catch (error) {
      message.error(getErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  };

  const handleResend = async (id: string) => {
    setProcessingId(id);
    try {
      await invitationService.resendInvitation(id);
      message.success("Invitation resent.");
      await loadInvitations();
    } catch (error) {
      message.error(getErrorMessage(error));
    } finally {
      setProcessingId(null);
    }
  };

  const handleCancel = async (id: string) => {
    setProcessingId(id);
    try {
      await invitationService.cancelInvitation(id);
      message.success("Invitation cancelled.");
      await loadInvitations();
    } catch (error) {
      message.error(getErrorMessage(error));
    } finally {
      setProcessingId(null);
    }
  };

  const columns = [
    {
      title: "Member",
      key: "member",
      render: (_: unknown, record: Invitation) => (
        <div>
          <div style={{ fontWeight: 600 }}>{record.email}</div>
        </div>
      ),
    },
    {
      title: "Role",
      dataIndex: "role",
      render: (role: InvitationRole) => (
        <Tag color="blue">{role.toUpperCase()}</Tag>
      ),
    },
    {
      title: "Status",
      dataIndex: "status",
      render: (status: Invitation["status"]) => (
        <Tag color={invitationStatusColors[status]}>{status.toUpperCase()}</Tag>
      ),
    },

    {
      title: "Sent At",
      dataIndex: "createdAt",
      render: (value: string) => formatDateTime(value),
    },
    {
      title: "Expires At",
      dataIndex: "expiresAt",
      render: (value: string) => formatDateTime(value),
    },
    {
      title: "Actions",
      key: "actions",
      render: (_: unknown, record: Invitation) => {
        const disabled = processingId === record.id;

        return (
          <Space wrap>
            <Button
              type="link"
              icon={<ReloadOutlined />}
              disabled={disabled}
              onClick={() => handleResend(record.id)}
            >
              Resend
            </Button>
            <Button
              type="link"
              danger
              icon={<StopOutlined />}
              disabled={disabled || record.status !== "PENDING"}
              onClick={() => handleCancel(record.id)}
            >
              Cancel
            </Button>
          </Space>
        );
      },
    },
  ];

  return (
    <PageContent title="Invitation Management">
      <Space orientation="vertical" size="large" style={{ width: "100%" }}>
        <Card title="Invite a new member" extra={<Button icon={<UploadOutlined />} onClick={() => setImportOpen(true)}>Import Users</Button>}>
          <Form form={form} layout="vertical" onFinish={handleInvite}>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Form.Item
                label="Email"
                name="email"
                rules={[
                  { required: true, message: "Please enter member email" },
                  { type: "email", message: "Please enter a valid email" },
                ]}
              >
                <Input
                  prefix={<MailOutlined />}
                  placeholder="member@example.com"
                />
              </Form.Item>

              <Form.Item
                label="Role"
                name="role"
                initialValue="STUDENT"
                rules={[{ required: true, message: "Please select a role" }]}
              >
                <Select
                  options={invitationRoleOptions}
                  placeholder="Select role"
                />
              </Form.Item>
            </div>

            <Button
              htmlType="submit"
              type="primary"
              icon={<UserAddOutlined />}
              loading={submitting}
            >
              Send Invitation
            </Button>
          </Form>
        </Card>

        <Card title="Invitation list">
          {listError && <Alert type="error" showIcon title="Could not load invitations" description={listError} action={<Button size="small" onClick={() => void loadInvitations()}>Try again</Button>} />}
          <div className="admin-invitation-filters">
            <Input.Search
              aria-label="Search invitation by email"
              placeholder="Search invitation by email..."
              allowClear
              value={emailSearch}
              onChange={(event) => { setEmailSearch(event.target.value); setPage(0); }}
            />
            <Select
              aria-label="Filter invitation status"
              allowClear
              placeholder="All statuses"
              value={statusFilter}
              onChange={(value) => { setStatusFilter(value); setPage(0); }}
              options={[
                { value: "PENDING", label: "Pending" },
                { value: "ACCEPTED", label: "Accepted" },
                { value: "EXPIRED", label: "Expired" },
                { value: "REVOKED", label: "Revoked" },
              ]}
            />
          </div>
          <Table
            columns={columns}
            dataSource={invitations}
            rowKey="id"
            loading={loading}
            onChange={(pagination: TablePaginationConfig) => {
              if (pagination.pageSize && pagination.pageSize !== pageSize) {
                setPageSize(pagination.pageSize);
                setPage(0);
              } else if (pagination.current) setPage(pagination.current - 1);
            }}
            pagination={{
              current: page + 1, pageSize, total, showSizeChanger: true,
              pageSizeOptions: [10, 20, 50],
              showTotal: (count, range) => `${range[0]}–${range[1]} / ${count}`,
            }}
            scroll={{ x: "max-content" }}
            locale={{ emptyText: emailSearch || statusFilter ? "No invitations match the selected filters." : "No invitations have been created yet." }}
          />
        </Card>
      </Space>
      <ImportUsersDialog open={importOpen} onClose={() => setImportOpen(false)} onCompleted={() => loadInvitations(emailSearch, page)} />
    </PageContent>
  );
}
