import React, { useState } from 'react';
import {
  Card,
  Col,
  Row,
  Select,
  DatePicker,
  Calendar,
  Spin,
  Typography,
  Tag,
  Tooltip,
  List,
  Avatar,
  Empty,
} from 'antd';
import {
  TeamOutlined,
  WarningOutlined,
  CheckCircleOutlined,
  CalendarOutlined,
  ClockCircleOutlined,
  RiseOutlined,
  WalletOutlined,
  BankOutlined,
} from '@ant-design/icons';
import { useQuery } from '@tanstack/react-query';
import { getDashboard, getDashboardCalendar } from '../../api/admin';
import { formatCurrency } from '../../utils/format';
import dayjs from 'dayjs';

const { RangePicker } = DatePicker;
const { Title, Text } = Typography;

const dashboardStyles = `
  .admin-dash-metric {
    border-radius: 16px;
    overflow: hidden;
    transition: all 0.25s ease;
    border: none;
    cursor: default;
  }
  .admin-dash-metric:hover {
    transform: translateY(-3px);
    box-shadow: 0 8px 25px rgba(0,0,0,0.1) !important;
  }
  .metrics-grid {
    display: grid;
    grid-template-columns: repeat(5, 1fr);
    gap: 18px;
    margin-bottom: 28px;
  }
  @media (max-width: 1200px) {
    .metrics-grid { grid-template-columns: repeat(3, 1fr); }
  }
  @media (max-width: 768px) {
    .metrics-grid { grid-template-columns: repeat(2, 1fr); }
    .dashboard-header-controls {
      flex-direction: column;
      align-items: stretch !important;
      width: 100%;
    }
    .dashboard-header-controls .ant-select {
      width: 100% !important;
    }
    .dashboard-calendar .ant-picker-cell .ant-picker-cell-inner {
      min-height: 40px !important;
      padding: 2px 3px !important;
    }
    .cal-payout-badge { padding: 1px 3px !important; }
    .cal-payout-badge > div:first-child { font-size: 9px !important; }
    .cal-payout-badge > div:last-child { font-size: 8px !important; }
    .dashboard-calendar .ant-picker-content th { font-size: 10px !important; }
    .calendar-legend { display: none !important; }
  }
  @media (max-width: 480px) {
    .metrics-grid { grid-template-columns: 1fr; }
    .dashboard-calendar .ant-picker-cell .ant-picker-cell-inner { min-height: 32px !important; }
  }
  .dashboard-calendar .ant-picker-calendar { background: transparent; }
  .dashboard-calendar .ant-picker-calendar-header { padding: 8px 12px 12px; }
  .dashboard-calendar .ant-picker-panel { border-top: none; }
  .dashboard-calendar .ant-picker-cell { padding: 2px 0; }
  .dashboard-calendar .ant-picker-cell .ant-picker-cell-inner {
    min-height: 60px; border-radius: 8px; transition: all 0.2s; padding: 4px 6px;
  }
  .dashboard-calendar .ant-picker-cell:hover .ant-picker-cell-inner { background: #f8fafc !important; }
  .dashboard-calendar .ant-picker-cell-selected .ant-picker-cell-inner,
  .dashboard-calendar .ant-picker-cell-today .ant-picker-cell-inner { background: transparent !important; }
  .dashboard-calendar .ant-picker-cell-today .ant-picker-cell-inner { position: relative; }
  .dashboard-calendar .ant-picker-cell-today .ant-picker-cell-inner::before {
    border-radius: 8px !important; border-color: #6366f1 !important;
  }
  .dashboard-calendar .ant-picker-content th {
    font-size: 12px; font-weight: 600; color: #94a3b8;
    text-transform: uppercase; letter-spacing: 0.5px; padding-bottom: 8px;
  }
  .dashboard-calendar .ant-picker-content td { vertical-align: top; }
  .cal-payout-badge {
    margin-top: 2px; padding: 2px 5px; border-radius: 6px;
    cursor: pointer; transition: all 0.2s ease;
  }
  .cal-payout-badge:hover { transform: scale(1.05); box-shadow: 0 2px 8px rgba(0,0,0,0.1); }
`;

