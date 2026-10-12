"use client";

import DataTable from "@/app/components/DataTable";
import {
  FileInfoResponse,
  storageService,
} from "@/app/services/storageService";
import { ApiResponse } from "@/app/services/profileUserService";
import { Button, Space, Tooltip, message } from "antd";
import { DownloadOutlined, EyeOutlined } from "@ant-design/icons";
import { use, useEffect, useState } from "react";
import PageContent from "@/app/components/PageContent";

export default function RoadmapStoragesPage({
  params,
}: {
  params: Promise<{ teacherId: string; roadmapId: string }>;
}) {
  const { teacherId, roadmapId } = use(params);

  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return "0 Bytes";
    const k = 1024;
    const sizes = ["Bytes", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
  };

  const columns = [
    {
      title: "File ID",
      dataIndex: "fileId",
      key: "fileId",
      ellipsis: true,
      width: 120,
      render: (text: string) => (
        <Tooltip title={text}>
          <span className="text-xs font-mono text-gray-400">{text || "-"}</span>
        </Tooltip>
      ),
    },
    {
      title: "File Name",
      dataIndex: "originalName",
      key: "originalName",
      ellipsis: true,
      render: (text: string, record: FileInfoResponse) => (
        <Tooltip title={text}>
          <span>{text || "-"}</span>
        </Tooltip>
      ),
    },
    {
      title: "Size",
      dataIndex: "size",
      key: "size",
      width: 100,
      render: (size: number) => formatFileSize(size),
    },

    {
      title: "Created At",
      dataIndex: "createdAt",
      key: "createdAt",
      width: 150,
      render: (text: string | null) =>
        text ? new Date(text).toLocaleString() : "-",
    },
    {
      title: "Actions",
      key: "actions",
      width: 120,
      fixed: "right" as const,
      render: (_: unknown, record: FileInfoResponse) => (
        <Space>
          <Tooltip title="Download file">
            <Button
              type="link"
              icon={<DownloadOutlined />}
              onClick={() => handleDownload(record)}
            />
          </Tooltip>
          <Tooltip title="View file info">
            <Button
              type="link"
              icon={<EyeOutlined />}
              onClick={() => handleViewInfo(record)}
            />
          </Tooltip>
        </Space>
      ),
    },
  ];

  const [isLoading, setIsLoading] = useState(true);
  const [data, setData] = useState<FileInfoResponse[]>([]);
  const [searchText, setSearchText] = useState("");

  const loadFiles = async (search = "") => {
    setIsLoading(true);
    try {
      const response = await storageService.getFilesByRoadmapId(
        roadmapId,
        search,
        0,
        1000,
      );

      setData(response.data || []);
    } catch (error: any) {
      console.error("Failed to load files:", error);
      message.error(error.message || "Failed to load files");
    } finally {
      setIsLoading(false);
    }
  };

  const handleDownload = async (record: FileInfoResponse) => {
    try {
      await storageService.downloadFromUrl(
        record.downloadUrl,
        record.originalName,
      );
    } catch (error) {
      message.error("Failed to download file");
    }
  };

  const handleViewInfo = async (record: FileInfoResponse) => {
    try {
      const accessUrl = storageService.getAccessUrl(record.fileId);
      window.open(accessUrl, "_blank");
    } catch (error: any) {
      message.error(error.message || "Failed to get file info");
    }
  };

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      void loadFiles(searchText);
    }, 300);

    return () => window.clearTimeout(timeoutId);
  }, [roadmapId, searchText]);

  return (
    <PageContent
      title="Roadmap Storage Files"
      extra={<span>{data.length} files</span>}
    >
      <DataTable
        columns={columns}
        dataSource={data}
        rowKey="fileId"
        showSearch
        searchPlaceholder="Search files by name..."
        searchValue={searchText}
        onSearchChange={setSearchText}
        clientSideSearch={false}
        loading={isLoading}
        emptyText="No files found for this roadmap"
        pageSize={20}
      />
    </PageContent>
  );
}
