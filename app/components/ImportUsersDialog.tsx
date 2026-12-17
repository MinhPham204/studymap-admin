'use client';

import { useMemo, useState } from 'react';
import { App, Alert, Button, Card, Input, Modal, Progress, Select, Space, Statistic, Steps, Table, Tag, Typography, Upload } from 'antd';
import { DeleteOutlined, DownloadOutlined, InboxOutlined, ReloadOutlined } from '@ant-design/icons';
import type { UploadFile } from 'antd';
import {
  downloadInvitationTemplate,
  exportInvitationRows,
  parseInvitationWorkbook,
  validateInvitationRows,
  type InvitationImportRow,
  type InvitationRowInput,
} from '@/app/utils/invitationExcel';
import {
  invitationRoleOptions,
  invitationService,
  type InvitationResponse,
  type InvitationStatus,
} from '@/app/services/invitationService';

type WizardRow = InvitationImportRow & {
  serverOutcome?: 'ELIGIBLE' | 'SKIPPED' | 'INVALID' | 'CONFLICT';
  invitationResult?: 'CREATED' | 'SKIPPED' | 'FAILED' | 'INVALID';
  invitationStatus?: InvitationStatus | 'NOT_CREATED';
  emailStatus?: string;
  errorCode?: string;
  invitationId?: string;
};
type Props = { open: boolean; onClose: () => void; onCompleted: () => void };
const { Dragger } = Upload;
const { Text, Title } = Typography;

function statusFor(row: WizardRow) {
  if (row.invitationResult) return row.invitationResult;
  return row.serverOutcome ?? row.status;
}

