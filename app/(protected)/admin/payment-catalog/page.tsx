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
const currency = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 0 });
const dateTime = new Intl.DateTimeFormat('en-GB', {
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
            <Text>{money(plan.amountVnd)} / {plan.periodCount} {plan.periodUnit === 'MONTH' ? 'month' : 'year'}{plan.periodCount === 1 ? '' : 's'}</Text>
            <Text type="secondary">{currency.format(plan.creditsPerPeriod)} credits · {plan.storageGb} GB · {plan.maxRoadmaps} roadmap</Text>
            <Tag color={plan.visible ? 'green' : 'default'}>{plan.visible ? 'Visible' : 'Hidden'}</Tag>
          </div>
        ))}
        {snapshot.creditPackages.map((item) => (
          <div className="catalog-history-product" key={item.code}>
            <div><Text strong>{item.displayName}</Text><Text type="secondary" className="catalog-history-code">{item.code}</Text></div>
            <Text>{money(item.amountVnd)} · {currency.format(item.creditAmount)} credits</Text>
            <Tag color={item.visible ? 'green' : 'default'}>{item.visible ? 'Visible' : 'Hidden'}</Tag>
          </div>
        ))}
      </div>
      <Text type="secondary" className="catalog-history-publisher">Published by {snapshot.publishedBy} · {dateTime.format(new Date(snapshot.publishedAt))}</Text>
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
      setLoadError(catalogResult.reason instanceof Error ? catalogResult.reason.message : 'Could not load the catalog.');
    }
    if (historyResult.status === 'fulfilled') setHistory(historyResult.value);
    else setHistoryError(historyResult.reason instanceof Error ? historyResult.reason.message : 'Could not load the history.');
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
    if (!proPlan || !freePlan) return 'The catalog must include both FREE and PRO plans.';
    if (!proPlan.displayName.trim() || proPlan.amountVnd <= 0 || proPlan.periodCount < 1 || proPlan.creditsPerPeriod <= 0) {
      return 'The PRO plan requires a name, a valid price, and valid credit benefits.';
    }
    if (draftPackages.some((item) => !item.code.trim() || !item.displayName.trim() || item.amountVnd <= 0 || item.creditAmount <= 0)) {
      return 'Each credit pack requires a code, a name, a positive price, and a positive credit amount.';
    }
    const codes = [...draftPlans, ...draftPackages].map((item) => item.code.trim().toLocaleLowerCase());
    if (new Set(codes).size !== codes.length) return 'Catalog item codes must be unique.';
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
      displayName: `Pack ${suffix}`,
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
      message.success('The catalog was published.');
      await refresh();
    } catch (error) {
      if (error instanceof CatalogRequestError && error.status === 409) {
        setConflictSequence(error.currentSequence ?? null);
        message.warning('The catalog was updated in another session. Load the latest version to continue.');
      } else {
        message.error(error instanceof Error ? error.message : 'Could not publish the catalog.');
      }
    } finally {
      setSaving(false);
    }
  }

  const historyColumns: ColumnsType<AdminCatalogHistory> = [
    { title: 'Version', dataIndex: 'sequence', width: 132, render: (value: number) => <Tag color="blue">Catalog v{value}</Tag> },
    { title: 'Published By', dataIndex: 'publishedBy', render: (value: string) => <Text strong>{value}</Text> },
    { title: 'Timestamp', dataIndex: 'publishedAt', width: 210, render: (value: string) => dateTime.format(new Date(value)) },
  ];

  return (
    <div className="admin-catalog-page">
      <section className="catalog-hero">
        <div className="catalog-hero__copy">
          <div className="catalog-eyebrow"><CreditCardOutlined /> PAYMENT OPERATIONS</div>
          <Title level={2}>Plan &amp; Credit Catalog</Title>
          <Paragraph>
            Manage prices, billing periods, and benefits. Publishing creates a new version. Existing orders retain their original terms.
          </Paragraph>
          <Space wrap>
            <Tag color="blue" variant="filled">VND · effective immediately</Tag>
            <Tag color="green" variant="filled"><SafetyCertificateOutlined /> Change history</Tag>
          </Space>
        </div>
        <div className="catalog-hero__stamp" aria-hidden="true"><ShopOutlined /></div>
      </section>

      {loadError && <Alert type="error" showIcon title="Could not load the catalog" description={loadError} action={<Button size="small" icon={<ReloadOutlined />} onClick={() => void refresh()}>Retry</Button>} />}
      {conflictSequence !== null && <Alert type="warning" showIcon title="Catalog Version Changed" description={`The current version is v${conflictSequence}. Your draft has been retained. Load the latest version to continue editing.`} action={<Button size="small" onClick={() => void refresh()}>Load Latest Version</Button>} />}

      {loading ? <Skeleton active paragraph={{ rows: 8 }} /> : catalog && (
        <>
          <div className="catalog-toolbar">
            <div className="catalog-version-state">
              <Badge status={isDirty ? 'warning' : 'success'} />
              <span>{isDirty ? 'Unpublished Changes' : 'Catalog Up to Date'}</span>
              <Tag>Version {catalog.sequence}</Tag>
              <Text type="secondary">{catalog.sequence === 0 ? 'Current source: system configuration' : `Updated by ${catalog.publishedBy}`}</Text>
            </div>
            <Space wrap>
              <Tooltip title="Reload the catalog and history from the server">
                <Button icon={<ReloadOutlined />} onClick={() => void refresh()} disabled={saving}>Refresh</Button>
              </Tooltip>
              <Button type="primary" icon={<CheckOutlined />} onClick={() => setConfirmOpen(true)} disabled={!isDirty || Boolean(invalidReason) || saving}>
                Review &amp; Publish
              </Button>
            </Space>
          </div>

          {invalidReason && isDirty && <Alert type="error" showIcon title="Correct the catalog before publishing" description={invalidReason} />}

          <Row gutter={[18, 18]} className="catalog-summary-row">
            <Col xs={12} lg={6}><Card className="catalog-stat-card"><Statistic title="Current Version" value={catalog.sequence} prefix={<HistoryOutlined />} suffix="" /></Card></Col>
            <Col xs={12} lg={6}><Card className="catalog-stat-card"><Statistic title="Visible Products" value={draftPlans.filter((plan) => plan.active && plan.visible).length + draftPackages.filter((item) => item.active && item.visible).length} /></Card></Col>
            <Col xs={12} lg={6}><Card className="catalog-stat-card"><Statistic title="Credit Packs" value={draftPackages.length} /></Card></Col>
            <Col xs={12} lg={6}><Card className="catalog-stat-card"><Statistic title="Hidden Products" value={hiddenCount} styles={{ content: { color: hiddenCount ? '#b45309' : undefined } }} /></Card></Col>
          </Row>

          <div className="catalog-section-heading">
            <div><Title level={4}>Subscription Plans</Title><Text type="secondary">Published prices and benefits apply to new orders.</Text></div>
          </div>
          {proPlan ? (() => {
            const index = draftPlans.findIndex((plan) => plan.code === proPlan.code);
            return (
              <Card className={`catalog-product-card ${!proPlan.visible ? 'is-hidden' : ''}`}>
                <div className="catalog-product-card__top">
                  <div className="catalog-product-identity"><div className="catalog-product-icon pro"><CreditCardOutlined /></div><div><Title level={5}>{proPlan.displayName || 'PRO Plan'}</Title><Text type="secondary">{proPlan.code} · {proPlan.active ? 'Active' : 'Paused'}</Text></div></div>
                  <div className="catalog-visibility-control"><Text type="secondary">Visible to Customers</Text><Switch checked={proPlan.visible} onChange={(checked) => updatePlan(index, 'visible', checked)} aria-label="Show the PRO plan to customers" /></div>
                </div>
                <Divider />
                <Row gutter={[18, 16]}>
                  <Col xs={24} md={12} xl={6}><label className="catalog-field-label" htmlFor="pro-name">Plan Name</label><Input id="pro-name" value={proPlan.displayName} onChange={(event) => updatePlan(index, 'displayName', event.target.value)} /></Col>
                  <Col xs={24} md={12} xl={6}><label className="catalog-field-label" htmlFor="pro-price">Price (VND)</label><Space.Compact block><InputNumber id="pro-price" min={1} step={1000} precision={0} value={proPlan.amountVnd} onChange={(value) => updatePlan(index, 'amountVnd', value ?? 0)} aria-label="PRO plan price in VND" style={{ width: '100%' }} /><Input value="₫" readOnly aria-label="Currency: VND" style={{ width: 52 }} /></Space.Compact></Col>
                  <Col xs={12} md={6} xl={3}><label className="catalog-field-label" htmlFor="pro-period-count">Billing Period</label><InputNumber id="pro-period-count" min={1} precision={0} value={proPlan.periodCount} onChange={(value) => updatePlan(index, 'periodCount', value ?? 1)} aria-label="PRO plan billing period length" /></Col>
                  <Col xs={12} md={6} xl={3}><label className="catalog-field-label" htmlFor="pro-period-unit">Unit</label><Select id="pro-period-unit" value={proPlan.periodUnit} options={[{ label: 'Month', value: 'MONTH' }, { label: 'Year', value: 'YEAR' }]} onChange={(value) => updatePlan(index, 'periodUnit', value)} aria-label="PRO plan billing period unit" /></Col>
                  <Col xs={12} md={6} xl={3}><label className="catalog-field-label" htmlFor="pro-credits">Credits per Period</label><InputNumber id="pro-credits" min={1} precision={0} value={proPlan.creditsPerPeriod} onChange={(value) => updatePlan(index, 'creditsPerPeriod', value ?? 0)} aria-label="PRO plan credits per billing period" /></Col>
                  <Col xs={12} md={6} xl={3}><label className="catalog-field-label" htmlFor="pro-storage">Storage (GB)</label><InputNumber id="pro-storage" min={0} precision={0} value={proPlan.storageGb} onChange={(value) => updatePlan(index, 'storageGb', value ?? 0)} aria-label="PRO plan storage in GB" /></Col>
                  <Col xs={12} md={6} xl={3}><label className="catalog-field-label" htmlFor="pro-roadmaps">Roadmap Limit <Text type="secondary">(-1 for unlimited)</Text></label><InputNumber id="pro-roadmaps" min={-1} precision={0} value={proPlan.maxRoadmaps} onChange={(value) => updatePlan(index, 'maxRoadmaps', value ?? 0)} aria-label="PRO plan roadmap limit" /></Col>
                </Row>
              </Card>
            );
          })() : <Empty description="No PRO plan in the catalog" />}

          <div className="catalog-section-heading catalog-section-heading--packages">
            <div><Title level={4}>Credit Packs</Title><Text type="secondary">Hiding a pack prevents new orders and preserves existing transactions.</Text></div>
            <Button icon={<PlusOutlined />} onClick={addCreditPackage}>Add Credit Pack</Button>
          </div>
          {draftPackages.length === 0 ? <Card><Empty description="No Credit Packs"><Button type="primary" icon={<PlusOutlined />} onClick={addCreditPackage}>Create the First Credit Pack</Button></Empty></Card> : (
            <Row gutter={[18, 18]}>
              {draftPackages.map((item, index) => (
                <Col xs={24} xl={12} key={`${item.code}-${index}`}>
                  <Card className={`catalog-product-card catalog-credit-card ${!item.visible ? 'is-hidden' : ''}`}>
                    <div className="catalog-product-card__top">
                      <div className="catalog-product-identity"><div className="catalog-product-icon credit"><CreditCardOutlined /></div><div><Title level={5}>{item.displayName || 'New Credit Pack'}</Title><Text type="secondary">{item.code}</Text></div></div>
                      <div className="catalog-visibility-control"><Text type="secondary">Visible</Text><Switch checked={item.visible} onChange={(checked) => updatePackage(index, 'visible', checked)} aria-label={`Show ${item.displayName} to customers`} /></div>
                    </div>
                    <Divider />
                    <Row gutter={[14, 14]}>
                      <Col xs={24} sm={12}><label className="catalog-field-label" htmlFor={`credit-name-${index}`}>Plan Name</label><Input id={`credit-name-${index}`} value={item.displayName} onChange={(event) => updatePackage(index, 'displayName', event.target.value)} /></Col>
                      <Col xs={24} sm={12}><label className="catalog-field-label" htmlFor={`credit-code-${index}`}>Pack Code</label><Input id={`credit-code-${index}`} value={item.code} onChange={(event) => updatePackage(index, 'code', event.target.value.trim().toUpperCase())} /></Col>
                      <Col xs={12}><label className="catalog-field-label" htmlFor={`credit-price-${index}`}>Price (VND)</label><Space.Compact block><InputNumber id={`credit-price-${index}`} min={1} step={1000} precision={0} value={item.amountVnd} onChange={(value) => updatePackage(index, 'amountVnd', value ?? 0)} aria-label={`Price of ${item.displayName} in VND`} style={{ width: '100%' }} /><Input value="₫" readOnly aria-label="Currency: VND" style={{ width: 52 }} /></Space.Compact></Col>
                      <Col xs={12}><label className="catalog-field-label" htmlFor={`credit-amount-${index}`}>Credit Amount</label><InputNumber id={`credit-amount-${index}`} min={1} precision={0} value={item.creditAmount} onChange={(value) => updatePackage(index, 'creditAmount', value ?? 0)} aria-label={`Credit amount in ${item.displayName}`} /></Col>
                    </Row>
                  </Card>
                </Col>
              ))}
            </Row>
          )}

          <Card className="catalog-free-note" size="small">
            <Space align="start"><SafetyCertificateOutlined className="catalog-free-note__icon" /><div><Text strong>The draft preserves the FREE plan</Text><br /><Text type="secondary">Use this page to manage prices and benefits for the PRO plan and credit packs. The FREE plan is read-only here.</Text></div></Space>
          </Card>

          <section className="catalog-history-section">
            <div className="catalog-section-heading"><div><Title level={4}>Publication History</Title><Text type="secondary">Each version records who published it and the before and after snapshots.</Text></div></div>
            {historyError && <Alert type="warning" showIcon title="Could not load publication history" description={historyError} action={<Button size="small" onClick={() => void refresh()}>Retry</Button>} />}
            {!historyError && history.length === 0 ? <Card><Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No catalog versions have been published" /></Card> : (
              !historyError && <Table<AdminCatalogHistory>
                rowKey="sequence"
                columns={historyColumns}
                dataSource={history}
                pagination={{ pageSize: 5, showSizeChanger: false, showTotal: (total) => `${total} versions` }}
                expandable={{ expandedRowRender: (record) => <div className="catalog-history-diff"><HistorySnapshot title="Before Publishing" snapshot={record.before} /><HistorySnapshot title="After Publishing" snapshot={record.after} /></div> }}
                locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No publication history" /> }}
                scroll={{ x: 520 }}
              />
            )}
          </section>
        </>
      )}

      <Modal
        title={<Space><SafetyCertificateOutlined />Confirm Catalog Publication</Space>}
        open={confirmOpen}
        onCancel={() => setConfirmOpen(false)}
        footer={[
          <Button key="cancel" onClick={() => setConfirmOpen(false)} disabled={saving}>Continue Editing</Button>,
          <Button key="publish" type="primary" icon={<CheckOutlined />} loading={saving} onClick={() => void publishDraft()}>Publish New Version</Button>,
        ]}
        destroyOnHidden
      >
        <Paragraph>The update applies immediately to new purchases. Pending orders and payment history retain their recorded prices and benefits.</Paragraph>
        <div className="catalog-confirm-summary">
          <div><Text type="secondary">Current Version</Text><Text strong>v{catalog?.sequence ?? '—'}</Text></div>
          <div><Text type="secondary">Visibility</Text><Text strong>{hiddenCount ? `${hiddenCount} products will be hidden` : 'No products will be hidden'}</Text></div>
        </div>
        {invalidReason && <Alert type="error" showIcon title={invalidReason} />}
      </Modal>
    </div>
  );
}
