"use client";

import { studentService, type Student } from "@/app/services/studentService";
import { DownloadOutlined, ReloadOutlined, UserOutlined } from "@ant-design/icons";
import { App, Avatar, Button, Space, Tag } from "antd";
import { useEffect, useState } from "react";
import DataTable from "../../../components/DataTable";
import PageContent from "../../../components/PageContent";
import {
  generateExcelFile,
  type ImportColumnConfig,
} from "../../../utils/excelUtils";

const getErrorMessage = (error: unknown) =>
  error instanceof Error ? error.message : "Something went wrong.";

const studentExportColumns: ImportColumnConfig[] = [
  { key: "name", header: "Name", required: true },
  { key: "email", header: "Email", required: true },
  { key: "userId", header: "User ID", required: true },
  { key: "status", header: "Status", required: false },
];

const columns = [
  {
    title: "Avatar",
    dataIndex: "avatar",
    key: "avatar",
    render: (avatar: string | undefined, record: Student) => (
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
    render: (status: Student["status"]) => (
      <Tag color={status === "active" ? "green" : "default"}>
        {status.toUpperCase()}
      </Tag>
    ),
  },
];

export default function StudentsPage() {
  const { message } = App.useApp();
  const [data, setData] = useState<Student[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [emailSearch, setEmailSearch] = useState("");

  const loadStudents = async (email?: string) => {
    setIsLoading(true);

    try {
      const students = await studentService.getStudents(email);
      setData(students);
    } catch (error) {
      message.error(getErrorMessage(error));
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      void loadStudents(emailSearch);
    }, 300);

    return () => window.clearTimeout(timeoutId);
  }, [emailSearch]);

  const handleExport = () => {
    const exportData = data.map((student) => ({
      name: student.name,
      email: student.email,
      userId: student.userId,
      status: student.status,
    }));

    generateExcelFile(
      exportData,
      studentExportColumns,
      "students_export.xlsx",
    );
    message.success("Exported students data");
  };

  return (
    <PageContent
      title="Students Management"
      extra={
        <Space>
          <Button
            icon={<ReloadOutlined />}
            onClick={() => void loadStudents(emailSearch)}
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
        emptyText="No students found from profile service"
      />
    </PageContent>
  );
}
