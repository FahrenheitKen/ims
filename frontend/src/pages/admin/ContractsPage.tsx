import React, { useState } from 'react';
import { Table, Input, Select, Tag, Space, Typography, Button, Dropdown, Modal, Form, InputNumber, DatePicker, message } from 'antd';
import { SearchOutlined, EyeOutlined, EditOutlined, DeleteOutlined, DownOutlined, FileProtectOutlined, ExclamationCircleOutlined } from '@ant-design/icons';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { getContracts, updateContract, deleteContract } from '../../api/admin';
import { formatCurrency, formatDate, formatRate } from '../../utils/format';
import type { Contract } from '../../types';
import dayjs from 'dayjs';

const { Title } = Typography;

const statusColor: Record<string, string> = {
  active: 'green',
  completed: 'blue',
  deactivated: 'orange',
  closed: 'red',
};

const ContractsPage: React.FC = () => {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<string>('');
  const [page, setPage] = useState(1);
  const [editModal, setEditModal] = useState(false);
  const [editingContract, setEditingContract] = useState<Contract | null>(null);
  const [form] = Form.useForm();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ['contracts', search, status, page],
    queryFn: () => getContracts({ search, status: status || undefined, page, per_page: 15 }).then(r => r.data),
  });

  const editMutation = useMutation({
    mutationFn: (values: { total_invested: number; interest_rate: number; start_date: string }) =>
      updateContract(editingContract!.id, values),
    onSuccess: () => {
      message.success('Contract updated successfully');
      setEditModal(false);
      setEditingContract(null);
      queryClient.invalidateQueries({ queryKey: ['contracts'] });
    },
    onError: (err: any) => message.error(err.response?.data?.message || 'Failed to update contract'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => deleteContract(id),
    onSuccess: () => {
      message.success('Contract deleted successfully');
      queryClient.invalidateQueries({ queryKey: ['contracts'] });
    },
    onError: (err: any) => message.error(err.response?.data?.message || 'Failed to delete contract'),
  });

  const openEdit = (record: Contract) => {
    setEditingContract(record);
    form.setFieldsValue({
      total_invested: Number(record.total_invested),
      interest_rate: Number((Number(record.interest_rate) * 100).toFixed(2)),
      start_date: dayjs(record.start_date),
    });
    setEditModal(true);
  };

  const handleEdit = () => {
    form.validateFields().then(values => {
      editMutation.mutate({
        total_invested: values.total_invested,
        interest_rate: values.interest_rate,
        start_date: values.start_date.format('YYYY-MM-DD'),
      });
    });
  };

  const confirmDelete = (record: Contract) => {
    Modal.confirm({
      title: 'Delete Contract',
      icon: <ExclamationCircleOutlined />,
      content: `Are you sure you want to permanently delete contract ${record.contract_id}? This will remove all associated payout schedules, transactions, and allocations. This action cannot be undone.`,
      okText: 'Delete',
      okType: 'danger',
      onOk: () => deleteMutation.mutateAsync(record.id),
    });
  };

  const columns = [
    {
      title: 'Actions',
      key: 'actions',
      width: 110,
      render: (_: unknown, record: Contract) => (
        <Dropdown
          menu={{
            items: [
              { key: 'view', icon: <EyeOutlined />, label: 'View' },
              { key: 'edit', icon: <EditOutlined />, label: 'Edit' },
              { type: 'divider' },
              { key: 'delete', icon: <DeleteOutlined />, label: 'Delete', danger: true },
            ],
            onClick: ({ key }) => {
              if (key === 'view') navigate(`/admin/contracts/${record.id}`);
              if (key === 'edit') openEdit(record);
              if (key === 'delete') confirmDelete(record);
            },
          }}
          trigger={['click']}
        >
          <Button size="small" type="primary">Actions <DownOutlined /></Button>
        </Dropdown>
      ),
    },
    {
      title: 'Contract ID',
      dataIndex: 'contract_id',
      key: 'contract_id',
      render: (text: string, record: Contract) => (
        <a onClick={() => navigate(`/admin/contracts/${record.id}`)} style={{ fontWeight: 700 }}>{text}</a>
      ),
    },
    {
      title: 'Investor',
      key: 'investor',
      render: (_: unknown, record: Contract) =>
        record.investor
          ? `${record.investor.prefix ? record.investor.prefix + ' ' : ''}${record.investor.first_name} ${record.investor.second_name}${record.investor.last_name ? ' ' + record.investor.last_name : ''}`
          : '-',
    },
    {
      title: 'Investor ID',
      key: 'investor_id_str',
      render: (_: unknown, record: Contract) => record.investor?.investor_id || '-',
      responsive: ['md'] as any,
    },
    {
      title: 'Invested',
      dataIndex: 'total_invested',
      key: 'total_invested',
      render: (v: number) => formatCurrency(v),
    },
    {
      title: 'Rate',
      dataIndex: 'interest_rate',
      key: 'interest_rate',
      render: (v: number) => formatRate(v),
      responsive: ['lg'] as any,
    },
    {
      title: 'Monthly Payout',
      dataIndex: 'monthly_payout',
      key: 'monthly_payout',
      render: (v: number) => formatCurrency(v),
      responsive: ['md'] as any,
    },
    {
      title: 'Period',
      key: 'period',
      render: (_: unknown, record: Contract) => `${formatDate(record.start_date)} — ${formatDate(record.end_date)}`,
      responsive: ['lg'] as any,
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      render: (s: string) => <Tag color={statusColor[s] || 'default'}>{s.toUpperCase()}</Tag>,
    },
  ];

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, flexWrap: 'wrap', gap: 8 }}>
        <Title level={4} style={{ margin: 0 }}><FileProtectOutlined /> Contracts</Title>
      </div>

      <Space wrap style={{ marginBottom: 16 }}>
        <Input
          placeholder="Search contracts..."
          prefix={<SearchOutlined />}
          value={search}
          onChange={e => { setSearch(e.target.value); setPage(1); }}
          style={{ width: 250 }}
          allowClear
        />
        <Select
          placeholder="Filter by status"
          value={status || undefined}
          onChange={v => { setStatus(v || ''); setPage(1); }}
          allowClear
          style={{ width: 160 }}
          options={[
            { value: 'active', label: 'Active' },
            { value: 'completed', label: 'Completed' },
            { value: 'deactivated', label: 'Deactivated' },
            { value: 'closed', label: 'Closed' },
          ]}
        />
      </Space>

      <Table
        columns={columns}
        dataSource={data?.data || []}
        rowKey="id"
        loading={isLoading}
        pagination={{
          current: data?.current_page || 1,
          total: data?.total || 0,
          pageSize: data?.per_page || 15,
          onChange: setPage,
          showSizeChanger: false,
        }}
        scroll={{ x: 800 }}
        size="small"
      />

      <Modal
        title={`Edit Contract — ${editingContract?.contract_id || ''}`}
        open={editModal}
        onCancel={() => { setEditModal(false); setEditingContract(null); }}
        onOk={handleEdit}
        confirmLoading={editMutation.isPending}
        okText="Save"
      >
        <Form form={form} layout="vertical" style={{ marginTop: 16 }}>
          <Form.Item name="total_invested" label="Invested Amount" rules={[{ required: true, message: 'Required' }]}>
            <InputNumber style={{ width: '100%' }} min={50000} step={10000} formatter={v => `${v}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')} parser={v => v!.replace(/,/g, '') as any} />
          </Form.Item>
          <Form.Item name="interest_rate" label="Interest Rate (%)" rules={[{ required: true, message: 'Required' }]}>
            <InputNumber style={{ width: '100%' }} min={0} max={100} step={0.5} precision={2} />
          </Form.Item>
          <Form.Item name="start_date" label="Start Date" rules={[{ required: true, message: 'Required' }]}>
            <DatePicker style={{ width: '100%' }} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default ContractsPage;
