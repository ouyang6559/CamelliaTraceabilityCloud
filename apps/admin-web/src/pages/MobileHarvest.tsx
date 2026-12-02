import { useEffect, useState } from 'react'
import {
  Alert, Button, Card, Empty, Input, InputNumber, List, message, Modal, Select, Space, Tag, Typography,
} from 'antd'
import {
  CameraOutlined, EnvironmentOutlined, InboxOutlined, ReloadOutlined,
} from '@ant-design/icons'
import dayjs from 'dayjs'
import { useTranslation } from 'react-i18next'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { apiError, listPage, postJSON, uploadFile } from '../api/client'

interface PlotRow { id: string; name: string }
interface CropBatchRow { id: string; name: string; plot_id: string }
interface HarvestRow {
  id: string
  plot_id: string
  crop_batch_id?: string
  harvested_at: string
  quantity: number
  unit: string
  status: string
  note?: string
  media?: { file_id: string }[] | string
  location?: { coordinates?: number[] }
}

/**
 * 移动端采收登记（specs/11.3）：选择地块/种植批次、数量，附带 GPS 与照片；
 * 提交后自动调用 /harvests/{id}/accept 生成原料批次并写入采收/入库 TraceEvent。
 */
export default function MobileHarvest() {
  const { t } = useTranslation()
  const qc = useQueryClient()
  const [open, setOpen] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [photos, setPhotos] = useState<{ file_id: string; filename: string }[]>([])
  const [gps, setGps] = useState<{ lat: number; lng: number; accuracy?: number } | null>(null)
  const [gpsBusy, setGpsBusy] = useState(false)
  const [form, setForm] = useState({ plot_id: '', crop_batch_id: '', quantity: 0, unit: 'kg', note: '' })

  const plots = useQuery({
    queryKey: ['mobile-harvest-plots'],
    queryFn: () => listPage<PlotRow>('/plots', { page_size: 200 }),
  })
  const cropBatches = useQuery({
    queryKey: ['mobile-harvest-batches'],
    queryFn: () => listPage<CropBatchRow>('/crop-batches', { status: 'growing', page_size: 200 }),
  })
  const harvests = useQuery({
    queryKey: ['mobile-harvests'],
    queryFn: () => listPage<HarvestRow>('/harvests', { page_size: 50 }),
    refetchInterval: 30_000,
  })

  useEffect(() => {
    if ('geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(
        (pos) => setGps({ lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: pos.coords.accuracy }),
        () => undefined,
        { enableHighAccuracy: true, timeout: 8000 },
      )
    }
  }, [])

  function captureGPS() {
    if (!('geolocation' in navigator)) {
      message.error(t('mobile.gpsUnsupported'))
      return
    }
    setGpsBusy(true)
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGps({ lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: pos.coords.accuracy })
        setGpsBusy(false)
        message.success(t('mobile.gpsCaptured'))
      },
      (err) => {
        setGpsBusy(false)
        message.error(`${t('mobile.gpsFailed')}: ${err.message}`)
      },
      { enableHighAccuracy: true, timeout: 10000 },
    )
  }

  async function handlePhoto(file: File) {
    try {
      const res = await uploadFile(file)
      setPhotos((p) => [...p, { file_id: res.id, filename: file.name }])
      message.success(`${file.name} ✓`)
    } catch (err) {
      message.error(apiError(err))
    }
    return false
  }

  function resetForm() {
    setForm({ plot_id: '', crop_batch_id: '', quantity: 0, unit: 'kg', note: '' })
    setPhotos([])
  }

  async function submit() {
    if (!form.plot_id) {
      message.error(t('mobile.harvestNeedPlot'))
      return
    }
    if (!form.quantity || form.quantity <= 0) {
      message.error(t('mobile.harvestNeedQty'))
      return
    }
    setSubmitting(true)
    try {
      const body: Record<string, unknown> = {
        plot_id: form.plot_id,
        quantity: form.quantity,
        unit: form.unit,
        note: form.note,
        media: photos,
        status: 'completed',
        harvested_at: new Date().toISOString(),
      }
      if (form.crop_batch_id) body.crop_batch_id = form.crop_batch_id
      if (gps) body.location = { type: 'Point', coordinates: [gps.lng, gps.lat] }

      const created = await postJSON<{ id: string }>('/harvests', body)
      try {
        const rm = await postJSON<{ id: string; code: string }>(`/harvests/${created.id}/accept`, {})
        message.success(t('mobile.harvestDone', { code: rm.code }))
      } catch (err) {
        message.warning(t('mobile.harvestAcceptFailed', { msg: apiError(err) }))
      }
      setOpen(false)
      resetForm()
      void qc.invalidateQueries({ queryKey: ['mobile-harvests'] })
    } catch (err) {
      message.error(apiError(err))
    } finally {
      setSubmitting(false)
    }
  }

  const plotName = (id?: string) => (plots.data?.items ?? []).find((p) => p.id === id)?.name ?? id ?? '-'
  const batchName = (id?: string) => (cropBatches.data?.items ?? []).find((b) => b.id === id)?.name ?? id ?? '-'
  const batchOptions = (cropBatches.data?.items ?? [])
    .filter((b) => !form.plot_id || b.plot_id === form.plot_id)
    .map((b) => ({ value: b.id, label: b.name }))

  return (
    <div style={{ padding: 12, maxWidth: 640, margin: '0 auto' }}>
      <Space style={{ marginBottom: 12, width: '100%', justifyContent: 'space-between' }}>
        <Typography.Title level={4} style={{ margin: 0 }}>
          <InboxOutlined /> {t('mobile.harvestTitle')}
        </Typography.Title>
        <Button icon={<ReloadOutlined />} onClick={() => void harvests.refetch()}>{t('common.refresh')}</Button>
      </Space>

      <Button
        type="primary" block size="large" icon={<InboxOutlined />}
        style={{ marginBottom: 14 }}
        onClick={() => setOpen(true)}
      >
        {t('mobile.harvestNew')}
      </Button>

      <List
        dataSource={harvests.data?.items ?? []}
        locale={{ emptyText: <Empty description={t('common.empty')} /> }}
        renderItem={(row) => (
          <Card size="small" style={{ marginBottom: 10 }}>
            <Space wrap style={{ marginBottom: 4 }}>
              <Tag color={row.status === 'completed' ? 'green' : 'default'}>{row.status}</Tag>
              <b>{plotName(row.plot_id)}</b>
              {row.crop_batch_id && <Tag>{batchName(row.crop_batch_id)}</Tag>}
            </Space>
            <Typography.Text style={{ display: 'block', fontSize: 15 }}>
              {Number(row.quantity)} {row.unit}
            </Typography.Text>
            <Typography.Text type="secondary" style={{ fontSize: 12, display: 'block' }}>
              {dayjs(row.harvested_at).format('YYYY-MM-DD HH:mm')}
              {row.location?.coordinates?.length === 2 && (
                <> · 📍 {Number(row.location.coordinates[1]).toFixed(5)}, {Number(row.location.coordinates[0]).toFixed(5)}</>
              )}
              {Array.isArray(row.media) && row.media.length > 0 && <> · {row.media.length} {t('mobile.photos')}</>}
            </Typography.Text>
            {row.note && <Typography.Text type="secondary" style={{ fontSize: 12 }}>{row.note}</Typography.Text>}
          </Card>
        )}
      />

      <Modal
        open={open}
        title={t('mobile.harvestNew')}
        onCancel={() => setOpen(false)}
        onOk={submit}
        confirmLoading={submitting}
        okText={t('mobile.harvestSubmit')}
        width="94%"
        style={{ top: 24 }}
      >
        <Space direction="vertical" style={{ width: '100%' }} size={10}>
          <Alert
            type="info" showIcon
            message={gps
              ? `${t('mobile.gpsAttached')}: ${gps.lat.toFixed(5)}, ${gps.lng.toFixed(5)}`
              : t('mobile.gpsHint')}
            action={<Button size="small" icon={<EnvironmentOutlined />} loading={gpsBusy} onClick={captureGPS}>{t('mobile.captureGPS')}</Button>}
          />
          <Select
            style={{ width: '100%' }} size="large" showSearch optionFilterProp="label"
            value={form.plot_id || undefined}
            placeholder={t('mobile.harvestPlot')}
            onChange={(v) => setForm((f) => ({ ...f, plot_id: v, crop_batch_id: '' }))}
            options={(plots.data?.items ?? []).map((p) => ({ value: p.id, label: p.name }))}
          />
          <Select
            style={{ width: '100%' }} size="large" showSearch allowClear optionFilterProp="label"
            value={form.crop_batch_id || undefined}
            placeholder={t('mobile.harvestCropBatch')}
            onChange={(v) => setForm((f) => ({ ...f, crop_batch_id: v ?? '' }))}
            options={batchOptions}
            disabled={!form.plot_id}
          />
          <Space.Compact style={{ width: '100%' }}>
            <InputNumber
              style={{ width: '65%' }} size="large" min={0} step={0.5}
              value={form.quantity || undefined}
              placeholder={t('mobile.harvestQty')}
              onChange={(v) => setForm((f) => ({ ...f, quantity: Number(v ?? 0) }))}
            />
            <Select
              style={{ width: '35%' }} size="large"
              value={form.unit}
              onChange={(v) => setForm((f) => ({ ...f, unit: v }))}
              options={['kg', 'ton', '件'].map((v) => ({ value: v, label: v }))}
            />
          </Space.Compact>
          <label style={{ display: 'block' }}>
            <input
              type="file" accept="image/*" capture="environment" multiple
              style={{ display: 'none' }}
              onChange={(e) => {
                Array.from(e.target.files ?? []).forEach(handlePhoto)
              }}
            />
            <Button block size="large" icon={<CameraOutlined />}>
              {t('mobile.takePhoto')}
            </Button>
          </label>
          {photos.length > 0 && (
            <Space wrap>
              {photos.map((p) => (
                <Tag key={p.file_id} closable onClose={() => setPhotos((l) => l.filter((x) => x.file_id !== p.file_id))}>
                  {p.filename}
                </Tag>
              ))}
            </Space>
          )}
          <Input.TextArea
            rows={3} value={form.note}
            onChange={(e) => setForm((f) => ({ ...f, note: e.target.value }))}
            placeholder={t('mobile.notePh')}
          />
        </Space>
      </Modal>
    </div>
  )
}
