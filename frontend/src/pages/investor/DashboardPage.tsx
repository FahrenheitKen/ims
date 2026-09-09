import React, { useState } from 'react';
import { Card, Row, Col, Typography, Button, message, Table, Tag, Spin, Progress, Modal, Form, InputNumber, Input } from 'antd';
import {
  CopyOutlined, GiftOutlined, TeamOutlined, DollarOutlined, ClockCircleOutlined,
  WalletOutlined, RiseOutlined, BankOutlined, CalendarOutlined, CheckCircleOutlined,
  ArrowUpOutlined, ArrowDownOutlined, FundOutlined, SendOutlined,
} from '@ant-design/icons';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getInvestorDashboard, getInvestorReferrals, getInvestorPortalContracts, getWallet, requestWithdrawal } from '../../api/investor';
import { formatCurrency, formatRate, formatDate } from '../../utils/format';
import type { Contract } from '../../types';

const { Text, Paragraph } = Typography;

const InvestorDashboardPage: React.FC = () => {
  const [withdrawOpen, setWithdrawOpen] = useState(false);
  const [withdrawForm] = Form.useForm();
  const queryClient = useQueryClient();

  const withdrawMutation = useMutation({
    mutationFn: (values: { amount: number; phone_number: string }) => requestWithdrawal(values),
    onSuccess: (res) => {
      message.success(res.data?.message || 'Withdrawal submitted');
      queryClient.invalidateQueries({ queryKey: ['investor-wallet'] });
      setWithdrawOpen(false);
      withdrawForm.resetFields();
    },
    onError: (err: any) => {
      message.error(err.response?.data?.message || 'Withdrawal failed');
    },
  });

  const { data, isLoading } = useQuery({
    queryKey: ['investor-dashboard'],
    queryFn: () => getInvestorDashboard().then(r => r.data),
  });

  const { data: referralData } = useQuery({
    queryKey: ['investor-referrals'],
    queryFn: () => getInvestorReferrals().then(r => r.data),
  });

  const { data: contracts } = useQuery({
    queryKey: ['investor-portal-contracts'],
    queryFn: () => getInvestorPortalContracts().then(r => r.data),
  });

  const { data: walletData } = useQuery({
    queryKey: ['investor-wallet'],
    queryFn: () => getWallet().then(r => r.data),
  });

  if (isLoading) return <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '60vh' }}><Spin size="large" /></div>;

  const summary = data?.summary;
  const balance = walletData?.wallet?.balance ?? 0;
  const totalCredited = walletData?.wallet?.total_credited ?? 0;
  const totalWithdrawn = walletData?.wallet?.total_withdrawn ?? 0;

  const affiliateUrl = referralData?.referral_code
    ? `${window.location.origin}/investor/register?ref=${encodeURIComponent(referralData.referral_code)}`
    : '';

  const copyCode = async () => {
    const text = affiliateUrl || referralData?.referral_code || '';
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      message.success('Affiliate link copied!');
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      message.success('Affiliate link copied!');
    }
  };

  const activeContracts = (contracts || []).filter((c: Contract) => c.status === 'active');
  const totalPaid = summary?.total_paid ?? 0;
  const totalDue = summary?.total_due_to_date ?? 0;
  const paymentProgress = totalDue > 0 ? Math.min(Math.round((totalPaid / (totalPaid + totalDue)) * 100), 100) : 100;

  return (
    <div style={{ maxWidth: 1200, margin: '0 auto' }}>
      {/* 1. Wallet Hero Card */}
      <Card
        style={{
          marginBottom: 24,
          background: 'linear-gradient(135deg, #1e1b4b 0%, #312e81 40%, #4338ca 100%)',
          border: 'none',
          borderRadius: 16,
          overflow: 'hidden',
          position: 'relative',
        }}
        styles={{ body: { padding: 'clamp(20px, 4vw, 32px)' } }}
      >
        {/* Decorative circles */}
        <div style={{ position: 'absolute', top: -40, right: -40, width: 180, height: 180, borderRadius: '50%', background: 'rgba(99,102,241,0.15)' }} />
        <div style={{ position: 'absolute', bottom: -30, left: '50%', width: 120, height: 120, borderRadius: '50%', background: 'rgba(139,92,246,0.1)' }} />

        <Row gutter={[24, 20]} align="middle">
          <Col xs={24} md={10}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 8 }}>
              <div style={{ width: 44, height: 44, borderRadius: 12, background: 'rgba(255,255,255,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <WalletOutlined style={{ fontSize: 22, color: '#a5b4fc' }} />
              </div>
              <Text style={{ color: 'rgba(255,255,255,0.65)', fontSize: 14, fontWeight: 500, textTransform: 'uppercase', letterSpacing: 1 }}>
                Available Balance
              </Text>
            </div>
            <div style={{ fontSize: 'clamp(28px, 5vw, 40px)', fontWeight: 800, color: '#fff', lineHeight: 1.1, marginBottom: 12 }}>
              {formatCurrency(balance)}
            </div>
            <Button
              type="primary"
              size="large"
              icon={<SendOutlined />}
              disabled={balance < 100}
              onClick={() => setWithdrawOpen(true)}
              style={{ borderRadius: 10, fontWeight: 600, height: 42, background: 'rgba(255,255,255,0.2)', border: '1px solid rgba(255,255,255,0.3)', backdropFilter: 'blur(10px)' }}
            >
              Withdraw
            </Button>
          </Col>
          <Col xs={24} md={14}>
            <Row gutter={[16, 16]}>
              <Col xs={12}>
                <div style={{ background: 'rgba(255,255,255,0.08)', borderRadius: 12, padding: 'clamp(12px, 2vw, 18px)', backdropFilter: 'blur(10px)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
                    <ArrowDownOutlined style={{ color: '#4ade80', fontSize: 14 }} />
                    <span style={{ color: 'rgba(255,255,255,0.6)', fontSize: 12, fontWeight: 500 }}>Total Deposit</span>
                  </div>
                  <div style={{ color: '#4ade80', fontSize: 'clamp(18px, 3vw, 24px)', fontWeight: 700 }}>{formatCurrency(totalCredited)}</div>
                </div>
              </Col>
              <Col xs={12}>
                <div style={{ background: 'rgba(255,255,255,0.08)', borderRadius: 12, padding: 'clamp(12px, 2vw, 18px)', backdropFilter: 'blur(10px)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
                    <ArrowUpOutlined style={{ color: '#f87171', fontSize: 14 }} />
                    <span style={{ color: 'rgba(255,255,255,0.6)', fontSize: 12, fontWeight: 500 }}>Total Withdrawn</span>
                  </div>
                  <div style={{ color: '#f87171', fontSize: 'clamp(18px, 3vw, 24px)', fontWeight: 700 }}>{formatCurrency(totalWithdrawn)}</div>
                </div>
              </Col>
            </Row>
          </Col>
        </Row>
      </Card>

      {/* 2. Investment Stats */}
      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        <Col xs={24} sm={12} lg={6}>
          <Card style={{ borderRadius: 14, borderLeft: '4px solid #6366f1', height: '100%' }} styles={{ body: { padding: '20px' } }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
              <div style={{ width: 38, height: 38, borderRadius: 10, background: '#eef2ff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <BankOutlined style={{ fontSize: 18, color: '#6366f1' }} />
              </div>
              <Text style={{ color: '#64748b', fontSize: 13, fontWeight: 500 }}>Total Invested</Text>
            </div>
            <div style={{ fontSize: 22, fontWeight: 700, color: '#1e293b' }}>{formatCurrency(summary?.total_invested ?? 0)}</div>
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card style={{ borderRadius: 14, borderLeft: '4px solid #16a34a', height: '100%' }} styles={{ body: { padding: '20px' } }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
              <div style={{ width: 38, height: 38, borderRadius: 10, background: '#f0fdf4', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <RiseOutlined style={{ fontSize: 18, color: '#16a34a' }} />
              </div>
              <Text style={{ color: '#64748b', fontSize: 13, fontWeight: 500 }}>Monthly Payout</Text>
            </div>
            <div style={{ fontSize: 22, fontWeight: 700, color: '#16a34a' }}>{formatCurrency(summary?.monthly_payout ?? 0)}</div>
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card style={{ borderRadius: 14, borderLeft: '4px solid #f59e0b', height: '100%' }} styles={{ body: { padding: '20px' } }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
              <div style={{ width: 38, height: 38, borderRadius: 10, background: '#fffbeb', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <ClockCircleOutlined style={{ fontSize: 18, color: '#f59e0b' }} />
              </div>
              <Text style={{ color: '#64748b', fontSize: 13, fontWeight: 500 }}>Due to Date</Text>
            </div>
            <div style={{ fontSize: 22, fontWeight: 700, color: totalDue > 0 ? '#dc2626' : '#16a34a' }}>{formatCurrency(totalDue)}</div>
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card style={{ borderRadius: 14, borderLeft: '4px solid #0ea5e9', height: '100%' }} styles={{ body: { padding: '20px' } }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
              <div style={{ width: 38, height: 38, borderRadius: 10, background: '#f0f9ff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <CheckCircleOutlined style={{ fontSize: 18, color: '#0ea5e9' }} />
              </div>
              <Text style={{ color: '#64748b', fontSize: 13, fontWeight: 500 }}>Amount Paid</Text>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <div style={{ fontSize: 22, fontWeight: 700, color: '#0ea5e9' }}>{formatCurrency(totalPaid)}</div>
            </div>
            <Progress percent={paymentProgress} size="small" strokeColor="#0ea5e9" showInfo={false} style={{ marginTop: 8 }} />
          </Card>
        </Col>
      </Row>

      {/* 3. Contracts */}
      <Card
        title={
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ width: 32, height: 32, borderRadius: 8, background: '#eef2ff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <FundOutlined style={{ color: '#6366f1', fontSize: 16 }} />
            </div>
            <span style={{ fontWeight: 600, fontSize: 16 }}>Active Contracts</span>
            {activeContracts.length > 0 && (
              <Tag color="green" style={{ borderRadius: 10, fontWeight: 600 }}>{activeContracts.length}</Tag>
            )}
          </div>
        }
        style={{ marginBottom: 24, borderRadius: 14 }}
        styles={{ header: { borderBottom: '1px solid #f1f5f9' } }}
      >
        <Table
          columns={[
            {
              title: 'Contract', dataIndex: 'contract_id', key: 'contract_id',
              render: (v: string) => <Text strong style={{ color: '#6366f1' }}>{v}</Text>,
            },
            {
              title: 'Invested', dataIndex: 'total_invested', key: 'total_invested',
              render: (v: number) => <Text strong>{formatCurrency(v)}</Text>,
            },
            {
              title: 'Rate', dataIndex: 'interest_rate', key: 'interest_rate',
              render: (v: number) => <Tag color="blue" style={{ borderRadius: 6 }}>{formatRate(v)}</Tag>,
            },
            {
              title: 'Monthly Payout', dataIndex: 'monthly_payout', key: 'monthly_payout',
              render: (v: number) => <Text style={{ color: '#16a34a', fontWeight: 600 }}>{formatCurrency(v)}</Text>,
            },
            {
              title: 'Period', key: 'period',
              render: (_: unknown, r: Contract) => (
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <CalendarOutlined style={{ color: '#94a3b8', fontSize: 13 }} />
                  <span style={{ fontSize: 13 }}>{formatDate(r.start_date)} — {formatDate(r.end_date)}</span>
                </div>
              ),
            },
            {
              title: 'Status', dataIndex: 'status', key: 'status',
              render: (s: string) => (
                <Tag
                  color={s === 'active' ? 'success' : s === 'completed' ? 'processing' : 'default'}
                  style={{ borderRadius: 8, fontWeight: 600, textTransform: 'capitalize' }}
                >
                  {s}
                </Tag>
              ),
            },
          ]}
          dataSource={contracts}
          rowKey="id"
          pagination={false}
          scroll={{ x: 700 }}
          size="small"
        />
      </Card>

      {/* 4. Referral Code */}
      <Card
        style={{
          marginBottom: 16,
          background: 'linear-gradient(135deg, #0f172a 0%, #1e3a5f 50%, #1e40af 100%)',
          border: 'none',
          borderRadius: 16,
          position: 'relative',
          overflow: 'hidden',
        }}
        styles={{ body: { padding: 'clamp(20px, 4vw, 28px)' } }}
      >
        <div style={{ position: 'absolute', top: -30, right: -30, width: 140, height: 140, borderRadius: '50%', background: 'rgba(251,191,36,0.08)' }} />
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16 }}>
          <div style={{ position: 'relative' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
              <div style={{ width: 40, height: 40, borderRadius: 10, background: 'rgba(251,191,36,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <GiftOutlined style={{ color: '#fbbf24', fontSize: 20 }} />
              </div>
              <Text style={{ color: 'rgba(255,255,255,0.8)', fontSize: 14, fontWeight: 600, textTransform: 'uppercase', letterSpacing: 1 }}>
                Your Affiliate Link
              </Text>
            </div>
            <div style={{ fontSize: 'clamp(14px, 2.5vw, 18px)', fontWeight: 600, color: '#fbbf24', wordBreak: 'break-all', letterSpacing: 0.3, marginBottom: 6, lineHeight: 1.4 }}>
              {affiliateUrl || '--------'}
            </div>
            <Paragraph style={{ color: 'rgba(255,255,255,0.5)', fontSize: 13, marginBottom: 0, maxWidth: 400 }}>
              Share this link with friends and a commission when they Trade with Us.
            </Paragraph>
          </div>
          <Button
            icon={<CopyOutlined />}
            size="large"
            onClick={copyCode}
            style={{ borderRadius: 12, fontWeight: 600, height: 48, background: 'rgba(251,191,36,0.2)', color: '#fbbf24', border: '1px solid rgba(251,191,36,0.35)', fontSize: 15 }}
          >
            Copy Link
          </Button>
        </div>
      </Card>

      {/* 5. Referral Stats */}
      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        <Col xs={12} sm={6}>
          <Card style={{ borderRadius: 14, textAlign: 'center' }} styles={{ body: { padding: '16px 12px' } }}>
            <div style={{ width: 40, height: 40, borderRadius: '50%', background: '#eef2ff', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 10px' }}>
              <TeamOutlined style={{ color: '#6366f1', fontSize: 18 }} />
            </div>
            <div style={{ fontSize: 24, fontWeight: 700, color: '#1e293b' }}>{referralData?.stats?.total_referrals || 0}</div>
            <Text style={{ color: '#94a3b8', fontSize: 12, fontWeight: 500 }}>Total Referrals</Text>
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card style={{ borderRadius: 14, textAlign: 'center' }} styles={{ body: { padding: '16px 12px' } }}>
            <div style={{ width: 40, height: 40, borderRadius: '50%', background: '#f0fdf4', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 10px' }}>
              <CheckCircleOutlined style={{ color: '#16a34a', fontSize: 18 }} />
            </div>
            <div style={{ fontSize: 24, fontWeight: 700, color: '#16a34a' }}>{referralData?.stats?.approved_referrals || 0}</div>
            <Text style={{ color: '#94a3b8', fontSize: 12, fontWeight: 500 }}>Approved</Text>
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card style={{ borderRadius: 14, textAlign: 'center' }} styles={{ body: { padding: '16px 12px' } }}>
            <div style={{ width: 40, height: 40, borderRadius: '50%', background: '#f0fdf4', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 10px' }}>
              <DollarOutlined style={{ color: '#16a34a', fontSize: 18 }} />
            </div>
            <div style={{ fontSize: 24, fontWeight: 700, color: '#16a34a' }}>{formatCurrency(referralData?.stats?.total_earned || 0)}</div>
            <Text style={{ color: '#94a3b8', fontSize: 12, fontWeight: 500 }}>Earned</Text>
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card style={{ borderRadius: 14, textAlign: 'center' }} styles={{ body: { padding: '16px 12px' } }}>
            <div style={{ width: 40, height: 40, borderRadius: '50%', background: '#fffbeb', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 10px' }}>
              <ClockCircleOutlined style={{ color: '#f59e0b', fontSize: 18 }} />
            </div>
            <div style={{ fontSize: 24, fontWeight: 700, color: '#f59e0b' }}>{formatCurrency(referralData?.stats?.total_pending || 0)}</div>
            <Text style={{ color: '#94a3b8', fontSize: 12, fontWeight: 500 }}>Pending</Text>
          </Card>
        </Col>
      </Row>

      {/* Withdraw Modal */}
      <Modal
        title={<span style={{ fontWeight: 700 }}>Withdraw to M-Pesa</span>}
        open={withdrawOpen}
        onCancel={() => { setWithdrawOpen(false); withdrawForm.resetFields(); }}
        onOk={() => withdrawForm.submit()}
        confirmLoading={withdrawMutation.isPending}
        okText="Withdraw"
        centered
      >
        <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: 10, padding: '12px 16px', marginBottom: 16 }}>
          <Text style={{ color: '#166534', fontSize: 14 }}>Available: <strong>{formatCurrency(balance)}</strong></Text>
        </div>
        <Form
          form={withdrawForm}
          layout="vertical"
          onFinish={(values) => withdrawMutation.mutate(values)}
        >
          <Form.Item
            name="amount"
            label="Amount (KES)"
            rules={[
              { required: true, message: 'Enter amount' },
              { type: 'number', min: 100, message: 'Minimum KES 100' },
              { type: 'number', max: balance, message: `Maximum ${formatCurrency(balance)}` },
            ]}
          >
            <InputNumber style={{ width: '100%' }} size="large" min={100} max={balance} placeholder="Enter amount" />
          </Form.Item>
          <Form.Item
            name="phone_number"
            label="M-Pesa Phone Number"
            rules={[{ required: true, message: 'Enter M-Pesa number' }]}
          >
            <Input size="large" placeholder="e.g. 0712345678" maxLength={13} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default InvestorDashboardPage;
