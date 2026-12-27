// 四期 8 款现代 SaaS / AI / 协作整页业务区块的注册表元数据。字段与 schemas/components-registry.v1.schema.json 一致，
// 另带 showpiece 供接入时核对；v1 schema 不接受额外字段，写入 components-registry.json 前需去掉它。
// snippet 引用的变量必须与 tokensUsed 完全一致，且不得使用 <main>（工作台页面已有唯一的 main 地标）。
export type Wave4BlockMetadata = {
  id: string
  name: string
  kind: 'block'
  category: 'page-block'
  tier: 'standard'
  showpiece: false
  a11y: { keyboard: string; reducedMotion: string }
  tokensUsed: string[]
  compatiblePresets: string[]
  snippet: string
}

const ALL_PRESETS = [
  'GOV-01', 'PRO-02', 'PRO-03', 'READ-04', 'READ-05', 'READ-06', 'DESK-07', 'DESK-08', 'CRE-09', 'CRE-10',
  'DATA-11', 'DATA-12', 'A11Y-13', 'MOB-14', 'PRO-15', 'EDIT-16', 'FIN-17', 'SHOP-18', 'EDU-19', 'MED-20'
]

const block = (item: Pick<Wave4BlockMetadata, 'id' | 'name' | 'a11y' | 'tokensUsed' | 'snippet'>): Wave4BlockMetadata => ({
  id: item.id,
  name: item.name,
  kind: 'block',
  category: 'page-block',
  tier: 'standard',
  showpiece: false,
  a11y: item.a11y,
  tokensUsed: item.tokensUsed,
  compatiblePresets: [...ALL_PRESETS],
  snippet: item.snippet
})

