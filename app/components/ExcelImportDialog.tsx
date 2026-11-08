"use client";

import React, { useState } from "react";
import { Modal, Upload, Table, Tag, Button, Typography, Space } from "antd";
import {
  InboxOutlined,
  DownloadOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
} from "@ant-design/icons";
import type { UploadFile } from "antd";
import {
  parseExcelFile,
  downloadTemplate,
  type ImportColumnConfig,
  type ImportRow,
} from "../utils/excelUtils";

interface ExcelImportDialogProps {
  open: boolean;
  onCancel: () => void;
  onImport: (rows: ImportRow[]) => void;
  title: string;
  columns: ImportColumnConfig[];
  templateFileName: string;
}

const { Text } = Typography;
const { Dragger } = Upload;

export default function ExcelImportDialog({
  open,
  onCancel,
  onImport,
  title,
  columns,
  templateFileName,
}: ExcelImportDialogProps) {
  const [parsedRows, setParsedRows] = useState<ImportRow[]>([]);
  const [fileList, setFileList] = useState<UploadFile[]>([]);
  const [parsing, setParsing] = useState(false);

  const validRows = parsedRows.filter((r) => r._errors.length === 0);
  const invalidRows = parsedRows.filter((r) => r._errors.length > 0);

  const handleReset = () => {
    setParsedRows([]);
    setFileList([]);
    setParsing(false);
  };

  const handleCancel = () => {
    handleReset();
    onCancel();
  };

  const handleConfirm = () => {
    onImport(validRows);
    handleReset();
  };

  const handleFile = async (file: File) => {
    setParsing(true);
    try {
      const rows = await parseExcelFile(file, columns);
      setParsedRows(rows);
    } catch {
      setParsedRows([]);
    } finally {
      setParsing(false);
    }
  };

  const handleDownloadTemplate = () => {
    downloadTemplate(columns, templateFileName);
  };

  // Build preview table columns
  const previewColumns = [
    {
      title: "Row",
      dataIndex: "_rowIndex",
      key: "_rowIndex",
      width: 60,
    },
    ...columns.map((col) => ({
      title: col.header,
      dataIndex: col.key,
      key: col.key,
    })),
    {
      title: "Status",
      key: "_status",
      width: 250,
      render: (_: unknown, record: ImportRow) =>
        record._errors.length === 0 ? (
          <Tag icon={<CheckCircleOutlined />} color="success">
            Valid
          </Tag>
        ) : (
          <Space orientation="vertical" size={2}>
            {record._errors.map((err, i) => (
              <Tag icon={<CloseCircleOutlined />} color="error" key={i}>
                {err}
              </Tag>
            ))}
          </Space>
        ),
    },
  ];

  return (
    <Modal
      title={title}
      open={open}
      onCancel={handleCancel}
      width={800}
      footer={
        parsedRows.length > 0
          ? [
              <Button key="cancel" onClick={handleCancel}>
                Cancel
              </Button>,
              <Button
                key="confirm"
                type="primary"
                disabled={validRows.length === 0}
                onClick={handleConfirm}
              >
                Import {validRows.length} row{validRows.length !== 1 ? "s" : ""}
              </Button>,
            ]
          : [
              <Button key="cancel" onClick={handleCancel}>
                Cancel
              </Button>,
            ]
      }
      destroyOnHidden
    >
      {parsedRows.length === 0 ? (
        <div>
          <Dragger
            accept=".xlsx,.xls"
            fileList={fileList}
            maxCount={1}
            beforeUpload={(file) => {
              setFileList([file as unknown as UploadFile]);
              handleFile(file as unknown as File);
              return false; // prevent auto upload
            }}
            onRemove={() => {
              handleReset();
            }}
            disabled={parsing}
          >
            <p className="ant-upload-drag-icon">
              <InboxOutlined />
            </p>
            <p className="ant-upload-text">
              Click or drag an Excel file to this area
            </p>
            <p className="ant-upload-hint">
              Supports .xlsx and .xls files. First row must be column headers.
            </p>
          </Dragger>
          <div style={{ marginTop: 12, textAlign: "center" }}>
            <Button
              type="link"
              icon={<DownloadOutlined />}
              onClick={handleDownloadTemplate}
            >
              Download Template
            </Button>
          </div>
        </div>
      ) : (
        <div>
          <div
            style={{
              marginBottom: 16,
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            <Space>
              <Text>
                <Text strong>{validRows.length}</Text> of{" "}
                <Text strong>{parsedRows.length}</Text> rows valid
              </Text>
              {invalidRows.length > 0 && (
                <Text type="danger">
                  ({invalidRows.length} row
                  {invalidRows.length !== 1 ? "s" : ""} with errors)
                </Text>
              )}
            </Space>
            <Button size="small" onClick={handleReset}>
              Upload Different File
            </Button>
          </div>
          <Table
            columns={previewColumns}
            dataSource={parsedRows}
            rowKey="_rowIndex"
            size="small"
            pagination={{ pageSize: 10, showSizeChanger: true }}
            scroll={{ x: "max-content" }}
            rowClassName={(record: ImportRow) =>
              record._errors.length > 0 ? "import-row-error" : ""
            }
          />
          <style jsx global>{`
            .import-row-error {
              background-color: #fff2f0 !important;
            }
            .import-row-error:hover > td {
              background-color: #ffebe8 !important;
            }
          `}</style>
        </div>
      )}
    </Modal>
  );
}
