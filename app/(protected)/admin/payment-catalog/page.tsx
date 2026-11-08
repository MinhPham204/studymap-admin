'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  App,
  Badge,
  Button,
  Card,
  Col,
  Divider,
  Empty,
  Input,
  InputNumber,
  Modal,
  Row,
  Select,
  Skeleton,
  Space,
  Statistic,
  Switch,
  Table,
  Tag,
  Tooltip,
  Typography,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import {
  CheckOutlined,
  CreditCardOutlined,
  HistoryOutlined,
  PlusOutlined,
  ReloadOutlined,
  SafetyCertificateOutlined,
  ShopOutlined,
} from '@ant-design/icons';
import { CatalogRequestError, adminCatalogService } from '@/app/services/adminCatalogService';
import type {
  AdminCatalogHistory,
  AdminCatalogPlan,
  AdminCatalogSnapshot,
  AdminCreditPackage,
} from '@/app/services/adminCatalogService';

const { Paragraph, Text, Title } = Typography;
const currency = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 0 });
const dateTime = new Intl.DateTimeFormat('vi-VN', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Asia/Ho_Chi_Minh',
});

function money(value: number) {
  return `${currency.format(value)} ₫`;
}

function changed<T>(current: T, next: T) {
  return JSON.stringify(current) !== JSON.stringify(next);
}

function HistorySnapshot({ snapshot, title }: { snapshot: AdminCatalogSnapshot | null; title: string }) {
  if (!snapshot) {
    return <Card size="small" className="catalog-history-snapshot"><Text type="secondary">No earlier catalog snapshot</Text></Card>;
  }

  return (
    <Card size="small" title={<Space><span>{title}</span><Tag color="blue">v{snapshot.sequence}</Tag></Space>} className="catalog-history-snapshot">
      <div className="catalog-history-products">
        {snapshot.plans.filter((plan) => plan.planType === 'PRO').map((plan) => (
          <div className="catalog-history-product" key={plan.code}>
            <div><Text strong>{plan.displayName}</Text><Text type="secondary" className="catalog-history-code">{plan.code}</Text></div>
            <Text>{money(plan.amountVnd)} / {plan.periodCount} {plan.periodUnit === 'MONTH' ? 'tháng' : 'năm'}</Text>
            <Text type="secondary">{currency.format(plan.creditsPerPeriod)} credits · {plan.storageGb} GB · {plan.maxRoadmaps} roadmap</Text>
            <Tag color={plan.visible ? 'green' : 'default'}>{plan.visible ? 'Đang hiển thị' : 'Đã ẩn'}</Tag>
          </div>
        ))}
        {snapshot.creditPackages.map((item) => (
          <div className="catalog-history-product" key={item.code}>
            <div><Text strong>{item.displayName}</Text><Text type="secondary" className="catalog-history-code">{item.code}</Text></div>
            <Text>{money(item.amountVnd)} · {currency.format(item.creditAmount)} credits</Text>
            <Tag color={item.visible ? 'green' : 'default'}>{item.visible ? 'Đang hiển thị' : 'Đã ẩn'}</Tag>
          </div>
        ))}
      </div>
      <Text type="secondary" className="catalog-history-publisher">Bởi {snapshot.publishedBy} · {dateTime.format(new Date(snapshot.publishedAt))}</Text>
    </Card>
  );
}

