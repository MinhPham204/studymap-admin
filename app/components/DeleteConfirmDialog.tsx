"use client";

import { Modal } from "antd";
import { ExclamationCircleOutlined } from "@ant-design/icons";

interface DeleteConfirmDialogProps {
  open: boolean;
  onCancel: () => void;
  onConfirm: () => void;
  title?: string;
  itemName?: string;
  isLoading?: boolean;
}

export default function DeleteConfirmDialog({
  open,
  onCancel,
  onConfirm,
  title = "Confirm Delete",
  itemName = "this item",
  isLoading,
}: DeleteConfirmDialogProps) {
  return (
    <Modal
      title={
        <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <ExclamationCircleOutlined
            style={{ color: "#faad14", fontSize: 20 }}
          />
          {title}
        </span>
      }
      open={open}
      onCancel={onCancel}
      onOk={onConfirm}
      okText="Delete"
      okButtonProps={{ danger: true }}
      confirmLoading={isLoading}
    >
      <p>Are you sure you want to delete {itemName}?</p>
      <p style={{ color: "#666", fontSize: 14 }}>
        This action cannot be undone.
      </p>
    </Modal>
  );
}
