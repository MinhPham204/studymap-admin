"use client";

import { studentService } from "@/app/services/studentService";
import { teacherService } from "@/app/services/teacherService";
import {
  BarChartOutlined,
  ReloadOutlined,
  TeamOutlined,
  UserOutlined,
} from "@ant-design/icons";
import {
  App,
  Button,
  Card,
  Col,
  Progress,
  Row,
  Space,
  Statistic,
  Typography,
} from "antd";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import PageContent from "../../components/PageContent";

const { Paragraph, Text, Title } = Typography;

const getErrorMessage = (error: unknown) =>
  error instanceof Error ? error.message : "Something went wrong.";

export default function AdminDashboardPage() {
  const { message } = App.useApp();
  const router = useRouter();
  const [studentCount, setStudentCount] = useState(0);
  const [teacherCount, setTeacherCount] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<string>("");

  const totalUsers = studentCount + teacherCount;
  const studentRatio =
    totalUsers > 0 ? Math.round((studentCount / totalUsers) * 100) : 0;

  const loadSummary = async () => {
    setIsLoading(true);

    try {
      const [students, teachers] = await Promise.all([
        studentService.getStudentCount(),
        teacherService.getTeacherCount(),
      ]);

      setStudentCount(students);
      setTeacherCount(teachers);
      setLastUpdated(new Date().toLocaleString());
    } catch (error) {
      message.error(getErrorMessage(error));
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void loadSummary();
  }, []);

  return (
    <PageContent
      title="Dashboard"
      extra={
        <Button icon={<ReloadOutlined />} onClick={() => void loadSummary()}>
          Refresh
        </Button>
      }
    >
      <Space orientation="vertical" size="large" style={{ width: "100%" }}>
        <Row gutter={[16, 16]}>
          <Col xs={24} md={12} xl={8}>
            <Card loading={isLoading}>
              <Statistic
                title="Students"
                value={studentCount}
                prefix={<UserOutlined style={{ color: "#1677ff" }} />}
              />
            </Card>
          </Col>

          <Col xs={24} md={12} xl={8}>
            <Card loading={isLoading}>
              <Statistic
                title="Teachers"
                value={teacherCount}
                prefix={<TeamOutlined style={{ color: "#52c41a" }} />}
              />
            </Card>
          </Col>

          <Col xs={24} md={24} xl={8}>
            <Card loading={isLoading}>
              <Statistic
                title="Total users"
                value={totalUsers}
                prefix={<BarChartOutlined style={{ color: "#722ed1" }} />}
              />
            </Card>
          </Col>
        </Row>

        <Row gutter={[16, 16]}>
          <Col xs={24} xl={14}>
            <Card title="User distribution" loading={isLoading}>
              <Progress
                percent={studentRatio}
                strokeColor="#1677ff"
                railColor="#52c41a"
                format={(percent) => `${percent ?? 0}% students`}
              />

              <div style={{ display: "grid", gap: 12, marginTop: 16 }}>
                <div
                  style={{ display: "flex", justifyContent: "space-between" }}
                >
                  <Text>Students</Text>
                  <Text strong>{studentCount}</Text>
                </div>
                <div
                  style={{ display: "flex", justifyContent: "space-between" }}
                >
                  <Text>Teachers</Text>
                  <Text strong>{teacherCount}</Text>
                </div>
                <div
                  style={{ display: "flex", justifyContent: "space-between" }}
                >
                  <Text>Total</Text>
                  <Text strong>{totalUsers}</Text>
                </div>
              </div>
            </Card>
          </Col>

          <Col xs={24} xl={10}>
            <Card title="Overview" loading={isLoading}>
              <Title level={5}>Management summary</Title>
              <Paragraph type="secondary">
                Track the current number of students and teachers from the
                profile service and open each management screen from here.
              </Paragraph>

              <Space wrap>
                <Button
                  type="primary"
                  onClick={() => router.push("/admin/students")}
                >
                  View students
                </Button>
                <Button onClick={() => router.push("/admin/teachers")}>
                  View teachers
                </Button>
              </Space>

              {lastUpdated ? (
                <Paragraph
                  type="secondary"
                  style={{ marginTop: 16, marginBottom: 0 }}
                >
                  Last updated: {lastUpdated}
                </Paragraph>
              ) : null}
            </Card>
          </Col>
        </Row>
      </Space>
    </PageContent>
  );
}