export const wave4BlockMetadata: Wave4BlockMetadata[] = [
  block({
    id: 'block-saas-integrations-hub',
    name: 'SaaS 集成应用市场',
    a11y: {
      keyboard: '分类筛选使用原生单选组支持方向键切换，应用连接开关带 switch 语义，配置面板内回调校验错误以 alert 播报。',
      reducedMotion: '连接状态切换、筛选结果与右侧配置面板均直接更新，关闭过渡动画。'
    },
    tokensUsed: [
      'semantic.color.background',
      'semantic.color.foreground',
      'semantic.color.card',
      'semantic.color.card-foreground',
      'semantic.color.surface-sunken',
      'semantic.color.primary',
      'semantic.color.primary-foreground',
      'semantic.color.success',
      'semantic.color.success-foreground'
    ],
    snippet: '<section aria-label="SaaS 集成应用市场" style="background:var(--background);color:var(--foreground)"><article style="background:var(--card);color:var(--card-foreground)"><h3>飞书协作机器人 <span style="background:var(--success);color:var(--success-foreground)">已连接</span></h3><label><input type="checkbox" role="switch" checked> 同步开启</label></article><aside style="background:var(--surface-sunken)"><button type="button" style="background:var(--primary);color:var(--primary-foreground)">保存连接配置</button></aside></section>'
  }),
  block({
    id: 'block-analytics-funnel-report',
    name: '转化漏斗与留存分析',
    a11y: {
      keyboard: '统计周期为原生单选组，五步漏斗支持按键下钻查看洞察，进度条带 progressbar 数值语义，渠道表含表头作用域。',
      reducedMotion: '周期切换与漏斗宽度立即重绘，不播放进度条递增或表格排序动画。'
    },
    tokensUsed: [
      'semantic.color.background',
      'semantic.color.foreground',
      'semantic.color.card',
      'semantic.color.card-foreground',
      'semantic.color.surface-sunken',
      'semantic.color.chart-1',
      'semantic.color.success',
      'semantic.color.success-foreground',
      'semantic.typo.family.numeric'
    ],
    snippet: '<section aria-label="转化漏斗与留存分析" style="background:var(--background);color:var(--foreground)"><div style="background:var(--card);color:var(--card-foreground)"><p style="font-family:var(--typo-numeric)">74,200 访客</p><div role="progressbar" aria-label="导入首个设计预设" aria-valuenow="64" aria-valuemin="0" aria-valuemax="100" style="background:var(--chart-1)">64%</div></div><div style="background:var(--surface-sunken)"><span style="background:var(--success);color:var(--success-foreground)">3.0% 转化率</span></div></section>'
  }),
  block({
    id: 'block-project-roadmap-board',
    name: '产品路线图规划看板',
    a11y: {
      keyboard: '季度/状态视图切换采用单选组，每张路线图卡片的投票按钮以 aria-pressed 反馈已投状态，新提案校验失败自动聚焦标题输入。',
      reducedMotion: '分组重排、点赞计数与提案展开即时生效，取消颜色与位移过渡。'
    },
    tokensUsed: [
      'semantic.color.background',
      'semantic.color.foreground',
      'semantic.color.card',
      'semantic.color.card-foreground',
      'semantic.color.surface-sunken',
      'semantic.color.primary',
      'semantic.color.primary-foreground',
      'semantic.color.info',
      'semantic.color.info-foreground',
      'semantic.typo.family.numeric'
    ],
    snippet: '<section aria-label="产品路线图规划看板" style="background:var(--background);color:var(--foreground)"><div style="background:var(--surface-sunken)"><article style="background:var(--card);color:var(--card-foreground)"><button type="button" aria-pressed="true" style="background:var(--primary);color:var(--primary-foreground);font-family:var(--typo-numeric)">192</button><h3>可视化 AI 节点编排 <span style="background:var(--info);color:var(--info-foreground)">进行中</span></h3></article></div></section>'
  }),
  block({
    id: 'block-customer-support-inbox',
    name: '客服工单收件箱',
    a11y: {
      keyboard: '工单队列筛选使用原生单选组，当前选中工单以 aria-current 标注，快捷回复与工单状态流转按钮均支持键盘直达。',
      reducedMotion: '工单切换、快捷模板填充与消息发送即时渲染，无滑动过渡。'
    },
    tokensUsed: [
      'semantic.color.background',
      'semantic.color.foreground',
      'semantic.color.card',
      'semantic.color.card-foreground',
      'semantic.color.surface-sunken',
      'semantic.color.primary',
      'semantic.color.primary-foreground',
      'semantic.color.warning',
      'semantic.color.warning-foreground'
    ],
    snippet: '<section aria-label="客服工单收件箱" style="background:var(--background);color:var(--foreground)"><div style="background:var(--surface-sunken)"><button type="button" aria-current="true">TK-4092 <span style="background:var(--warning);color:var(--warning-foreground)">待处理</span></button></div><div style="background:var(--card);color:var(--card-foreground)"><button type="button" style="background:var(--primary);color:var(--primary-foreground)">发送回复</button></div></section>'
  }),
  block({
    id: 'block-file-manager-browser',
    name: '云盘文件管理浏览器',
    a11y: {
      keyboard: '面包屑路径以 nav 地标与 aria-current 标示当前层级，网格/列表视图采用单选组，文件多选框与批量操作栏全程键盘可达。',
      reducedMotion: '视图切换、目录钻取与批量操作条显隐即时完成，关闭过渡效果。'
    },
    tokensUsed: [
      'semantic.color.background',
      'semantic.color.foreground',
      'semantic.color.card',
      'semantic.color.card-foreground',
      'semantic.color.surface-sunken',
      'semantic.color.primary',
      'semantic.color.primary-foreground',
      'semantic.color.destructive',
      'semantic.color.destructive-foreground'
    ],
    snippet: '<section aria-label="云盘文件管理浏览器" style="background:var(--background);color:var(--foreground)"><nav aria-label="文件路径面包屑"><button type="button" aria-current="page" style="background:var(--primary);color:var(--primary-foreground)">团队云盘</button></nav><div style="background:var(--surface-sunken)"><button type="button" style="background:var(--destructive);color:var(--destructive-foreground)">批量删除</button></div><div style="background:var(--card);color:var(--card-foreground)">tokens-v4-release.json</div></section>'
  }),
  block({
    id: 'block-calendar-schedule-week',
    name: '周日程安排与冲突检视',
    a11y: {
      keyboard: '分类筛选为单选组，新建日程表单所有时间下拉与主题输入均带显式标签，检测到时段冲突时立即以 alert 区域提示。',
      reducedMotion: '周视图筛选、新建表单展开与日程移除立即生效，取消过渡动画。'
    },
    tokensUsed: [
      'semantic.color.background',
      'semantic.color.foreground',
      'semantic.color.card',
      'semantic.color.card-foreground',
      'semantic.color.surface-sunken',
      'semantic.color.primary',
      'semantic.color.primary-foreground',
      'semantic.color.warning',
      'semantic.color.warning-foreground',
      'semantic.typo.family.numeric'
    ],
    snippet: '<section aria-label="周日程安排与冲突检视" style="background:var(--background);color:var(--foreground)"><button type="button" style="background:var(--primary);color:var(--primary-foreground)">新建日程</button><p role="alert" style="background:var(--warning);color:var(--warning-foreground)">时段冲突提醒</p><div style="background:var(--surface-sunken)"><article style="background:var(--card);color:var(--card-foreground)"><time style="font-family:var(--typo-numeric)">10:00–11:00</time> Wave 4 区块视觉评审</article></div></section>'
  }),
  block({
    id: 'block-profile-account-security',
    name: '账号安全与登录设备',
    a11y: {
      keyboard: '2FA 开关具备 switch 语义，密码强度以 progressbar 实时播报分值，下线单台或其余全部设备均为独立按钮。',
      reducedMotion: '密码强度条、备用恢复码展开与设备下线即时更新，关闭动画过渡。'
    },
    tokensUsed: [
      'semantic.color.background',
      'semantic.color.foreground',
      'semantic.color.card',
      'semantic.color.card-foreground',
      'semantic.color.surface-sunken',
      'semantic.color.primary',
      'semantic.color.primary-foreground',
      'semantic.color.success',
      'semantic.color.success-foreground',
      'semantic.typo.family.mono'
    ],
    snippet: '<section aria-label="账号安全与登录设备" style="background:var(--background);color:var(--foreground)"><div style="background:var(--card);color:var(--card-foreground)"><label><input type="checkbox" role="switch" checked> 双重身份验证</label><div role="progressbar" aria-label="密码强度评估" aria-valuenow="75" aria-valuemin="0" aria-valuemax="100" style="background:var(--success);color:var(--success-foreground)">强</div><button type="button" style="background:var(--primary);color:var(--primary-foreground)">更新登录密码</button></div><div style="background:var(--surface-sunken)"><code style="font-family:var(--typo-mono)">122.224.81.19</code></div></section>'
  }),
  block({
    id: 'block-ai-workflow-builder',
    name: 'AI 工作流节点编排台',
    a11y: {
      keyboard: '节点选择、启用开关、上下排序按钮与右侧参数控件全程支持键盘操作，运行结果与日志筛选通过 status 区域同步播报。',
      reducedMotion: '节点排序、参数调整与模拟运行日志即时刷新，取消过渡与循环动画。'
    },
    tokensUsed: [
      'semantic.color.background',
      'semantic.color.foreground',
      'semantic.color.card',
      'semantic.color.card-foreground',
      'semantic.color.surface-sunken',
      'semantic.color.primary',
      'semantic.color.primary-foreground',
      'semantic.color.brand',
      'semantic.color.brand-foreground',
      'semantic.typo.family.mono'
    ],
    snippet: '<section aria-label="AI 工作流节点编排台" style="background:var(--background);color:var(--foreground)"><button type="button" style="background:var(--primary);color:var(--primary-foreground)">模拟运行</button><div style="background:var(--card);color:var(--card-foreground)"><span style="background:var(--brand);color:var(--brand-foreground)">触发器</span> 工单事件触发器</div><div style="background:var(--surface-sunken)"><code style="font-family:var(--typo-mono)">gemini-2.5-pro · T=0.2</code></div></section>'
  })
]