const rangeOptions = [
  { value: 'today', label: 'Today' },
  { value: 'yesterday', label: 'Yesterday' },
  { value: 'last_7_days', label: 'Last 7 Days' },
  { value: 'last_30_days', label: 'Last 30 Days' },
  { value: 'this_month', label: 'This Month' },
  { value: 'last_month', label: 'Last Month' },
  { value: 'this_month_last_year', label: 'This Month Last Year' },
  { value: 'last_year', label: 'Last Year' },
  { value: 'current_financial_year', label: 'Current Financial Year' },
  { value: 'custom', label: 'Custom Range' },
];

interface CalendarSchedule {
  id: number | string;
  due_date: string;
  expected_amount: number;
  paid_amount: number;
  status: string;
  type?: string;
  investor: {
    id: number;
    first_name: string;
    second_name: string;
    last_name: string | null;
    investor_id: string;
  };
  referred?: {
    first_name: string;
    second_name: string;
  };
}

const statusConfig: Record<string, { color: string; label: string }> = {
  pending: { color: '#1677ff', label: 'Pending' },
  overdue: { color: '#ff4d4f', label: 'Overdue' },
  partially_paid: { color: '#faad14', label: 'Partial' },
  paid: { color: '#52c41a', label: 'Paid' },
  paid_in_advance: { color: '#13c2c2', label: 'Advance' },
  commission: { color: '#8b5cf6', label: 'Commission' },
};

