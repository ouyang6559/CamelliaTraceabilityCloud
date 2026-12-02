# 11 PC、移动端与消费者端

## 1. PC

推荐：

```text
React
TypeScript
Vite
Ant Design
TanStack Query
Zustand
ECharts
MapLibre GL JS
```

## 2. PC 菜单

```text
工作台

农业生产
  基地
  地块
  作物
  品种
  油茶档案
  农事计划
  农事任务
  投入品
  病虫害
  采收

智能设备
  设备总览
  无人机
  无人车
  农机
  割草机器人
  耕地机器人
  IoT
  设备地图
  任务
  日志

智能农业
  GIS
  遥感
  NDVI
  气象
  土壤
  AI

生产加工
  原料批次
  加工批次
  产品
  仓储
  物流
  质量检测

可信溯源
  批次
  TraceEvent
  一物一码
  区块链
  第三方平台
  同步任务

系统
  用户
  角色
  组织
  租户
  审计
```

## 3. Mobile

使用 H5/PWA。

重点：

- 今日任务
- 扫码
- GPS
- 拍照
- 巡田
- 病虫害上报
- 设备
- 采收
- 入库
- 异常

> **落地状态（2026-11-28）**：`/mobile/tasks` 今日任务执行页已落地——
> 今日任务列表（开始/完成）、GPS 采集（浏览器 geolocation，附带完成记录 →
> TraceEvent）；响应式窄屏优化。扫码（一物一码查询）复用 trace-web；
> 病虫害上报页 `/mobile/report`（相机拍照 + GPS + 字典）已落地；
> **PWA 离线采集闭环已落地**（sw.js app shell 缓存 + IndexedDB 队列 + online
> 自动重放，specs/11.4 Offline Capture -> Sync Queue -> Server）；病虫害上报
> 同样支持离线入队（2026-12-03 补接）。自动重放已接入应用启动（online + 60s
> 定时）并使用 axios 鉴权客户端（2026-12-03 修复：此前未启动且裸 fetch 无 JWT）。
>
> **路由修复（2026-12-03）**：上述两个移动端页面此前只创建了组件、未注册路由，
> 现已挂载到 `/mobile/tasks`、`/mobile/report` 并加入侧边栏「移动端」菜单。
>
> **采收登记（2026-12-03）**：`/mobile/harvest`——地块/种植批次选择、数量与单位、
> GPS 采集（写入 `harvests.location` 并传播到采收/入库 TraceEvent）、现场拍照；
> 提交后自动调用 `POST /harvests/{id}/accept` 生成原料批次，完成 trace chain 起点。
>
> **入库登记（2026-12-03）**：`/mobile/inbound`——仓库/对象（原料批次/产品批次/包装）
> 选择、数量与原因，提交 `POST /inventory/movements`（direction=in），并展示当前库存；
> operator 角色补充 `warehouse:read`、`inventory:create` 权限以支持田间入库。
>
> **设备与异常（2026-12-03）**：`/mobile/devices`——设备在线状态/电量/最后上线，
> 未处理告警列表与确认/解决操作（`POST /alerts/{id}/acknowledge|resolve`），
> 田间人员可即时响应设备异常；新增「上报异常」直接创建人工告警
> （`POST /alerts`，可关联设备，severity=info/warning/critical）。

## 4. 离线

使用 IndexedDB / 本地缓存。

支持：

```text
Offline Capture
 -> Sync Queue
 -> Server
```

## 5. 消费者端

无需登录。

扫码：

```text
QR
 -> Product
 -> Origin
 -> Harvest
 -> Processing
 -> Inspection
 -> Logistics
 -> Verification
```

不要展示内部管理字段。

## 6. 响应式

PC、平板、手机都必须可用。

## 7. 国际化

zh-CN / en-US。
