import React, { useState } from 'react';
import {
  Card, Typography, Statistic, Button, Modal, Form, InputNumber, Input,
  Table, Tag, message, Empty,
} from 'antd';
import {
  WalletOutlined, SendOutlined, ArrowUpOutlined, ArrowDownOutlined,
} from '@ant-design/icons';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getWallet, requestWithdrawal } from '../../api/investor';

const { Title, Text } = Typography;

const fmtKES = (v: number) => `KES ${Number(v).toLocaleString('en-KE', { minimumFractionDigits: 2 })}`;

const WalletPage: React.FC = () => {
  const [withdrawOpen, setWithdrawOpen] = useState(false);
  const [form] = Form.useForm();
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ['investor-wallet'],
    queryFn: () => getWallet().then(r => r.data),
  });

  const withdrawMutation = useMutation({
    mutationFn: (values: { amount: number; phone_number: string }) => requestWithdrawal(values),
    onSuccess: (res) => {
      message.success(res.data?.message || 'Withdrawal submitted');
      queryClient.invalidateQueries({ queryKey: ['investor-wallet'] });
      setWithdrawOpen(false);
      form.resetFields();
    },
    onError: (err: any) => {
      message.error(err.response?.data?.message || 'Withdrawal failed');
    },
  });

  const balance = data?.balance ?? 0;
  const totalCredited = data?.total_credited ?? 0;
  const totalWithdrawn = data?.total_withdrawn ?? 0;
  const transactions = data?.transactions?.data ?? [];

  const txColumns = [
    {
      title: 'Date',
      dataIndex: 'created_at',
      key: 'date',
      render: (v: string) => new Date(v).toLocaleDateString('en-KE', { day: 'numeric', month: 'short', year: 'numeric' }),
    },
    {
      title: 'Type',
      dataIndex: 'type',
      key: 'type',
      render: (v: string) => (
        <Tag color={v === 'credit' ? 'green' : 'volcano'} icon={v === 'credit' ? <ArrowDownOutlined /> : <ArrowUpOutlined />}>
          {v === 'credit' ? 'Credit' : 'Debit'}
        </Tag>
      ),
    },
    {
      title: 'Amount',
      dataIndex: 'amount',
      key: 'amount',
      render: (v: number, r: any) => (
        <Text strong style={{ color: r.type === 'credit' ? '#389e0d' : '#cf1322' }}>
          {r.type === 'credit' ? '+' : '-'} {fmtKES(v)}
        </Text>
      ),
    },
    {
      title: 'Description',
      dataIndex: 'description',
      key: 'description',
      render: (v: string) => <Text type="secondary" style={{ fontSize: 13 }}>{v || '—'}</Text>,
    },
    {
      title: 'Balance After',
      dataIndex: 'balance_after',
      key: 'balance_after',
      render: (v: number) => fmtKES(v),
    },
  ];

  return (
    <div>
      <Title level={3} style={{ margin: '0 0 24px', fontWeight: 700 }}>
        <WalletOutlined style={{ marginRight: 8 }} />
        My Wallet
      </Title>

      {/* Balance Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 16, marginBottom: 24 }}>
        <Card>
          <Statistic
            title="Available Balance"
            value={balance}
            formatter={v => fmtKES(v as number)}
            valueStyle={{ color: '#1890ff', fontWeight: 700, fontSize: 28 }}
          />
          <Button
            type="primary"
            icon={<SendOutlined />}
            onClick={() => setWithdrawOpen(true)}
            disabled={balance < 100}
            style={{ marginTop: 16, borderRadius: 8 }}
            block
          >
            Withdraw to M-Pesa
          </Button>
        </Card>
        <Card>
          <Statistic
            title="Total Credited"
            value={totalCredited}
            formatter={v => fmtKES(v as number)}
            valueStyle={{ color: '#389e0d' }}
            prefix={<ArrowDownOutlined />}
          />
        </Card>
        <Card>
          <Statistic
            title="Total Withdrawn"
            value={totalWithdrawn}
            formatter={v => fmtKES(v as number)}
            valueStyle={{ color: '#cf1322' }}
            prefix={<ArrowUpOutlined />}
          />
        </Card>
      </div>

      {/* Transaction History */}
      <Card title="Transaction History" style={{ marginBottom: 24 }}>
        <Table
          dataSource={transactions}
          columns={txColumns}
          rowKey="id"
          loading={isLoading}
          pagination={false}
          scroll={{ x: 600 }}
          locale={{ emptyText: <Empty description="No transactions yet. Your payouts will appear here." /> }}
          size="small"
        />
      </Card>

      {/* Withdraw Modal */}
      <Modal
        open={withdrawOpen}
        title="Withdraw to M-Pesa"
        onCancel={() => { setWithdrawOpen(false); form.resetFields(); }}
        onOk={() => form.submit()}
        okText="Withdraw"
        confirmLoading={withdrawMutation.isPending}
        okButtonProps={{ icon: <SendOutlined />, danger: false }}
      >
        <div style={{ background: '#f6ffed', border: '1px solid #b7eb8f', borderRadius: 8, padding: '12px 16px', marginBottom: 16 }}>
          <Text>Available balance: <Text strong style={{ color: '#389e0d' }}>{fmtKES(balance)}</Text></Text>
        </div>

        <Form
          form={form}
          layout="vertical"
          onFinish={(values) => withdrawMutation.mutate(values)}
        >
          <Form.Item
            name="amount"
            label="Withdrawal Amount (KES)"
            rules={[
              { required: true, message: 'Enter amount' },
              { type: 'number', min: 100, message: 'Minimum withdrawal is KES 100' },
              { type: 'number', max: balance, message: `Cannot exceed balance of ${fmtKES(balance)}` },
            ]}
          >
            <InputNumber
              style={{ width: '100%' }}
              size="large"
              min={100}
              max={balance}
              step={100}
              formatter={v => `${v}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}
              parser={v => Number(v!.replace(/,/g, ''))}
              placeholder="e.g. 5,000"
            />
          </Form.Item>

          <Form.Item
            name="phone_number"
            label="M-Pesa Phone Number"
            rules={[
              { required: true, message: 'Enter M-Pesa number' },
              { pattern: /^(\+?254|0)7\d{8}$/, message: 'Enter a valid Safaricom number (e.g. 0712345678)' },
            ]}
            extra="The M-Pesa number where you'll receive the funds"
          >
            <Input size="large" placeholder="0712345678" maxLength={13} />
          </Form.Item>
        </Form>

        <div style={{ background: '#fffbe6', border: '1px solid #ffe58f', borderRadius: 8, padding: '10px 14px', fontSize: 12, color: '#8c6d1f' }}>
          Funds will be sent to your M-Pesa within a few seconds. Minimum withdrawal: KES 100.
        </div>
      </Modal>
    </div>
  );
};

export default WalletPage;
