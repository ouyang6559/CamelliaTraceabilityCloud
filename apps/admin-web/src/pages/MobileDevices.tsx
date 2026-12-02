import { useState } from 'react'
import {
  Button, Card, Empty, List, message, Segmented, Space, Tag, Typography,
} from 'antd'
import { AlertOutlined, ApiOutlined, ReloadOutlined } from '@ant-design/icons'
import dayjs from 'dayjs'
import { useTranslation } from 'react-i18next'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { apiError, listPage, postJSON } from '../api/client'

interface DeviceRow {
  id: string
  name: string
  code: string
  device_type: string
  status: string
  battery_level?: number | null
  last_seen_at?: string | null
}
interface AlertRow {
  id: string
  title: string
  message?: string
  severity: string
  status: string
  device_name?: string
  triggered_at: string
}

const statusColor: Record<string, string> = {
  online: 'green', offline: 'default', error: 'red', maintenance: 'orange',
}
const severityColor: Record<string, string> = {
  critical: 'red', high: 'volcano', medium: 'orange', low: 'blue',
}

/**
 * 移动端设备与异常处置（specs/11.3）：设备状态/电量/最后上线 + 未处理告警
 * 的确认与解决，供田间人员快速响应设备异常。
 */
export default function MobileDevices() {
  const { t } = useTranslation()
  const qc = useQueryClient()
  const [alertFilter, setAlertFilter] = useState<'open' | 'all'>('open')

  const devices = useQuery({
    queryKey: ['mobile-devices'],
    queryFn: () => listPage<DeviceRow>('/devices', { page_size: 100 }),
    refetchInterval: 30_000,
  })
  const alerts = useQuery({
    queryKey: ['mobile-alerts', alertFilter],
    queryFn: () => listPage<AlertRow>('/alerts', alertFilter === 'open'
      ? { status: 'open', page_size: 50 }
      : { page_size: 50 }),
    refetchInterval: 30_000,
  })

  async function act(id: string, action: 'acknowledge' | 'resolve') {
    try {
      await postJSON(`/alerts/${id}/${action}`)
      message.success(t(action === 'acknowledge' ? 'mobile.alertAcknowledged' : 'mobile.alertResolved'))
      void qc.invalidateQueries({ queryKey: ['mobile-alerts'] })
    } catch (err) {
      message.error(apiError(err))
    }
  }

  return (
    <div style={{ padding: 12, maxWidth: 640, margin: '0 auto' }}>
      <Space style={{ marginBottom: 12, width: '100%', justifyContent: 'space-between' }}>
        <Typography.Title level={4} style={{ margin: 0 }}>
          <ApiOutlined /> {t('mobile.devicesTitle')}
        </Typography.Title>
        <Button
          icon={<ReloadOutlined />}
          onClick={() => { void devices.refetch(); void alerts.refetch() }}
        >
          {t('common.refresh')}
        </Button>
      </Space>

      <Typography.Text strong>{t('mobile.deviceList')} ({devices.data?.items.length ?? 0})</Typography.Text>
      <List
        dataSource={devices.data?.items ?? []}
        locale={{ emptyText: <Empty description={t('common.empty')} /> }}
        renderItem={(d) => (
          <Card size="small" style={{ marginBottom: 8 }}>
            <Space wrap style={{ marginBottom: 4 }}>
              <Tag color={statusColor[d.status] ?? 'default'}>{t(`status.${d.status}`)}</Tag>
              <b>{d.name}</b>
              <Tag>{d.device_type}</Tag>
            </Space>
            <Typography.Text type="secondary" style={{ fontSize: 12, display: 'block' }}>
              {d.code}
              {d.battery_level != null && <> · {t('mobile.battery')} {d.battery_level}%</>}
              {d.last_seen_at && <> · {t('mobile.lastSeen')} {dayjs(d.last_seen_at).format('MM-DD HH:mm')}</>}
            </Typography.Text>
          </Card>
        )}
      />

      <Space style={{ margin: '16px 0 8px', width: '100%', justifyContent: 'space-between' }}>
        <Typography.Text strong>
          <AlertOutlined /> {t('mobile.alertsTitle')} ({alerts.data?.items.length ?? 0})
        </Typography.Text>
        <Segmented
          size="small"
          value={alertFilter}
          onChange={(v) => setAlertFilter(v as 'open' | 'all')}
          options={[
            { value: 'open', label: t('mobile.alertsOpen') },
            { value: 'all', label: t('mobile.alertsAll') },
          ]}
        />
      </Space>
      <List
        dataSource={alerts.data?.items ?? []}
        locale={{ emptyText: <Empty description={t('mobile.noAlerts')} /> }}
        renderItem={(a) => (
          <Card size="small" style={{ marginBottom: 8 }}>
            <Space wrap style={{ marginBottom: 4 }}>
              <Tag color={severityColor[a.severity] ?? 'default'}>{a.severity}</Tag>
              <b>{a.title}</b>
              <Tag>{a.status}</Tag>
            </Space>
            {a.message && (
              <Typography.Text type="secondary" style={{ fontSize: 12, display: 'block' }}>{a.message}</Typography.Text>
            )}
            <Typography.Text type="secondary" style={{ fontSize: 12, display: 'block' }}>
              {a.device_name ?? '-'} · {dayjs(a.triggered_at).format('YYYY-MM-DD HH:mm')}
            </Typography.Text>
            {a.status === 'open' && (
              <Space style={{ marginTop: 8 }}>
                <Button size="middle" onClick={() => act(a.id, 'acknowledge')}>{t('mobile.acknowledge')}</Button>
                <Button size="middle" type="primary" onClick={() => act(a.id, 'resolve')}>{t('mobile.resolve')}</Button>
              </Space>
            )}
            {a.status === 'acknowledged' && (
              <Button size="middle" type="primary" style={{ marginTop: 8 }} onClick={() => act(a.id, 'resolve')}>
                {t('mobile.resolve')}
              </Button>
            )}
          </Card>
        )}
      />
    </div>
  )
}
