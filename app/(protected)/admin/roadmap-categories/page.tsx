"use client";

import {
  roadmapCategoryService,
  UNGROUPED_CATEGORY_ID,
  type RoadmapCategory,
  type RoadmapCategoryGroup,
  type CreateRoadmapCategoryPayload,
} from "@/app/services/roadmapCategoryService";
import {
  DeleteOutlined,
  EditOutlined,
  PlusOutlined,
  TagsOutlined,
} from "@ant-design/icons";
import {
  Alert,
  App,
  Button,
  Card,
  Form,
  Input,
  Modal,
  Popconfirm,
  Select,
  Space,
  Tooltip,
} from "antd";
import { useCallback, useEffect, useState } from "react";
import DataTable from "../../../components/DataTable";
import PageContent from "../../../components/PageContent";

const getErrorMessage = (error: unknown) =>
  error instanceof Error ? error.message : "Something went wrong.";

export default function RoadmapCategoriesPage() {
  const { message } = App.useApp();
  const [createForm] = Form.useForm<CreateRoadmapCategoryPayload>();
  const [editForm] = Form.useForm<CreateRoadmapCategoryPayload>();
  const [groupForm] = Form.useForm<{ name: string }>();

  const [categories, setCategories] = useState<RoadmapCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [editTarget, setEditTarget] = useState<RoadmapCategory | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [searchText, setSearchText] = useState("");
  const [groups, setGroups] = useState<RoadmapCategoryGroup[]>([]);
  const [groupsLoading, setGroupsLoading] = useState(true);
  const [groupsError, setGroupsError] = useState<string | null>(null);
  const [groupDialogOpen, setGroupDialogOpen] = useState(false);
  const [creatingGroup, setCreatingGroup] = useState(false);

  const loadCategories = useCallback(async (search = "") => {
    setLoading(true);
    try {
      const data = await roadmapCategoryService.getAll(search);
      setCategories(data);
    } catch (error) {
      message.error(getErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }, [message]);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      void loadCategories(searchText);
    }, 300);

    return () => window.clearTimeout(timeoutId);
  }, [loadCategories, searchText]);

  const loadGroups = useCallback(async () => {
    setGroupsLoading(true);
    setGroupsError(null);
    try {
      setGroups(await roadmapCategoryService.getGroups());
    } catch (error) {
      setGroupsError(getErrorMessage(error));
    } finally {
      setGroupsLoading(false);
    }
  }, []);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => void loadGroups(), 0);
    return () => window.clearTimeout(timeoutId);
  }, [loadGroups]);

  const groupOptions = groups
    .filter(({ id }) => id !== UNGROUPED_CATEGORY_ID)
    .map(({ id, name }) => ({ value: id, label: name }));

  const handleCreateGroup = async ({ name }: { name: string }) => {
    setCreatingGroup(true);
    try {
      const group = await roadmapCategoryService.createGroup(name.trim());
      setGroups((current) => [...current, group]);
      createForm.setFieldValue("groupId", group.id);
      setGroupDialogOpen(false);
      message.success("Category group created successfully.");
    } catch (error) {
      message.error(getErrorMessage(error));
    } finally {
      setCreatingGroup(false);
    }
  };

  const groupField = (
    <Form.Item
      label="Group"
      name="groupId"
      rules={[{ required: true, message: "Please select a category group" }]}
    >
      <Select
        options={groupOptions}
        loading={groupsLoading}
        disabled={groupsLoading || Boolean(groupsError) || groupOptions.length === 0}
        placeholder={groupOptions.length || groupsLoading || groupsError ? "Select a category group" : "Create a group first"}
        showSearch={{ optionFilterProp: "label" }}
      />
    </Form.Item>
  );

  const handleCreate = async (values: CreateRoadmapCategoryPayload) => {
    setSubmitting(true);
    try {
      await roadmapCategoryService.create(values);
      message.success("Roadmap category created successfully.");
      createForm.resetFields();
      await loadCategories(searchText);
    } catch (error) {
      message.error(getErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  };

  const openEditModal = (record: RoadmapCategory) => {
    setEditTarget(record);
    editForm.setFieldsValue({
      name: record.name,
      description: record.description,
      groupId: record.groupId === UNGROUPED_CATEGORY_ID ? undefined : record.groupId ?? undefined,
    });
  };

  const handleUpdate = async (values: CreateRoadmapCategoryPayload) => {
    if (!editTarget) return;
    setSubmitting(true);
    try {
      await roadmapCategoryService.update(editTarget.id, values);
      message.success("Roadmap category updated successfully.");
      setEditTarget(null);
      editForm.resetFields();
      await loadCategories(searchText);
    } catch (error) {
      message.error(getErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    try {
      await roadmapCategoryService.remove(id);
      message.success("Roadmap category deleted.");
      await loadCategories(searchText);
    } catch (error) {
      message.error(getErrorMessage(error));
    } finally {
      setDeletingId(null);
    }
  };

  const columns = [
    {
      title: "Name",
      dataIndex: "name",
      key: "name",
      render: (name: string) => (
        <span style={{ fontWeight: 600 }}>{name}</span>
      ),
    },
    {
      title: "Description",
      dataIndex: "description",
      key: "description",
    },
    {
      title: "Group",
      dataIndex: "groupName",
      key: "groupName",
      render: (name: string | null | undefined, record: RoadmapCategory) =>
        record.groupId === UNGROUPED_CATEGORY_ID ? "Ungrouped" : name || "Ungrouped",
    },
    {
      title: "Actions",
      key: "actions",
      render: (_: unknown, record: RoadmapCategory) => (
        <Space>
          <Tooltip title="Edit">
            <Button
              type="link"
              icon={<EditOutlined />}
              onClick={() => openEditModal(record)}
            >
              Edit
            </Button>
          </Tooltip>
          <Popconfirm
            title="Delete category"
            description="Are you sure you want to delete this category?"
            okText="Delete"
            okButtonProps={{ danger: true }}
            cancelText="Cancel"
            onConfirm={() => handleDelete(record.id)}
          >
            <Button
              type="link"
              danger
              icon={<DeleteOutlined />}
              loading={deletingId === record.id}
            >
              Delete
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <PageContent title="Roadmap Category Management">
      <Space orientation="vertical" size="large" style={{ width: "100%" }}>
        {/* Create form */}
        <Card
          title={
            <Space>
              <PlusOutlined />
              Add New Category
            </Space>
          }
        >
          {groupsError && (
            <Alert
              type="error"
              showIcon
              title={groupsError}
              action={<Button size="small" onClick={() => void loadGroups()}>Retry</Button>}
              className="mb-4"
            />
          )}
          <Form name="createCategory" form={createForm} layout="vertical" onFinish={handleCreate}>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Form.Item
                label="Name"
                name="name"
                rules={[
                  { required: true, message: "Please enter category name" },
                  { whitespace: true, message: "Name cannot be blank" },
                ]}
              >
                <Input
                  prefix={<TagsOutlined />}
                  placeholder="e.g. Frontend, Backend, DevOps"
                />
              </Form.Item>
              <Form.Item
                label="Description"
                name="description"
                rules={[
                  { required: true, message: "Please enter a description" },
                  { whitespace: true, message: "Description cannot be blank" },
                ]}
              >
                <Input placeholder="Short description of this category" />
              </Form.Item>
              <div className="flex items-end gap-2">
                <div className="min-w-0 flex-1">{groupField}</div>
                <Button
                  className="mb-6"
                  icon={<PlusOutlined />}
                  disabled={groupsLoading || Boolean(groupsError)}
                  onClick={() => setGroupDialogOpen(true)}
                >
                  Add Group
                </Button>
              </div>
            </div>
            <Form.Item>
              <Button
                type="primary"
                htmlType="submit"
                icon={<PlusOutlined />}
                loading={submitting && !editTarget}
                disabled={groupsLoading || Boolean(groupsError) || groupOptions.length === 0}
              >
                Create Category
              </Button>
            </Form.Item>
          </Form>
        </Card>

        {/* Category list */}
        <Card title="All Roadmap Categories">
          <DataTable
            columns={columns}
            dataSource={categories}
            loading={loading}
            rowKey="id"
            showSearch
            searchPlaceholder="Search categories..."
            searchValue={searchText}
            onSearchChange={setSearchText}
            clientSideSearch={false}
            emptyText="No roadmap categories found."
          />
        </Card>
      </Space>

      <Modal
        title="Add Category Group"
        open={groupDialogOpen}
        onOk={() => groupForm.submit()}
        onCancel={() => setGroupDialogOpen(false)}
        okText="Create Group"
        confirmLoading={creatingGroup}
        cancelButtonProps={{ disabled: creatingGroup }}
        closable={!creatingGroup}
        keyboard={!creatingGroup}
        mask={{ closable: !creatingGroup }}
        destroyOnHidden
      >
        <Form name="createCategoryGroup" form={groupForm} layout="vertical" onFinish={handleCreateGroup} preserve={false}>
          <Form.Item
            label="Group Name"
            name="name"
            rules={[{ required: true, whitespace: true, message: "Please enter a group name" }]}
          >
            <Input />
          </Form.Item>
        </Form>
      </Modal>

      {/* Edit modal */}
      <Modal
        title="Edit Roadmap Category"
        open={editTarget !== null}
        onCancel={() => {
          setEditTarget(null);
          editForm.resetFields();
        }}
        footer={null}
        destroyOnHidden
      >
        <Form
          name="editCategory"
          form={editForm}
          layout="vertical"
          onFinish={handleUpdate}
          style={{ marginTop: 16 }}
        >
          <Form.Item
            label="Name"
            name="name"
            rules={[
              { required: true, message: "Please enter category name" },
              { whitespace: true, message: "Name cannot be blank" },
            ]}
          >
            <Input prefix={<TagsOutlined />} />
          </Form.Item>
          <Form.Item
            label="Description"
            name="description"
            rules={[
              { required: true, message: "Please enter a description" },
              { whitespace: true, message: "Description cannot be blank" },
            ]}
          >
            <Input />
          </Form.Item>
          {groupField}
          <Form.Item style={{ marginBottom: 0, textAlign: "right" }}>
            <Space>
              <Button
                onClick={() => {
                  setEditTarget(null);
                  editForm.resetFields();
                }}
              >
                Cancel
              </Button>
              <Button
                type="primary"
                htmlType="submit"
                loading={submitting}
                disabled={groupsLoading || Boolean(groupsError) || groupOptions.length === 0}
              >
                Save Changes
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>
    </PageContent>
  );
}
