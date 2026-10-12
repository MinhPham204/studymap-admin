"use client";

import DataTable from "@/app/components/DataTable";
import PageContent from "@/app/components/PageContent";
import { RoadmapResponse, roadmapService } from "@/app/services/roadmapService";
import { Button, Space, Tooltip } from "antd";
import { use, useEffect, useState } from "react";
import { useRouter } from "next/navigation";

export default function RoadmapsPage({
  params,
}: {
  params: Promise<{ teacherId: string }>;
}) {
  const { teacherId } = use(params);

  const router = useRouter();

  const columns = [
    { title: "ID", dataIndex: "id", key: "id" },
    { title: "Roadmap Name", dataIndex: "name", key: "name" },
    {
      title: "Description",
      dataIndex: "description",
      key: "description",
      render: (text: string) => (
        <Tooltip title={text}>
          {text?.length > 50 ? text.substring(0, 50) + "..." : text}
        </Tooltip>
      ),
    },
    {
      title: "Scope",
      dataIndex: "scope",
      key: "scope",
    },
    {
      title: "Category",
      dataIndex: ["category", "name"],
      key: "category",
    },
    {
      title: "Permission",
      dataIndex: "permission",
      key: "permission",
    },
    {
      title: "Total Stars",
      dataIndex: "totalStar",
      key: "totalStar",
    },
    {
      title: "Actions",
      fixed: "right" as const,
      key: "actions",
      render: (_: unknown, record: RoadmapResponse) => (
        <Space>
          <Button
            type="link"
            onClick={() =>
              router.push(
                `/admin/teachers/${teacherId}/roadmaps/${record.id}/storages`,
              )
            }
          >
            Resource
          </Button>
        </Space>
      ),
    },
  ];

  const [isLoading, setIsLoading] = useState(true);
  const [data, setData] = useState<RoadmapResponse[]>([]);
  const [searchText, setSearchText] = useState("");

  const loadRoadmaps = async (search = "") => {
    setIsLoading(true);
    try {
      const response = await roadmapService.getRoadmapsByTeacherId(
        teacherId,
        search,
      );
      setData(response.data);
    } catch (error) {
      console.error("Failed to load roadmaps:", error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      void loadRoadmaps(searchText);
    }, 300);

    return () => window.clearTimeout(timeoutId);
  }, [teacherId, searchText]);

  return (
    <PageContent title="Teacher Roadmaps">
      <DataTable
        columns={columns}
        dataSource={data}
        rowKey="id"
        showSearch
        searchPlaceholder="Search roadmaps..."
        searchValue={searchText}
        onSearchChange={setSearchText}
        clientSideSearch={false}
        loading={isLoading}
        emptyText="No roadmaps found"
      />
    </PageContent>
  );
}
