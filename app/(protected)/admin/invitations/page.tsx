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
} from "@ant-design/icons";
import {
  Alert,
  App,
  Button,
  Card,
  Form,
  Input,
  Select,
  Space,
  Tag,
} from "antd";
import { useEffect, useState } from "react";
import DataTable from "../../../components/DataTable";
import PageContent from "../../../components/PageContent";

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
  const [form] = Form.useForm<InviteFormValues>();
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [emailSearch, setEmailSearch] = useState("");

  const loadInvitations = async (email = "") => {
    setLoading(true);
    try {
      const response = await invitationService.getInvitations({
        page: 0,
        pageSize: 10,
        email,
      });
      setInvitations(response.data);
    } catch (error) {
      message.error(getErrorMessage(error));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      void loadInvitations(emailSearch);
    }, 300);

    return () => window.clearTimeout(timeoutId);
  }, [emailSearch]);

  const handleInvite = async (values: InviteFormValues) => {
    setSubmitting(true);
    try {
      await invitationService.inviteMember(values);
      message.success("Invitation sent successfully.");
      form.resetFields();
      await loadInvitations(emailSearch);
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
      await loadInvitations(emailSearch);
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
      await loadInvitations(emailSearch);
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
              disabled={disabled || record.status === "CANCELLED"}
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
        <Card title="Invite a new member">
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
          <DataTable
            columns={columns}
            dataSource={invitations}
            rowKey="id"
            loading={loading}
            showSearch
            searchPlaceholder="Search invitation by email..."
            searchValue={emailSearch}
            onSearchChange={setEmailSearch}
            clientSideSearch={false}
            emptyText="No invitations have been created yet."
          />
        </Card>
      </Space>
    </PageContent>
  );
}
