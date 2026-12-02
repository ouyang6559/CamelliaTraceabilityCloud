import { useState } from 'react'
import {
  Button, Card, Empty, Input, InputNumber, List, message, Modal, Select, Space, Tag, Typography,
} from 'antd'
import { DropboxOutlined, ReloadOutlined } from '@ant-design/icons'
import dayjs from 'dayjs'
import { useTranslation } from 'react-i18next'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { apiError, listPage, postJSON } from '../api/client'

interface WarehouseRow { id: string; name: string; code?: string }
interface BatchRow { id: string; code: string }
interface InventoryRow {
  id: string
  warehouse_id: string
  warehouse_name?: string
  ref_type: string
  ref_id: string
  quantity: number
  unit: string
  updated_at: string
}

/**
 * 移动端入库（specs/11.3）：选择仓库与对象（原料批次/产品批次/包装），
 * 提交 inventory movement（direction=in），实时查看当前库存。
 */
export default function MobileInbound() {
  const { t } = useTranslation()
  const qc = useQueryClient()
  const [open, setOpen] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [form, setForm] = useState({
    warehouse_id: '', ref_type: 'raw_material_batch', ref_id: '', quantity: 0, unit: 'kg', reason: '',
  })

  const warehouses = useQuery({
    queryKey: ['mobile-inbound-warehouses'],
    queryFn: () => listPage<WarehouseRow>('/warehouses', { page_size: 100 }),
  })
  const rawBatches = useQuery({
    queryKey: ['mobile-inbound-raw'],
    queryFn: () => listPage<BatchRow>('/raw-material-batches', { page_size: 100 }),
  })
  const productBatches = useQuery({
    queryKey: ['mobile-inbound-products'],
    queryFn: () => listPage<BatchRow>('/product-batches', { page_size: 100 }),
  })
  const packages = useQuery({
    queryKey: ['mobile-inbound-packages'],
    queryFn: () => listPage<BatchRow>('/packages', { page_size: 100 }),
  })
  const inventory = useQuery({
    queryKey: ['mobile-inventory'],
    queryFn: () => listPage<InventoryRow>('/inventory', { page_size: 50 }),
    refetchInterval: 30_000,
  })

  const refOptions = (() => {
    switch (form.ref_type) {
      case 'product_batch':
        return (productBatches.data?.items ?? []).map((b) => ({ value: b.id, label: b.code }))
      case 'package':
        return (packages.data?.items ?? []).map((b) => ({ value: b.id, label: b.code }))
      default:
        return (rawBatches.data?.items ?? []).map((b) => ({ value: b.id, label: b.code }))
    }
  })()

  function resetForm() {
    setForm({ warehouse_id: '', ref_type: 'raw_material_batch', ref_id: '', quantity: 0, unit: 'kg', reason: '' })
  }

  async function submit() {
    if (!form.warehouse_id || !form.ref_id) {
      message.error(t('mobile.inboundNeedTarget'))
      return
    }
    if (!form.quantity || form.quantity <= 0) {
      message.error(t('mobile.inboundNeedQty'))
      return
    }
    setSubmitting(true)
    try {
      await postJSON('/inventory/movements', {
        warehouse_id: form.warehouse_id,
        ref_type: form.ref_type,
        ref_id: form.ref_id,
        direction: 'in',
        quantity: form.quantity,
        unit: form.unit,
        reason: form.reason,
      })
      message.success(t('mobile.inboundDone'))
      setOpen(false)
      resetForm()
      void qc.invalidateQueries({ queryKey: ['mobile-inventory'] })
    } catch (err) {
      message.error(apiError(err))
    } finally {
      setSubmitting(false)
    }
  }

  const refLabel = (row: InventoryRow) => {
    const pool = row.ref_type === 'product_batch'
      ? productBatches.data?.items
      : row.ref_type === 'package'
        ? packages.data?.items
        : rawBatches.data?.items
    return (pool ?? []).find((b) => b.id === row.ref_id)?.code ?? row.ref_id
  }

  return (
    <div style={{ padding: 12, maxWidth: 640, margin: '0 auto' }}>
      <Space style={{ marginBottom: 12, width: '100%', justifyContent: 'space-between' }}>
        <Typography.Title level={4} style={{ margin: 0 }}>
          <DropboxOutlined /> {t('mobile.inboundTitle')}
        </Typography.Title>
        <Button icon={<ReloadOutlined />} onClick={() => void inventory.refetch()}>{t('common.refresh')}</Button>
      </Space>

      <Button
        type="primary" block size="large" icon={<DropboxOutlined />}
        style={{ marginBottom: 14 }}
        onClick={() => setOpen(true)}
      >
        {t('mobile.inboundNew')}
      </Button>

      <List
        dataSource={inventory.data?.items ?? []}
        locale={{ emptyText: <Empty description={t('common.empty')} /> }}
        renderItem={(row) => (
          <Card size="small" style={{ marginBottom: 10 }}>
            <Space wrap style={{ marginBottom: 4 }}>
              <Tag color="blue">{row.warehouse_name ?? row.warehouse_id}</Tag>
              <Tag>{row.ref_type}</Tag>
              <b className="mono">{refLabel(row)}</b>
            </Space>
            <Typography.Text style={{ display: 'block', fontSize: 15 }}>
              {Number(row.quantity)} {row.unit}
            </Typography.Text>
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>
              {dayjs(row.updated_at).format('YYYY-MM-DD HH:mm')}
            </Typography.Text>
          </Card>
        )}
      />

      <Modal
        open={open}
        title={t('mobile.inboundNew')}
        onCancel={() => setOpen(false)}
        onOk={submit}
        confirmLoading={submitting}
        okText={t('mobile.inboundSubmit')}
        width="94%"
        style={{ top: 24 }}
      >
        <Space direction="vertical" style={{ width: '100%' }} size={10}>
          <Select
            style={{ width: '100%' }} size="large" showSearch optionFilterProp="label"
            value={form.warehouse_id || undefined}
            placeholder={t('mobile.inboundWarehouse')}
            onChange={(v) => setForm((f) => ({ ...f, warehouse_id: v }))}
            options={(warehouses.data?.items ?? []).map((w) => ({ value: w.id, label: w.name }))}
          />
          <Select
            style={{ width: '100%' }} size="large"
            value={form.ref_type}
            onChange={(v) => setForm((f) => ({ ...f, ref_type: v, ref_id: '' }))}
            options={[
              { value: 'raw_material_batch', label: t('mobile.inboundRawBatch') },
              { value: 'product_batch', label: t('mobile.inboundProductBatch') },
              { value: 'package', label: t('mobile.inboundPackage') },
            ]}
          />
          <Select
            style={{ width: '100%' }} size="large" showSearch optionFilterProp="label"
            value={form.ref_id || undefined}
            placeholder={t('mobile.inboundTarget')}
            onChange={(v) => setForm((f) => ({ ...f, ref_id: v }))}
            options={refOptions}
          />
          <Space.Compact style={{ width: '100%' }}>
            <InputNumber
              style={{ width: '65%' }} size="large" min={0} step={1}
              value={form.quantity || undefined}
              placeholder={t('mobile.inboundQty')}
              onChange={(v) => setForm((f) => ({ ...f, quantity: Number(v ?? 0) }))}
            />
            <Select
              style={{ width: '35%' }} size="large"
              value={form.unit}
              onChange={(v) => setForm((f) => ({ ...f, unit: v }))}
              options={['kg', 'ton', '件'].map((v) => ({ value: v, label: v }))}
            />
          </Space.Compact>
          <Input
            size="large" value={form.reason}
            onChange={(e) => setForm((f) => ({ ...f, reason: e.target.value }))}
            placeholder={t('mobile.inboundReason')}
          />
        </Space>
      </Modal>
    </div>
  )
}