export default function AdminPaymentCatalogPage() {
  const { message } = App.useApp();
  const [catalog, setCatalog] = useState<AdminCatalogSnapshot | null>(null);
  const [draftPlans, setDraftPlans] = useState<AdminCatalogPlan[]>([]);
  const [draftPackages, setDraftPackages] = useState<AdminCreditPackage[]>([]);
  const [history, setHistory] = useState<AdminCatalogHistory[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [historyError, setHistoryError] = useState('');
  const [conflictSequence, setConflictSequence] = useState<number | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    setHistoryError('');
    const [catalogResult, historyResult] = await Promise.allSettled([
      adminCatalogService.getCatalog(),
      adminCatalogService.getHistory(),
    ]);
    if (catalogResult.status === 'fulfilled') {
      setCatalog(catalogResult.value);
      setDraftPlans(catalogResult.value.plans.map((plan) => ({ ...plan })));
      setDraftPackages(catalogResult.value.creditPackages.map((item) => ({ ...item })));
      setConflictSequence(null);
    } else {
      setLoadError(catalogResult.reason instanceof Error ? catalogResult.reason.message : 'Không thể tải catalog.');
    }
    if (historyResult.status === 'fulfilled') setHistory(historyResult.value);
    else setHistoryError(historyResult.reason instanceof Error ? historyResult.reason.message : 'Không thể tải lịch sử.');
    setLoading(false);
  }, []);

  useEffect(() => {
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (!cancelled) return refresh();
      return undefined;
    });
    return () => { cancelled = true; };
  }, [refresh]);

  const proPlan = draftPlans.find((plan) => plan.planType === 'PRO');
  const freePlan = draftPlans.find((plan) => plan.planType === 'FREE');
  const isDirty = useMemo(() => {
    if (!catalog) return false;
    return changed(catalog.plans, draftPlans) || changed(catalog.creditPackages, draftPackages);
  }, [catalog, draftPlans, draftPackages]);
  const invalidReason = useMemo(() => {
    if (!proPlan || !freePlan) return 'Catalog cần có đủ gói FREE và PRO.';
    if (!proPlan.displayName.trim() || proPlan.amountVnd <= 0 || proPlan.periodCount < 1 || proPlan.creditsPerPeriod <= 0) {
      return 'Gói PRO cần tên, giá và quyền lợi credit hợp lệ.';
    }
    if (draftPackages.some((item) => !item.code.trim() || !item.displayName.trim() || item.amountVnd <= 0 || item.creditAmount <= 0)) {
      return 'Mỗi gói nạp cần mã, tên, giá và số credit lớn hơn 0.';
    }
    const codes = [...draftPlans, ...draftPackages].map((item) => item.code.trim().toLocaleLowerCase());
    if (new Set(codes).size !== codes.length) return 'Mã gói phải duy nhất trong catalog.';
    return '';
  }, [proPlan, freePlan, draftPackages, draftPlans]);
  const hiddenCount = draftPlans.filter((plan) => plan.planType === 'PRO' && !plan.visible).length
    + draftPackages.filter((item) => !item.visible).length;

  function updatePlan<K extends keyof AdminCatalogPlan>(index: number, field: K, value: AdminCatalogPlan[K]) {
    setDraftPlans((current) => current.map((plan, itemIndex) => itemIndex === index ? { ...plan, [field]: value } : plan));
  }

  function updatePackage<K extends keyof AdminCreditPackage>(index: number, field: K, value: AdminCreditPackage[K]) {
    setDraftPackages((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, [field]: value } : item));
  }

  function addCreditPackage() {
    let suffix = draftPackages.length + 1;
    let code = `CREDIT_${suffix}`;
    while ([...draftPlans, ...draftPackages].some((item) => item.code === code)) {
      suffix += 1;
      code = `CREDIT_${suffix}`;
    }
    setDraftPackages((current) => [...current, {
      code,
      displayName: `Gói ${suffix}`,
      amountVnd: 10000,
      creditAmount: 100,
      active: true,
      visible: false,
    }]);
  }

  async function publishDraft() {
    if (!catalog || invalidReason || !isDirty) return;
    setSaving(true);
    setConflictSequence(null);
    try {
      await adminCatalogService.publish(catalog.sequence, draftPlans, draftPackages);
      setConfirmOpen(false);
      message.success('Catalog đã được công bố.');
      await refresh();
    } catch (error) {
      if (error instanceof CatalogRequestError && error.status === 409) {
        setConflictSequence(error.currentSequence ?? null);
        message.warning('Catalog vừa được cập nhật ở phiên làm việc khác. Hãy tải phiên bản mới trước khi tiếp tục.');
      } else {
        message.error(error instanceof Error ? error.message : 'Không thể công bố catalog.');
      }
    } finally {
      setSaving(false);
    }
  }

  const historyColumns: ColumnsType<AdminCatalogHistory> = [
    { title: 'Phiên bản', dataIndex: 'sequence', width: 132, render: (value: number) => <Tag color="blue">Catalog v{value}</Tag> },
    { title: 'Người công bố', dataIndex: 'publishedBy', render: (value: string) => <Text strong>{value}</Text> },
    { title: 'Thời điểm', dataIndex: 'publishedAt', width: 210, render: (value: string) => dateTime.format(new Date(value)) },
  ];

  return (
    <div className="admin-catalog-page">
      <section className="catalog-hero">
        <div className="catalog-hero__copy">
          <div className="catalog-eyebrow"><CreditCardOutlined /> PAYMENT OPERATIONS</div>
          <Title level={2}>Catalog gói &amp; credit</Title>
          <Paragraph>
            Kiểm soát giá, thời hạn và quyền lợi đang bán. Mỗi lần công bố tạo một phiên bản mới;
            đơn hàng hiện có vẫn giữ nguyên snapshot ban đầu.
          </Paragraph>
          <Space wrap>
            <Tag color="blue" variant="filled">VND · hiệu lực ngay</Tag>
            <Tag color="green" variant="filled"><SafetyCertificateOutlined /> Lưu lịch sử thay đổi</Tag>
          </Space>
        </div>
        <div className="catalog-hero__stamp" aria-hidden="true"><ShopOutlined /></div>
      </section>

      {loadError && <Alert type="error" showIcon title="Không thể tải catalog" description={loadError} action={<Button size="small" icon={<ReloadOutlined />} onClick={() => void refresh()}>Thử lại</Button>} />}
      {conflictSequence !== null && <Alert type="warning" showIcon title="Phiên bản catalog đã thay đổi" description={`Phiên bản hiện tại là v${conflictSequence}. Bản nháp của bạn vẫn được giữ nguyên; hãy tải phiên bản mới để tiếp tục chỉnh sửa.`} action={<Button size="small" onClick={() => void refresh()}>Tải phiên bản mới</Button>} />}

      {loading ? <Skeleton active paragraph={{ rows: 8 }} /> : catalog && (
        <>
          <div className="catalog-toolbar">
            <div className="catalog-version-state">
              <Badge status={isDirty ? 'warning' : 'success'} />
              <span>{isDirty ? 'Có thay đổi chưa công bố' : 'Catalog đang đồng bộ'}</span>
              <Tag>Phiên bản {catalog.sequence}</Tag>
              <Text type="secondary">{catalog.sequence === 0 ? 'Nguồn hiện tại: cấu hình hệ thống' : `Cập nhật bởi ${catalog.publishedBy}`}</Text>
            </div>
            <Space wrap>
              <Tooltip title="Tải lại catalog và lịch sử từ máy chủ">
                <Button icon={<ReloadOutlined />} onClick={() => void refresh()} disabled={saving}>Làm mới</Button>
              </Tooltip>
              <Button type="primary" icon={<CheckOutlined />} onClick={() => setConfirmOpen(true)} disabled={!isDirty || Boolean(invalidReason) || saving}>
                Xem lại &amp; công bố
              </Button>
            </Space>
          </div>

          {invalidReason && isDirty && <Alert type="error" showIcon title="Cần sửa dữ liệu trước khi công bố" description={invalidReason} />}

          <Row gutter={[18, 18]} className="catalog-summary-row">
            <Col xs={12} lg={6}><Card className="catalog-stat-card"><Statistic title="Phiên bản hiện tại" value={catalog.sequence} prefix={<HistoryOutlined />} suffix="" /></Card></Col>
            <Col xs={12} lg={6}><Card className="catalog-stat-card"><Statistic title="Gói đang hiển thị" value={draftPlans.filter((plan) => plan.active && plan.visible).length + draftPackages.filter((item) => item.active && item.visible).length} /></Card></Col>
            <Col xs={12} lg={6}><Card className="catalog-stat-card"><Statistic title="Gói nạp" value={draftPackages.length} /></Card></Col>
            <Col xs={12} lg={6}><Card className="catalog-stat-card"><Statistic title="Đang ẩn" value={hiddenCount} styles={{ content: { color: hiddenCount ? '#b45309' : undefined } }} /></Card></Col>
          </Row>

          <div className="catalog-section-heading">
            <div><Title level={4}>Gói dịch vụ</Title><Text type="secondary">Giá và quyền lợi áp dụng cho đơn hàng mới kể từ lúc công bố.</Text></div>
          </div>
          {proPlan ? (() => {
            const index = draftPlans.findIndex((plan) => plan.code === proPlan.code);
            return (
              <Card className={`catalog-product-card ${!proPlan.visible ? 'is-hidden' : ''}`}>
                <div className="catalog-product-card__top">
                  <div className="catalog-product-identity"><div className="catalog-product-icon pro"><CreditCardOutlined /></div><div><Title level={5}>{proPlan.displayName || 'Gói PRO'}</Title><Text type="secondary">{proPlan.code} · {proPlan.active ? 'Đang bật' : 'Tạm dừng'}</Text></div></div>
                  <div className="catalog-visibility-control"><Text type="secondary">Hiển thị cho khách</Text><Switch checked={proPlan.visible} onChange={(checked) => updatePlan(index, 'visible', checked)} aria-label="Hiển thị gói PRO cho khách" /></div>
                </div>
                <Divider />
                <Row gutter={[18, 16]}>
                  <Col xs={24} md={12} xl={6}><label className="catalog-field-label" htmlFor="pro-name">Tên gói</label><Input id="pro-name" value={proPlan.displayName} onChange={(event) => updatePlan(index, 'displayName', event.target.value)} /></Col>
                  <Col xs={24} md={12} xl={6}><label className="catalog-field-label" htmlFor="pro-price">Giá (VND)</label><Space.Compact block><InputNumber id="pro-price" min={1} step={1000} precision={0} value={proPlan.amountVnd} onChange={(value) => updatePlan(index, 'amountVnd', value ?? 0)} aria-label="Giá gói PRO bằng VND" style={{ width: '100%' }} /><Input value="₫" readOnly aria-label="Đơn vị tiền VND" style={{ width: 52 }} /></Space.Compact></Col>
                  <Col xs={12} md={6} xl={3}><label className="catalog-field-label" htmlFor="pro-period-count">Thời hạn</label><InputNumber id="pro-period-count" min={1} precision={0} value={proPlan.periodCount} onChange={(value) => updatePlan(index, 'periodCount', value ?? 1)} aria-label="Số thời hạn gói PRO" /></Col>
                  <Col xs={12} md={6} xl={3}><label className="catalog-field-label" htmlFor="pro-period-unit">Đơn vị</label><Select id="pro-period-unit" value={proPlan.periodUnit} options={[{ label: 'Tháng', value: 'MONTH' }, { label: 'Năm', value: 'YEAR' }]} onChange={(value) => updatePlan(index, 'periodUnit', value)} aria-label="Đơn vị thời hạn gói PRO" /></Col>
                  <Col xs={12} md={6} xl={3}><label className="catalog-field-label" htmlFor="pro-credits">Credits / kỳ</label><InputNumber id="pro-credits" min={1} precision={0} value={proPlan.creditsPerPeriod} onChange={(value) => updatePlan(index, 'creditsPerPeriod', value ?? 0)} aria-label="Credits mỗi kỳ của gói PRO" /></Col>
                  <Col xs={12} md={6} xl={3}><label className="catalog-field-label" htmlFor="pro-storage">Dung lượng (GB)</label><InputNumber id="pro-storage" min={0} precision={0} value={proPlan.storageGb} onChange={(value) => updatePlan(index, 'storageGb', value ?? 0)} aria-label="Dung lượng gói PRO bằng GB" /></Col>
                  <Col xs={12} md={6} xl={3}><label className="catalog-field-label" htmlFor="pro-roadmaps">Roadmap tối đa <Text type="secondary">(-1: không giới hạn)</Text></label><InputNumber id="pro-roadmaps" min={-1} precision={0} value={proPlan.maxRoadmaps} onChange={(value) => updatePlan(index, 'maxRoadmaps', value ?? 0)} aria-label="Số roadmap tối đa của gói PRO" /></Col>
                </Row>
              </Card>
            );
          })() : <Empty description="Catalog chưa có gói PRO" />}

          <div className="catalog-section-heading catalog-section-heading--packages">
            <div><Title level={4}>Gói nạp credit</Title><Text type="secondary">Ẩn gói sẽ ngừng nhận đơn mới và giữ nguyên các giao dịch cũ.</Text></div>
            <Button icon={<PlusOutlined />} onClick={addCreditPackage}>Thêm gói nạp</Button>
          </div>
          {draftPackages.length === 0 ? <Card><Empty description="Chưa có gói nạp credit"><Button type="primary" icon={<PlusOutlined />} onClick={addCreditPackage}>Tạo gói nạp đầu tiên</Button></Empty></Card> : (
            <Row gutter={[18, 18]}>
              {draftPackages.map((item, index) => (
                <Col xs={24} xl={12} key={`${item.code}-${index}`}>
                  <Card className={`catalog-product-card catalog-credit-card ${!item.visible ? 'is-hidden' : ''}`}>
                    <div className="catalog-product-card__top">
                      <div className="catalog-product-identity"><div className="catalog-product-icon credit"><CreditCardOutlined /></div><div><Title level={5}>{item.displayName || 'Gói credit mới'}</Title><Text type="secondary">{item.code}</Text></div></div>
                      <div className="catalog-visibility-control"><Text type="secondary">Hiển thị</Text><Switch checked={item.visible} onChange={(checked) => updatePackage(index, 'visible', checked)} aria-label={`Hiển thị ${item.displayName} cho khách`} /></div>
                    </div>
                    <Divider />
                    <Row gutter={[14, 14]}>
                      <Col xs={24} sm={12}><label className="catalog-field-label" htmlFor={`credit-name-${index}`}>Tên gói</label><Input id={`credit-name-${index}`} value={item.displayName} onChange={(event) => updatePackage(index, 'displayName', event.target.value)} /></Col>
                      <Col xs={24} sm={12}><label className="catalog-field-label" htmlFor={`credit-code-${index}`}>Mã gói</label><Input id={`credit-code-${index}`} value={item.code} onChange={(event) => updatePackage(index, 'code', event.target.value.trim().toUpperCase())} /></Col>
                      <Col xs={12}><label className="catalog-field-label" htmlFor={`credit-price-${index}`}>Giá (VND)</label><Space.Compact block><InputNumber id={`credit-price-${index}`} min={1} step={1000} precision={0} value={item.amountVnd} onChange={(value) => updatePackage(index, 'amountVnd', value ?? 0)} aria-label={`Giá ${item.displayName} bằng VND`} style={{ width: '100%' }} /><Input value="₫" readOnly aria-label="Đơn vị tiền VND" style={{ width: 52 }} /></Space.Compact></Col>
                      <Col xs={12}><label className="catalog-field-label" htmlFor={`credit-amount-${index}`}>Số credits</label><InputNumber id={`credit-amount-${index}`} min={1} precision={0} value={item.creditAmount} onChange={(value) => updatePackage(index, 'creditAmount', value ?? 0)} aria-label={`Số credits trong ${item.displayName}`} /></Col>
                    </Row>
                  </Card>
                </Col>
              ))}
            </Row>
          )}

          <Card className="catalog-free-note" size="small">
            <Space align="start"><SafetyCertificateOutlined className="catalog-free-note__icon" /><div><Text strong>Gói FREE được giữ nguyên trong bản nháp</Text><br /><Text type="secondary">Gói cơ bản không chỉnh sửa ở màn hình này. Giá và quyền lợi PRO/gói nạp là phần được quản trị tại đây.</Text></div></Space>
          </Card>

          <section className="catalog-history-section">
            <div className="catalog-section-heading"><div><Title level={4}>Lịch sử công bố</Title><Text type="secondary">Mỗi phiên bản lưu người thao tác và snapshot trước / sau.</Text></div></div>
            {historyError && <Alert type="warning" showIcon title="Lịch sử chưa tải được" description={historyError} action={<Button size="small" onClick={() => void refresh()}>Thử lại</Button>} />}
            {!historyError && history.length === 0 ? <Card><Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Chưa có phiên bản catalog được công bố" /></Card> : (
              !historyError && <Table<AdminCatalogHistory>
                rowKey="sequence"
                columns={historyColumns}
                dataSource={history}
                pagination={{ pageSize: 5, showSizeChanger: false, showTotal: (total) => `${total} phiên bản` }}
                expandable={{ expandedRowRender: (record) => <div className="catalog-history-diff"><HistorySnapshot title="Trước khi công bố" snapshot={record.before} /><HistorySnapshot title="Sau khi công bố" snapshot={record.after} /></div> }}
                locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Chưa có lịch sử" /> }}
                scroll={{ x: 520 }}
              />
            )}
          </section>
        </>
      )}

      <Modal
        title={<Space><SafetyCertificateOutlined />Xác nhận công bố catalog</Space>}
        open={confirmOpen}
        onCancel={() => setConfirmOpen(false)}
        footer={[
          <Button key="cancel" onClick={() => setConfirmOpen(false)} disabled={saving}>Tiếp tục chỉnh sửa</Button>,
          <Button key="publish" type="primary" icon={<CheckOutlined />} loading={saving} onClick={() => void publishDraft()}>Công bố phiên bản mới</Button>,
        ]}
        destroyOnHidden
      >
        <Paragraph>Bản cập nhật sẽ có hiệu lực ngay với lựa chọn mua mới. Đơn hàng đang chờ và lịch sử thanh toán vẫn giữ nguyên giá cùng quyền lợi đã chụp.</Paragraph>
        <div className="catalog-confirm-summary">
          <div><Text type="secondary">Phiên bản hiện tại</Text><Text strong>v{catalog?.sequence ?? '—'}</Text></div>
          <div><Text type="secondary">Trạng thái hiển thị</Text><Text strong>{hiddenCount ? `${hiddenCount} gói sẽ được ẩn` : 'Không có gói nào bị ẩn'}</Text></div>
        </div>
        {invalidReason && <Alert type="error" showIcon title={invalidReason} />}
      </Modal>
    </div>
  );
}
