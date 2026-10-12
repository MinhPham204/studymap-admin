"use client";

import React, { useState, useMemo } from "react";
import { Table, Input, Spin, Empty } from "antd";
import { SearchOutlined } from "@ant-design/icons";

interface DataTableProps {
  columns: any[];
  dataSource: any[];
  rowKey?: string | ((record: any) => string);
  pageSize?: number;
  showSearch?: boolean;
  searchPlaceholder?: string;
  searchValue?: string;
  onSearchChange?: (value: string) => void;
  clientSideSearch?: boolean;
  loading?: boolean;
  emptyText?: string;
}

export default function DataTable({
  columns,
  dataSource,
  rowKey = "id",
  pageSize = 10,
  showSearch = true,
  searchPlaceholder = "Search...",
  searchValue,
  onSearchChange,
  clientSideSearch = true,
  loading = false,
  emptyText = "No data available",
}: DataTableProps) {
  const [searchText, setSearchText] = useState("");
  const [page, setPage] = useState(1);
  const [pageSizeState, setPageSizeState] = useState(pageSize);
  const effectiveSearchText = searchValue ?? searchText;

  // Filter data based on search text
  const filteredData = useMemo(() => {
    if (!clientSideSearch) return dataSource;
    if (!effectiveSearchText) return dataSource;

    const lowerSearch = effectiveSearchText.toLowerCase();
    return dataSource.filter((record) =>
      Object.values(record).some((value) =>
        String(value).toLowerCase().includes(lowerSearch),
      ),
    );
  }, [clientSideSearch, dataSource, effectiveSearchText]);

  // Handle search
  const handleSearch = (value: string) => {
    if (searchValue === undefined) {
      setSearchText(value);
    }
    onSearchChange?.(value);
    setPage(1);
  };

  // Handle table change (pagination, sorting)
  const handleTableChange = (pagination: any, _filters: any, sorter: any) => {
    setPage(pagination.current);
    setPageSizeState(pagination.pageSize);
  };

  return (
    <div>
      {showSearch && (
        <div style={{ marginBottom: 16 }}>
          <Input
            placeholder={searchPlaceholder}
            prefix={<SearchOutlined />}
            value={effectiveSearchText}
            onChange={(e) => handleSearch(e.target.value)}
            style={{ maxWidth: 300 }}
            allowClear
          />
        </div>
      )}
      <Spin spinning={loading}>
        <Table
          columns={columns}
          dataSource={filteredData}
          rowKey={rowKey}
          pagination={{
            current: page,
            pageSize: pageSizeState,
            showSizeChanger: true,
            showQuickJumper: true,
            pageSizeOptions: ["5", "10", "20", "50"],
            showTotal: (total, range) =>
              `${range[0]}-${range[1]} of ${total} items`,
          }}
          onChange={handleTableChange}
          scroll={{ x: "max-content" }}
          loading={loading}
          locale={{
            emptyText: (
              <Empty
                description={emptyText}
                image={Empty.PRESENTED_IMAGE_SIMPLE}
              />
            ),
          }}
        />
      </Spin>
    </div>
  );
}