const metricStyles: { gradient: string; iconBg: string; iconColor: string }[] = [
  { gradient: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', iconBg: 'rgba(255,255,255,0.2)', iconColor: '#fff' },
  { gradient: 'linear-gradient(135deg, #0d9488 0%, #14b8a6 100%)', iconBg: 'rgba(255,255,255,0.2)', iconColor: '#fff' },
  { gradient: 'linear-gradient(135deg, #2563eb 0%, #3b82f6 100%)', iconBg: 'rgba(255,255,255,0.2)', iconColor: '#fff' },
  { gradient: 'linear-gradient(135deg, #16a34a 0%, #22c55e 100%)', iconBg: 'rgba(255,255,255,0.2)', iconColor: '#fff' },
  { gradient: 'linear-gradient(135deg, #dc2626 0%, #ef4444 100%)', iconBg: 'rgba(255,255,255,0.2)', iconColor: '#fff' },
];

const DashboardPage: React.FC = () => {
  const [range, setRange] = useState('this_month');
  const [customDates, setCustomDates] = useState<[string?, string?]>([]);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [calendarMonth, setCalendarMonth] = useState<string>(dayjs().format('YYYY-MM'));

  const { data: dashboardData, isLoading } = useQuery({
    queryKey: ['dashboard', range, customDates],
    queryFn: () => getDashboard(range, customDates[0], customDates[1]).then((r) => r.data),
  });

  const { data: calendarData } = useQuery({
    queryKey: ['dashboard-calendar', calendarMonth],
    queryFn: () => getDashboardCalendar(calendarMonth).then((r) => r.data),
  });

  const getDateEntries = (dateStr: string): CalendarSchedule[] => calendarData?.[dateStr] ?? [];
  const selectedEntries = selectedDate ? getDateEntries(selectedDate) : [];

  const allUpcoming: CalendarSchedule[] = calendarData
    ? Object.values(calendarData as Record<string, CalendarSchedule[]>)
        .flat()
        .sort((a, b) => dayjs(a.due_date).diff(dayjs(b.due_date)))
    : [];

  const dateCellRender = (value: dayjs.Dayjs) => {
    const dateStr = value.format('YYYY-MM-DD');
    const entries = getDateEntries(dateStr);
    if (!entries.length) return null;

    const totalAmount = entries.reduce((sum, e) => sum + (e.expected_amount - e.paid_amount), 0);
    const payoutEntries = entries.filter((e) => e.type !== 'commission');
    const commissionEntries = entries.filter((e) => e.type === 'commission');
    const hasOverdue = payoutEntries.some((e) => e.status === 'overdue');
    const hasPaid = payoutEntries.length > 0 && payoutEntries.every((e) => e.status === 'paid' || e.status === 'paid_in_advance');
    const hasPartial = payoutEntries.some((e) => e.status === 'partially_paid');
    const hasCommission = commissionEntries.length > 0;
    const isSelected = selectedDate === dateStr;

    const badgeColor = hasPaid && !hasCommission
      ? { bg: '#f0fdf4', border: '#bbf7d0', dot: '#16a34a', text: '#16a34a' }
      : hasOverdue
        ? { bg: '#fef2f2', border: '#fecaca', dot: '#dc2626', text: '#dc2626' }
        : hasPartial
          ? { bg: '#fffbeb', border: '#fde68a', dot: '#d97706', text: '#d97706' }
          : hasCommission && payoutEntries.length === 0
            ? { bg: '#f5f3ff', border: '#ddd6fe', dot: '#8b5cf6', text: '#8b5cf6' }
            : { bg: '#eff6ff', border: '#bfdbfe', dot: '#2563eb', text: '#2563eb' };

    return (
      <Tooltip
        title={
          <div style={{ padding: '4px 0' }}>
            <div style={{ fontWeight: 600, marginBottom: 6, fontSize: 13 }}>
              {payoutEntries.length > 0 && <>{payoutEntries.length} payout{payoutEntries.length > 1 ? 's' : ''}</>}
              {payoutEntries.length > 0 && commissionEntries.length > 0 && ' + '}
              {commissionEntries.length > 0 && <>{commissionEntries.length} commission{commissionEntries.length > 1 ? 's' : ''}</>}
              {' — '}{formatCurrency(totalAmount)}
            </div>
            {entries.slice(0, 5).map((e) => {
              const cfg = statusConfig[e.status] || statusConfig.pending;
              return (
                <div key={e.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 12, fontSize: 12, padding: '2px 0' }}>
                  <span>
                    {e.type === 'commission' ? '🏷 ' : ''}{e.investor.first_name} {e.investor.second_name}
                    {e.type === 'commission' && e.referred ? ` (ref: ${e.referred.first_name})` : ''}
                  </span>
                  <span style={{ color: cfg.color, fontWeight: 500 }}>{formatCurrency(e.expected_amount - e.paid_amount)}</span>
                </div>
              );
            })}
            {entries.length > 5 && (
              <div style={{ fontSize: 11, opacity: 0.7, marginTop: 4 }}>+{entries.length - 5} more</div>
            )}
          </div>
        }
      >
        <div
          className="cal-payout-badge"
          onClick={() => setSelectedDate(isSelected ? null : dateStr)}
          style={{
            background: isSelected ? badgeColor.border : badgeColor.bg,
            border: `1px solid ${isSelected ? badgeColor.dot : badgeColor.border}`,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 11, fontWeight: 600, color: badgeColor.text }}>
            <span style={{ width: 6, height: 6, borderRadius: '50%', background: badgeColor.dot, flexShrink: 0 }} />
            {payoutEntries.length > 0 && <>{payoutEntries.length} payout{payoutEntries.length > 1 ? 's' : ''}</>}
            {payoutEntries.length > 0 && commissionEntries.length > 0 && ' + '}
            {commissionEntries.length > 0 && <>{commissionEntries.length} comm.</>}
          </div>
          <div style={{ fontSize: 10, color: '#64748b', lineHeight: 1.3, fontWeight: 500 }}>
            {formatCurrency(totalAmount).replace('KES ', '')}
          </div>
        </div>
      </Tooltip>
    );
  };

  const metrics = [
    { title: 'New Investors', value: dashboardData?.new_investors ?? 0, icon: <TeamOutlined style={{ fontSize: 22 }} /> },
    { title: 'Total Invested', value: formatCurrency(dashboardData?.total_sum_invested ?? 0), icon: <RiseOutlined style={{ fontSize: 22 }} /> },
    { title: 'Due Payout', value: formatCurrency(dashboardData?.total_due_payout ?? 0), icon: <WalletOutlined style={{ fontSize: 22 }} /> },
    { title: 'Payout Paid', value: formatCurrency(dashboardData?.total_payout_paid ?? 0), icon: <CheckCircleOutlined style={{ fontSize: 22 }} /> },
    { title: 'Total Overdue', value: formatCurrency(dashboardData?.total_overdue ?? 0), icon: <WarningOutlined style={{ fontSize: 22 }} /> },
  ];

  return (
    <div style={{ maxWidth: 1400, margin: '0 auto' }}>
      <style>{dashboardStyles}</style>

      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 28, flexWrap: 'wrap', gap: 16 }}>
        <div>
          <Text style={{ color: '#94a3b8', fontSize: 13, fontWeight: 500, display: 'block', marginBottom: 2 }}>
            {dayjs().format('dddd, MMMM D, YYYY')}
          </Text>
          <Title level={3} style={{ margin: 0, fontWeight: 700, color: '#0f172a' }}>
            Dashboard Overview
          </Title>
        </div>
        <div className="dashboard-header-controls" style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <Select
            value={range}
            onChange={setRange}
            options={rangeOptions}
            style={{ width: 200, minWidth: 140 }}
            size="middle"
          />
          {range === 'custom' && (
            <RangePicker
              onChange={(_, dateStrings) => setCustomDates(dateStrings as [string, string])}
              size="middle"
              style={{ maxWidth: '100%' }}
            />
          )}
        </div>
      </div>

      {/* Gradient Metric Cards */}
      <Spin spinning={isLoading}>
        <div className="metrics-grid">
          {metrics.map((m, i) => {
            const style = metricStyles[i];
            return (
              <div
                key={i}
                className="admin-dash-metric"
                style={{
                  background: style.gradient,
                  padding: '22px 20px',
                  boxShadow: '0 4px 14px rgba(0,0,0,0.08)',
                  position: 'relative',
                  overflow: 'hidden',
                }}
              >
                {/* Decorative circle */}
                <div style={{
                  position: 'absolute', top: -20, right: -20,
                  width: 80, height: 80, borderRadius: '50%',
                  background: 'rgba(255,255,255,0.08)',
                }} />
                <div style={{
                  position: 'absolute', bottom: -15, right: 20,
                  width: 50, height: 50, borderRadius: '50%',
                  background: 'rgba(255,255,255,0.05)',
                }} />

                <div style={{ position: 'relative', zIndex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
                    <Text style={{ color: 'rgba(255,255,255,0.8)', fontSize: 13, fontWeight: 500 }}>
                      {m.title}
                    </Text>
                    <div style={{
                      width: 42, height: 42, borderRadius: 12,
                      background: style.iconBg,
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      color: style.iconColor, flexShrink: 0,
                    }}>
                      {m.icon}
                    </div>
                  </div>
                  <Text style={{ color: '#fff', fontSize: 24, fontWeight: 700, display: 'block', lineHeight: 1.2 }}>
                    {m.value}
                  </Text>
                </div>
              </div>
            );
          })}
        </div>
      </Spin>

      {/* Quick Summary Row */}
      <Row gutter={[18, 18]} style={{ marginBottom: 28 }}>
        <Col xs={24} sm={8}>
          <Card bordered={false} style={{ borderRadius: 14, boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }} styles={{ body: { padding: '18px 20px' } }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              <div style={{ width: 44, height: 44, borderRadius: 12, background: '#f0f0ff', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#6366f1', fontSize: 20 }}>
                <BankOutlined />
              </div>
              <div>
                <Text type="secondary" style={{ fontSize: 12, display: 'block' }}>Active Contracts</Text>
                <Text strong style={{ fontSize: 20, color: '#0f172a' }}>{dashboardData?.active_contracts ?? '—'}</Text>
              </div>
            </div>
          </Card>
        </Col>
        <Col xs={24} sm={8}>
          <Card bordered={false} style={{ borderRadius: 14, boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }} styles={{ body: { padding: '18px 20px' } }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              <div style={{ width: 44, height: 44, borderRadius: 12, background: '#ecfdf5', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#0d9488', fontSize: 20 }}>
                <TeamOutlined />
              </div>
              <div>
                <Text type="secondary" style={{ fontSize: 12, display: 'block' }}>Total Investors</Text>
                <Text strong style={{ fontSize: 20, color: '#0f172a' }}>{dashboardData?.total_investors ?? '—'}</Text>
              </div>
            </div>
          </Card>
        </Col>
        <Col xs={24} sm={8}>
          <Card bordered={false} style={{ borderRadius: 14, boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }} styles={{ body: { padding: '18px 20px' } }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              <div style={{ width: 44, height: 44, borderRadius: 12, background: '#fef2f2', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#dc2626', fontSize: 20 }}>
                <ClockCircleOutlined />
              </div>
              <div>
                <Text type="secondary" style={{ fontSize: 12, display: 'block' }}>Pending Payouts</Text>
                <Text strong style={{ fontSize: 20, color: '#0f172a' }}>{dashboardData?.pending_payouts ?? '—'}</Text>
              </div>
            </div>
          </Card>
        </Col>
      </Row>

      {/* Calendar + Upcoming Payouts */}
      <Row gutter={[20, 20]}>
        <Col xs={24} lg={16}>
          <Card
            bordered={false}
            style={{ borderRadius: 16, boxShadow: '0 1px 4px rgba(0,0,0,0.06)', overflow: 'hidden' }}
            styles={{
              header: { borderBottom: 'none', padding: '20px 24px 0' },
              body: { padding: '0 16px 16px' },
            }}
            title={
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <div style={{
                    width: 40, height: 40, borderRadius: 12, background: '#eff6ff',
                    display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#2563eb', fontSize: 18,
                  }}>
                    <CalendarOutlined />
                  </div>
                  <div>
                    <Text strong style={{ fontSize: 16 }}>Payout Calendar</Text>
                    <br />
                    <Text type="secondary" style={{ fontSize: 12 }}>Click on a date to view payout details</Text>
                  </div>
                </div>
                <div className="calendar-legend" style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                  {[
                    { color: '#2563eb', label: 'Pending' },
                    { color: '#dc2626', label: 'Overdue' },
                    { color: '#d97706', label: 'Partial' },
                    { color: '#16a34a', label: 'Paid' },
                    { color: '#8b5cf6', label: 'Commission' },
                  ].map((item) => (
                    <div key={item.label} style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 11, color: '#64748b' }}>
                      <span style={{ width: 8, height: 8, borderRadius: '50%', background: item.color, flexShrink: 0 }} />
                      {item.label}
                    </div>
                  ))}
                </div>
              </div>
            }
          >
            <div className="dashboard-calendar">
              <Calendar
                fullscreen={false}
                cellRender={(date) => dateCellRender(date as dayjs.Dayjs)}
                onPanelChange={(value) => setCalendarMonth(value.format('YYYY-MM'))}
              />
            </div>
          </Card>
        </Col>

        {/* Sidebar */}
        <Col xs={24} lg={8}>
          {selectedDate && selectedEntries.length > 0 ? (
            <Card
              bordered={false}
              style={{ borderRadius: 16, boxShadow: '0 1px 4px rgba(0,0,0,0.06)', overflow: 'hidden' }}
              styles={{
                header: { borderBottom: 'none', padding: '0' },
                body: { padding: '0', maxHeight: 520, overflowY: 'auto' },
              }}
              title={
                <div style={{ background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', padding: '20px', color: '#fff' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                    <div>
                      <div style={{ fontSize: 32, fontWeight: 700, lineHeight: 1 }}>
                        {dayjs(selectedDate).format('DD')}
                      </div>
                      <div style={{ fontSize: 14, opacity: 0.8, marginTop: 4 }}>
                        {dayjs(selectedDate).format('dddd, MMMM YYYY')}
                      </div>
                    </div>
                    <Tag
                      style={{ cursor: 'pointer', borderRadius: 8, border: '1px solid rgba(255,255,255,0.3)', background: 'rgba(255,255,255,0.15)', color: '#fff', fontSize: 12 }}
                      onClick={() => setSelectedDate(null)}
                    >
                      Clear
                    </Tag>
                  </div>
                  <div style={{ display: 'flex', gap: 16, marginTop: 16 }}>
                    <div style={{ background: 'rgba(255,255,255,0.12)', borderRadius: 10, padding: '8px 14px', flex: 1 }}>
                      <div style={{ fontSize: 11, opacity: 0.7 }}>Payouts</div>
                      <div style={{ fontSize: 18, fontWeight: 700 }}>{selectedEntries.length}</div>
                    </div>
                    <div style={{ background: 'rgba(255,255,255,0.12)', borderRadius: 10, padding: '8px 14px', flex: 1 }}>
                      <div style={{ fontSize: 11, opacity: 0.7 }}>Total Due</div>
                      <div style={{ fontSize: 18, fontWeight: 700 }}>
                        {formatCurrency(selectedEntries.reduce((s, e) => s + (e.expected_amount - e.paid_amount), 0)).replace('KES ', '')}
                      </div>
                    </div>
                  </div>
                </div>
              }
            >
              <List
                dataSource={selectedEntries}
                renderItem={(entry) => {
                  const remaining = entry.expected_amount - entry.paid_amount;
                  const cfg = statusConfig[entry.status] || statusConfig.pending;
                  const isCommission = entry.type === 'commission';
                  return (
                    <List.Item style={{ padding: '14px 20px', borderBottom: '1px solid #f1f5f9' }}>
                      <List.Item.Meta
                        avatar={
                          <Avatar style={{ background: cfg.color, fontWeight: 600 }} size={40}>
                            {entry.investor.first_name[0]}{entry.investor.second_name[0]}
                          </Avatar>
                        }
                        title={
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <Text style={{ fontSize: 13, fontWeight: 600 }}>
                              {entry.investor.first_name} {entry.investor.second_name}
                            </Text>
                            <Tag color={cfg.color} style={{ borderRadius: 6, fontSize: 11, margin: 0 }}>{cfg.label}</Tag>
                          </div>
                        }
                        description={
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 2 }}>
                            <Text type="secondary" style={{ fontSize: 11 }}>
                              {isCommission && entry.referred
                                ? `Commission (ref: ${entry.referred.first_name} ${entry.referred.second_name})`
                                : entry.investor.investor_id}
                            </Text>
                            <Text style={{ fontSize: 15, fontWeight: 700, color: '#1e293b' }}>{formatCurrency(remaining)}</Text>
                          </div>
                        }
                      />
                    </List.Item>
                  );
                }}
              />
            </Card>
          ) : (
            <Card
              bordered={false}
              style={{ borderRadius: 16, boxShadow: '0 1px 4px rgba(0,0,0,0.06)', overflow: 'hidden' }}
              styles={{
                header: { borderBottom: 'none', padding: '20px 20px 0' },
                body: { padding: '0 8px 8px', maxHeight: 520, overflowY: 'auto' },
              }}
              title={
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <div style={{
                    width: 40, height: 40, borderRadius: 12, background: '#fef2f2',
                    display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#dc2626', fontSize: 18,
                  }}>
                    <ClockCircleOutlined />
                  </div>
                  <div>
                    <Text strong style={{ fontSize: 16 }}>Upcoming Payouts</Text>
                    <br />
                    <Text type="secondary" style={{ fontSize: 12 }}>Click a calendar date for details</Text>
                  </div>
                </div>
              }
            >
              {allUpcoming.length === 0 ? (
                <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No upcoming payouts" style={{ padding: '40px 0' }} />
              ) : (
                <List
                  dataSource={allUpcoming.slice(0, 15)}
                  renderItem={(entry) => {
                    const remaining = entry.expected_amount - entry.paid_amount;
                    const cfg = statusConfig[entry.status] || statusConfig.pending;
                    const dueDate = dayjs(entry.due_date);
                    const isToday = dueDate.isSame(dayjs(), 'day');
                    const isCommission = entry.type === 'commission';
                    return (
                      <List.Item style={{ padding: '12px', borderBottom: '1px solid #f8fafc', margin: '0 8px', borderRadius: 10 }}>
                        <List.Item.Meta
                          avatar={
                            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', minWidth: 44, background: isCommission ? '#f5f3ff' : '#f8fafc', borderRadius: 10, padding: '6px 8px' }}>
                              <Text style={{ fontSize: 16, fontWeight: 700, color: '#1e293b', lineHeight: 1 }}>{dueDate.format('DD')}</Text>
                              <Text style={{ fontSize: 10, color: '#94a3b8', textTransform: 'uppercase', fontWeight: 600 }}>{dueDate.format('MMM')}</Text>
                            </div>
                          }
                          title={
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                              <Text style={{ fontSize: 13, fontWeight: 500 }}>{entry.investor.first_name} {entry.investor.second_name}</Text>
                              <Text strong style={{ fontSize: 13, color: '#1e293b' }}>{formatCurrency(remaining)}</Text>
                            </div>
                          }
                          description={
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                              {isToday ? (
                                <Tag color="#6366f1" style={{ borderRadius: 6, fontSize: 10, margin: 0 }}>Today</Tag>
                              ) : (
                                <Text type="secondary" style={{ fontSize: 11 }}>
                                  {isCommission && entry.referred
                                    ? `Comm. (ref: ${entry.referred.first_name})`
                                    : dueDate.format('ddd, MMM D')}
                                </Text>
                              )}
                              <Tag color={cfg.color} style={{ borderRadius: 6, fontSize: 10, margin: 0 }}>{cfg.label}</Tag>
                            </div>
                          }
                        />
                      </List.Item>
                    );
                  }}
                />
              )}
              {allUpcoming.length > 15 && (
                <div style={{ textAlign: 'center', padding: '12px 0', borderTop: '1px solid #f1f5f9' }}>
                  <Text type="secondary" style={{ fontSize: 12 }}>+{allUpcoming.length - 15} more payouts</Text>
                </div>
              )}
            </Card>
          )}
        </Col>
      </Row>
    </div>
  );
};

export default DashboardPage;