export default function ImportUsersDialog({ open, onClose, onCompleted }: Props) {
  const { message } = App.useApp();
  const [step, setStep] = useState(0);
  const [rows, setRows] = useState<WizardRow[]>([]);
  const [fileList, setFileList] = useState<UploadFile[]>([]);
  const [fileName, setFileName] = useState('');
  const [parseError, setParseError] = useState('');
  const [defaultRole, setDefaultRole] = useState<string>();
  const [filter, setFilter] = useState('ALL');
  const [validating, setValidating] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [processed, setProcessed] = useState(0);
  const [refreshingStatuses, setRefreshingStatuses] = useState(false);

  const localRows = useMemo(() => validateInvitationRows(rows.map(({ key, rowNumber, email, role }) => ({ key, rowNumber, email, role }))), [rows]);
  const eligibleRows = rows.filter((row) => row.serverOutcome === 'ELIGIBLE');
  const validLocalCount = localRows.filter((row) => row.status === 'VALID' && row.role).length;
  const invalidCount = rows.filter((row) => row.serverOutcome === 'INVALID' || row.serverOutcome === 'CONFLICT' || row.status === 'INVALID' || row.status === 'CONFLICT').length;
  const skippedCount = rows.filter((row) => row.serverOutcome === 'SKIPPED' || row.status === 'DUPLICATE').length;
  const viewRows = rows.filter((row) => filter === 'ALL' || statusFor(row) === filter);

  const reset = () => {
    setStep(0); setRows([]); setFileList([]); setFileName(''); setParseError('');
    setDefaultRole(undefined); setFilter('ALL'); setValidating(false); setProcessing(false); setProcessed(0); setRefreshingStatuses(false);
  };
  const close = () => { if (processing) return; reset(); onClose(); };

  const parseFile = async (file: File) => {
    setParseError(''); setRows([]); setFileName(file.name); setFileList([{ uid: file.name, name: file.name, status: 'done', size: file.size }]);
    try { setRows(await parseInvitationWorkbook(file)); }
    catch (error) { setParseError(error instanceof Error ? error.message : 'Could not read this workbook.'); }
    return false;
  };

  const editRow = (row: WizardRow, changes: Partial<InvitationRowInput>) => {
    const updated = rows.map((item) => item.key === row.key ? { ...item, ...changes, serverOutcome: undefined, message: '' } : item);
    setRows(validateInvitationRows(updated.map(({ key, rowNumber, email, role }) => ({ key, rowNumber, email, role }))));
  };

  const applyDefaultRole = () => {
    if (!defaultRole) return;
    const inputs = rows.map((row) => ({ ...row, role: row.role || defaultRole }));
    setRows(validateInvitationRows(inputs.map(({ key, rowNumber, email, role }) => ({ key, rowNumber, email, role }))));
  };

  const applyToAll = () => {
    if (!defaultRole) return;
    Modal.confirm({
      title: 'Apply role to every row?',
      content: `This will replace every role with ${defaultRole}.`,
      okText: 'Apply to all',
      onOk: () => setRows(validateInvitationRows(rows.map((row) => ({ key: row.key, rowNumber: row.rowNumber, email: row.email, role: defaultRole })))),
    });
  };

  const continueToConfirm = async () => {
    applyDefaultRole();
    const prepared = validateInvitationRows(rows.map((row) => ({ key: row.key, rowNumber: row.rowNumber, email: row.email, role: row.role || defaultRole || '' })));
    setRows(prepared);
    const eligible = prepared.filter((row) => row.status === 'VALID' && row.role);
    if (!eligible.length) { message.warning('Add a valid role to at least one row before continuing.'); return; }
    setValidating(true);
    try {
      const result = await invitationService.validateBulk(eligible.map((row) => ({ rowNumber: row.rowNumber, email: row.email, role: row.role })));
      const byRow = new Map(result.rows.map((item) => [item.rowNumber, item]));
      setRows(prepared.map((row) => {
        const server = byRow.get(row.rowNumber);
        return server ? { ...row, serverOutcome: server.outcome, message: server.message, errorCode: server.errorCode ?? undefined } : row;
      }));
      if (result.rows.some((row) => row.outcome === 'CONFLICT')) { message.warning('Resolve conflicting rows before confirming.'); return; }
      setStep(2);
    } catch (error) { message.error(error instanceof Error ? error.message : 'Could not validate the list.'); }
    finally { setValidating(false); }
  };

  const findExisting = async (row: WizardRow): Promise<InvitationResponse | undefined> => {
    try {
      const page = await invitationService.getInvitations({ page: 0, pageSize: 10, email: row.email });
      return page.data.find((item) => item.email.trim().toLowerCase() === row.email && item.role === row.role
        && item.status === 'PENDING' && Date.parse(item.expiresAt) > Date.now());
    } catch { return undefined; }
  };

  const processOne = async (row: WizardRow) => {
    try {
      const invitation = await invitationService.inviteMember({ email: row.email, role: row.role as 'STUDENT' | 'TEACHER' });
      return { ...row, invitationResult: 'CREATED' as const, invitationStatus: invitation.status, emailStatus: invitation.emailDeliveryStatus ?? 'QUEUED', invitationId: invitation.id };
    } catch (error) {
      const existing = await findExisting(row);
      if (existing) return { ...row, invitationResult: 'SKIPPED' as const, invitationStatus: existing.status, emailStatus: existing.emailDeliveryStatus ?? 'UNKNOWN', invitationId: existing.id, message: 'An invitation already exists.' };
      return { ...row, invitationResult: 'FAILED' as const, invitationStatus: 'NOT_CREATED' as const, emailStatus: 'UNKNOWN', message: error instanceof Error ? error.message : 'Invitation could not be created.' };
    }
  };

  const confirm = async () => {
    if (processing || !eligibleRows.length) return;
    setValidating(true);
    let latestRows = rows;
    try {
      const validation = await invitationService.validateBulk(eligibleRows.map((row) => ({ rowNumber: row.rowNumber, email: row.email, role: row.role })));
      const byRow = new Map(validation.rows.map((item) => [item.rowNumber, item]));
      latestRows = rows.map((row) => {
        const server = byRow.get(row.rowNumber);
        return server ? { ...row, serverOutcome: server.outcome, message: server.message, errorCode: server.errorCode ?? undefined } : row;
      });
      setRows(latestRows);
    } catch (error) {
      message.error(error instanceof Error ? error.message : 'Could not revalidate the list.');
      setValidating(false);
      return;
    }
    setValidating(false);
    const targets = latestRows.filter((row) => row.serverOutcome === 'ELIGIBLE');
    if (!targets.length) {
      message.warning('No invitations are eligible now. Review the updated results before continuing.');
      setStep(1);
      return;
    }
    setProcessing(true); setStep(3); setProcessed(0);
    const results = [...latestRows];
    for (const target of targets) {
      const result = await processOne(target);
      const index = results.findIndex((row) => row.key === target.key);
      if (index >= 0) results[index] = result;
      setRows([...results]);
      setProcessed((value) => value + 1);
    }
    setProcessing(false);
    onCompleted();
  };

  const retryInvitation = async (row: WizardRow) => {
    setRows((current) => current.map((item) => item.key === row.key ? { ...item, message: 'Retrying invitation…' } : item));
    const result = await processOne(row);
    setRows((current) => current.map((item) => item.key === row.key ? result : item));
  };

  const retryEmail = async (row: WizardRow) => {
    if (!row.invitationId) return;
    setRows((current) => current.map((item) => item.key === row.key ? { ...item, emailStatus: 'QUEUED', message: '' } : item));
    try {
      const result = await invitationService.retryEmail(row.invitationId);
      setRows((current) => current.map((item) => item.key === row.key ? { ...item, invitationStatus: result.status, emailStatus: result.emailDeliveryStatus ?? 'QUEUED', message: '' } : item));
    } catch (error) {
      setRows((current) => current.map((item) => item.key === row.key ? { ...item, emailStatus: 'FAILED', message: error instanceof Error ? error.message : 'Email retry failed.' } : item));
    }
  };

  const refreshDeliveryStatuses = async () => {
    const invitationIds = [...new Set(rows.map((row) => row.invitationId).filter((id): id is string => Boolean(id)))];
    if (!invitationIds.length) return;
    setRefreshingStatuses(true);
    try {
      const result = await invitationService.getBulkDeliveryStatus(invitationIds);
      const byId = new Map(result.rows.map((item) => [item.invitationId, item]));
      setRows((current) => current.map((row) => {
        const currentStatus = row.invitationId ? byId.get(row.invitationId) : undefined;
        return currentStatus ? {
          ...row,
          invitationStatus: currentStatus.status,
          emailStatus: currentStatus.emailDeliveryStatus,
          errorCode: currentStatus.emailDeliveryErrorCode ?? undefined,
        } : row;
      }));
      message.success('Email delivery statuses refreshed.');
    } catch (error) {
      message.error(error instanceof Error ? error.message : 'Could not refresh delivery statuses.');
    } finally { setRefreshingStatuses(false); }
  };

  const rowsForExport = (source: WizardRow[]) => source.map((row) => ({
    Row: String(row.rowNumber), Email: row.email, Role: row.role,
    'Invitation Status': row.invitationStatus ?? row.invitationResult ?? statusFor(row),
    'Email Status': row.emailStatus ?? 'UNKNOWN', 'Error Code': row.errorCode ?? '', Message: row.message ?? '',
  }));

  const columns = [
    { title: 'Row', dataIndex: 'rowNumber', width: 70 },
    { title: 'Email', dataIndex: 'email', render: (_: string, row: WizardRow) => step === 1 ? <Input aria-label={`Email row ${row.rowNumber}`} value={row.email} onChange={(event) => editRow(row, { email: event.target.value })} /> : row.email },
    { title: 'Role', dataIndex: 'role', width: 140, render: (_: string, row: WizardRow) => step === 1 ? <Select aria-label={`Role row ${row.rowNumber}`} value={row.role || undefined} options={invitationRoleOptions} allowClear onChange={(role) => editRow(row, { role: role ?? '' })} /> : row.role || '—' },
    { title: step === 3 ? 'Invitation Result' : 'Validation Status', width: 150, render: (_: unknown, row: WizardRow) => <Tag color={row.invitationResult === 'CREATED' || row.serverOutcome === 'ELIGIBLE' || row.status === 'VALID' ? 'green' : row.invitationResult === 'FAILED' || row.status === 'INVALID' || row.serverOutcome === 'INVALID' ? 'red' : 'gold'}>{statusFor(row)}</Tag> },
    ...(step === 3 ? [{ title: 'Email Status', dataIndex: 'emailStatus', width: 120 }] : []),
    { title: 'Message', dataIndex: 'message', render: (value: string) => <Text type={value ? 'danger' : undefined}>{value || '—'}</Text> },
    { title: 'Actions', width: 130, render: (_: unknown, row: WizardRow) => step === 1 ? <Button aria-label={`Remove row ${row.rowNumber}`} icon={<DeleteOutlined />} onClick={() => setRows((current) => current.filter((item) => item.key !== row.key))} /> : step === 3 && row.invitationResult === 'FAILED' ? <Button onClick={() => void retryInvitation(row)}>Retry invite</Button> : step === 3 && row.invitationId && (row.invitationStatus === 'PENDING' || row.invitationStatus === 'EXPIRED') && (row.emailStatus === 'FAILED' || row.emailStatus === 'UNKNOWN') ? <Button onClick={() => void retryEmail(row)}>Retry email</Button> : null },
  ];

  return <Modal
    title={<Space orientation="vertical" size={0}><Title level={4} style={{ margin: 0 }}>Import Users</Title><Text type="secondary">Invite students and teachers from an Excel workbook</Text></Space>}
    open={open} onCancel={close} width="min(1120px, calc(100vw - 32px))" centered destroyOnHidden footer={null} mask={{ closable: !processing }} keyboard={!processing}
  >
    <Steps current={step} items={[{ title: 'Upload' }, { title: 'Review' }, { title: 'Confirm' }, { title: 'Results' }]} style={{ margin: '16px 0 24px' }} />
    {step === 0 && <Space orientation="vertical" size="middle" style={{ width: '100%' }}>
      <Dragger accept=".xlsx" maxCount={1} fileList={fileList} beforeUpload={(file) => { void parseFile(file as File); return false; }} onRemove={() => { setRows([]); setFileName(''); setParseError(''); setFileList([]); }} aria-label="Upload invitation workbook">
        <p className="ant-upload-drag-icon"><InboxOutlined /></p><p className="ant-upload-text">Click or drag an .xlsx workbook here</p><p className="ant-upload-hint">Use the Email and Role columns. The file stays in this browser.</p>
      </Dragger>
      {parseError && <Alert type="error" showIcon title={parseError} />}
      {fileName && !parseError && <Card size="small"><Space><Text strong>{fileName}</Text><Text type="secondary">{rows.length} non-empty rows</Text></Space></Card>}
      <Button icon={<DownloadOutlined />} onClick={downloadInvitationTemplate}>Download Excel Template</Button>
      <div style={{ display: 'flex', justifyContent: 'flex-end' }}><Button type="primary" disabled={!rows.length} onClick={() => setStep(1)}>Review {rows.length} rows</Button></div>
    </Space>}
    {step === 1 && <Space orientation="vertical" size="middle" style={{ width: '100%' }}>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3"><Card size="small"><Statistic title="Total rows" value={rows.length} /></Card><Card size="small"><Statistic title="Locally valid" value={validLocalCount} /></Card><Card size="small"><Statistic title="Invalid" value={invalidCount} /></Card><Card size="small"><Statistic title="Skipped" value={skippedCount} /></Card></div>
      <Space wrap><Select aria-label="Default role" placeholder="Default role for blank rows" allowClear value={defaultRole} options={invitationRoleOptions} onChange={setDefaultRole} style={{ minWidth: 220 }} /><Button disabled={!defaultRole} onClick={applyDefaultRole}>Fill blank roles</Button><Button disabled={!defaultRole} onClick={applyToAll}>Apply to all rows</Button><Select aria-label="Filter rows" value={filter} onChange={setFilter} options={[{ value: 'ALL', label: 'All rows' }, { value: 'VALID', label: 'Valid' }, { value: 'INVALID', label: 'Invalid' }, { value: 'DUPLICATE', label: 'Duplicate' }, { value: 'CONFLICT', label: 'Conflict' }]} style={{ width: 170 }} /></Space>
      <Table rowKey="key" size="small" columns={columns as never[]} dataSource={viewRows} pagination={{ pageSize: 8, showSizeChanger: false }} scroll={{ x: 'max-content' }} locale={{ emptyText: 'No rows match this filter.' }} />
      <div style={{ display: 'flex', justifyContent: 'space-between' }}><Button onClick={() => setStep(0)}>Back</Button><Button type="primary" loading={validating} disabled={!validLocalCount} onClick={() => void continueToConfirm()}>Continue with valid rows</Button></div>
    </Space>}
    {step === 2 && <Space orientation="vertical" size="large" style={{ width: '100%' }}>
      <Alert type="info" showIcon title="Confirm invitation creation" description="Each eligible row is processed independently. Email status is reported separately from invitation status." />
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3"><Card size="small"><Statistic title="Invitations to create" value={eligibleRows.length} /></Card><Card size="small"><Statistic title="Students" value={eligibleRows.filter((row) => row.role === 'STUDENT').length} /></Card><Card size="small"><Statistic title="Teachers" value={eligibleRows.filter((row) => row.role === 'TEACHER').length} /></Card><Card size="small"><Statistic title="Excluded" value={rows.length - eligibleRows.length} /></Card></div>
      <Table rowKey="key" size="small" columns={columns as never[]} dataSource={rows} pagination={{ pageSize: 8 }} scroll={{ x: 'max-content' }} />
      <div style={{ display: 'flex', justifyContent: 'space-between' }}><Button onClick={() => setStep(1)}>Back to review</Button><Button type="primary" loading={validating} disabled={!eligibleRows.length} onClick={() => void confirm()}>Confirm and send {eligibleRows.length} invitations</Button></div>
    </Space>}
    {step === 3 && <Space orientation="vertical" size="middle" style={{ width: '100%' }}>
      {processing ? <><Text>Processing invitations… {processed} of {eligibleRows.length}</Text><Progress percent={eligibleRows.length ? Math.round(processed / eligibleRows.length * 100) : 0} status="active" /></> : <Alert type="success" showIcon title="Invitation processing finished" description="QUEUED means the mail service accepted the send request for processing. SENT means SMTP accepted it; it does not confirm inbox delivery." />}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3"><Card size="small"><Statistic title="Total rows" value={rows.length} /></Card><Card size="small"><Statistic title="Created" value={rows.filter((row) => row.invitationResult === 'CREATED').length} /></Card><Card size="small"><Statistic title="Skipped" value={rows.filter((row) => row.invitationResult === 'SKIPPED' || row.serverOutcome === 'SKIPPED').length} /></Card><Card size="small"><Statistic title="Failed / Invalid" value={rows.filter((row) => row.invitationResult === 'FAILED' || row.status === 'INVALID' || row.status === 'CONFLICT' || row.serverOutcome === 'INVALID' || row.serverOutcome === 'CONFLICT').length} /></Card></div>
      <Space wrap><Select aria-label="Filter results" value={filter} onChange={setFilter} options={[{ value: 'ALL', label: 'All results' }, { value: 'CREATED', label: 'Created' }, { value: 'SKIPPED', label: 'Skipped' }, { value: 'FAILED', label: 'Failed' }, { value: 'INVALID', label: 'Invalid' }]} style={{ width: 180 }} /><Button icon={<ReloadOutlined />} loading={refreshingStatuses} onClick={() => void refreshDeliveryStatuses()}>Refresh email statuses</Button><Button icon={<DownloadOutlined />} onClick={() => exportInvitationRows(rowsForExport(rows), 'invitation-results.xlsx')}>Export Results</Button><Button icon={<DownloadOutlined />} onClick={() => exportInvitationRows(rowsForExport(rows.filter((row) => row.invitationResult === 'FAILED' || row.status === 'INVALID' || row.status === 'CONFLICT' || row.serverOutcome === 'INVALID' || row.serverOutcome === 'CONFLICT')), 'invitation-failed-rows.xlsx')}>Export Failed Rows</Button><Button icon={<ReloadOutlined />} onClick={() => void onCompleted()}>Refresh invitation list</Button></Space>
      <Table rowKey="key" size="small" columns={columns as never[]} dataSource={viewRows} pagination={{ pageSize: 8 }} scroll={{ x: 'max-content' }} locale={{ emptyText: 'No results match this filter.' }} />
      <div style={{ display: 'flex', justifyContent: 'flex-end' }}><Button type="primary" onClick={close}>Done</Button></div>
    </Space>}
  </Modal>;
}
