"use client";

import { teacherService, type Teacher } from "@/app/services/teacherService";
import { App, Avatar, Button, Space, Tag, message } from "antd";
import {
  DownloadOutlined,
  ReloadOutlined,
  UserOutlined,
} from "@ant-design/icons";
import { useEffect, useState } from "react";
import DataTable from "../../../components/DataTable";
import PageContent from "../../../components/PageContent";
import {
  generateExcelFile,
  type ImportColumnConfig,
} from "../../../utils/excelUtils";
import { useRouter } from "next/navigation";

const getErrorMessage = (error: unknown) =>
  error instanceof Error ? error.message : "Something went wrong.";

const teacherExportColumns: ImportColumnConfig[] = [
  { key: "name", header: "Name", required: true },
  { key: "email", header: "Email", required: true },
  { key: "userId", header: "User ID", required: true },
  { key: "status", header: "Status", required: false },
];

export default function TeachersPage() {
  const { message } = App.useApp();
  const [data, setData] = useState<Teacher[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [emailSearch, setEmailSearch] = useState("");
  const router = useRouter();

  const columns = [
    {
      title: "Avatar",
      dataIndex: "avatar",
      key: "avatar",
      render: (avatar: string | undefined, record: Teacher) => (
        <Avatar src={avatar} icon={<UserOutlined />}>
          {record.name.charAt(0).toUpperCase()}
        </Avatar>
      ),
    },
    {
      title: "Name",
      dataIndex: "name",
      sorter: true,
    },
    {
      title: "Email",
      dataIndex: "email",
    },
    {
      title: "User ID",
      dataIndex: "userId",
    },
    {
      title: "Status",
      dataIndex: "status",
      render: (status: Teacher["status"]) => (
        <Tag color={status === "active" ? "green" : "default"}>
          {status.toUpperCase()}
        </Tag>
      ),
    },
    {
      title: "Actions",
      key: "actions",
      render: (_: any, record: Teacher) => (
        <Space>
          <Button
            type="link"
            onClick={() => router.push(`/admin/teachers/${record.id}/roadmaps`)}
          >
            Roadmaps
          </Button>
        </Space>
      ),
    },
  ];

  const loadTeachers = async (email?: string) => {
    setIsLoading(true);

    try {
      const teachers = await teacherService.getTeachers(email);
      setData(teachers);
    } catch (error) {
      message.error(getErrorMessage(error));
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      void loadTeachers(emailSearch);
    }, 300);

    return () => window.clearTimeout(timeoutId);
  }, [emailSearch]);

  const handleExport = () => {
    const exportData = data.map((teacher) => ({
      name: teacher.name,
      email: teacher.email,
      userId: teacher.userId,
      status: teacher.status,
    }));

    generateExcelFile(exportData, teacherExportColumns, "teachers_export.xlsx");
    message.success("Exported teachers data");
  };

  return (
    <PageContent
      title="Teachers Management"
      extra={
        <Space>
          <Button
            icon={<ReloadOutlined />}
            onClick={() => void loadTeachers(emailSearch)}
          >
            Refresh
          </Button>
          <Button
            icon={<DownloadOutlined />}
            onClick={handleExport}
            disabled={!data.length}
          >
            Export Excel
          </Button>
        </Space>
      }
    >
      <DataTable
        columns={columns}
        dataSource={data}
        rowKey="id"
        showSearch
        searchPlaceholder="Search by email..."
        searchValue={emailSearch}
        onSearchChange={setEmailSearch}
        clientSideSearch={false}
        loading={isLoading}
        emptyText="No teachers found from profile service"
      />
    </PageContent>
  );
}
