// 八期 8 款高频业务整页区块的注册表元数据。字段与 schemas/components-registry.v1.schema.json 一致，
// 另带 showpiece 供接入时核对；v1 schema 不接受额外字段，写入 components-registry.json 前需去掉它。
// snippet 引用的变量必须与 tokensUsed 完全一致，且不得使用 <main>（工作台页面已有唯一的 main 地标）。
export type Wave8BlockMetadata = {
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

const block = (item: Pick<Wave8BlockMetadata, 'id' | 'name' | 'a11y' | 'tokensUsed' | 'snippet'>): Wave8BlockMetadata => ({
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

export const wave8BlockMetadata: Wave8BlockMetadata[] = [
  block({
    id: 'block-observability-traces-panel',
    name: '链路追踪瀑布与节点详情',
    a11y: {
      keyboard: '耗时筛选为原生单选组；瀑布为单一 Tab 停靠点，方向键在节点间移动，Home 与 End 跳到首尾，Enter 打开详情抽屉并把焦点移到标题，Esc 关闭后焦点回到原节点。',
      reducedMotion: '时间条、筛选结果与详情抽屉直接切换，不使用过渡动画。'
    },
    tokensUsed: [
      'semantic.color.background',
      'semantic.color.foreground',
      'semantic.color.chart-3',
      'semantic.color.chart-5',
      'semantic.color.card',
      'semantic.color.card-foreground',
      'semantic.color.border',
      'semantic.color.destructive',
      'semantic.color.muted-foreground'
    ],
    snippet: '<section aria-label="链路追踪" style="background:var(--background);color:var(--foreground)"><h2>提交订单用了 1.84 s</h2><ol aria-label="节点瀑布"><li>锁定座位 1.16 s<i style="display:block;width:63%;height:14px;background:var(--chart-3)"></i></li><li>UPDATE seats 1.07 s<i style="display:block;width:58%;height:14px;background:var(--chart-5);border-bottom:2px solid var(--foreground)"></i></li></ol><div role="region" aria-label="UPDATE seats 详情" style="background:var(--card);color:var(--card-foreground);border-left:1px solid var(--border)"><p style="color:var(--destructive)">等待行锁 1,018 ms</p><p style="color:var(--muted-foreground)">占总耗时的 58%</p></div></section>'
  }),
  block({
    id: 'block-subscription-upgrade-flow',
    name: '订阅升级对比与费用预览',
    a11y: {
      keyboard: '付费周期与方案均为原生单选组，方向键即可对比；席位可直接输入或用加减按钮调整，超出范围时说明原因；进入下一步或返回后焦点落在该步标题。',
      reducedMotion: '步骤、金额与方案列直接切换，按钮颜色过渡在减少动态效果时关闭。'
    },
    tokensUsed: [
      'semantic.color.background',
      'semantic.color.foreground',
      'semantic.color.border',
      'semantic.color.secondary',
      'semantic.color.secondary-foreground',
      'semantic.color.primary',
      'semantic.color.input',
      'semantic.surface.radius',
      'semantic.color.card',
      'semantic.color.card-foreground',
      'semantic.color.muted-foreground',
      'semantic.color.primary-foreground'
    ],
    snippet: '<section aria-label="升级订阅" style="background:var(--background);color:var(--foreground)"><fieldset><legend>选择方案</legend><label style="border-top:4px solid var(--border)"><input type="radio" name="plan"> 基础版 ¥29</label><label style="background:var(--secondary);color:var(--secondary-foreground);border-top:4px solid var(--primary)"><input type="radio" name="plan" checked> 专业版 ¥59</label></fieldset><label>席位数 <input inputmode="numeric" value="8" style="background:var(--background);color:var(--foreground);border-width:1px;border-style:solid;border-color:var(--input);border-radius:var(--radius)"></label><dl style="background:var(--card);color:var(--card-foreground)"><dt>基础版抵扣<span style="color:var(--muted-foreground)">，本期还剩 12 天没用</span></dt><dd>-¥92.80</dd><dt>今天支付</dt><dd>¥379.20</dd></dl><button type="button" style="background:var(--primary);color:var(--primary-foreground)">核对费用</button></section>'
  }),
  block({
    id: 'block-release-notes-changelog',
    name: '版本发布日志与订阅',
    a11y: {
      keyboard: '变更类型为带 aria-pressed 的按钮，可多选；正在使用的版本为原生下拉框；迁移说明用原生 details 展开；订阅邮箱有误时焦点回到输入框，成功或取消后落在订阅标题。',
      reducedMotion: '筛选、展开与订阅结果直接切换，按钮颜色过渡在减少动态效果时关闭。'
    },
    tokensUsed: [
      'semantic.color.background',
      'semantic.color.foreground',
      'semantic.color.primary',
      'semantic.color.primary-foreground',
      'semantic.surface.radius',
      'semantic.color.muted-foreground',
      'semantic.color.destructive',
      'semantic.color.success',
      'semantic.color.card',
      'semantic.color.card-foreground',
      'semantic.color.border',
      'semantic.color.input'
    ],
    snippet: '<section aria-label="版本发布日志" style="background:var(--background);color:var(--foreground)"><button type="button" aria-pressed="true" style="background:var(--primary);color:var(--primary-foreground);border-radius:var(--radius)">不兼容 2</button><article><h3>3.0.0</h3><time datetime="2026-07-15" style="color:var(--muted-foreground)">2026年7月15日</time><p><strong style="color:var(--destructive)">不兼容</strong> 新建仓库默认加密</p><p><strong style="color:var(--success)">新功能</strong> 恢复时多线程读取</p></article><form style="background:var(--card);color:var(--card-foreground);border-width:1px;border-style:solid;border-color:var(--border)"><label>邮箱 <input type="email" style="border-width:1px;border-style:solid;border-color:var(--input)"></label><button type="submit">订阅</button></form></section>'
  }),
  block({
    id: 'block-help-center-ticket-form',
    name: '帮助中心自查与工单提交',
    a11y: {
      keyboard: '问题分类与紧急程度为原生单选组；自查步骤用原生 details 展开；提交有误时焦点定位到第一处错误，错误说明与控件关联；提交成功或标记已解决后焦点落在页面标题。',
      reducedMotion: '分类、步骤与回执直接切换，按钮颜色过渡在减少动态效果时关闭。'
    },
    tokensUsed: [
      'semantic.color.background',
      'semantic.color.foreground',
      'semantic.color.primary',
      'semantic.color.primary-foreground',
      'semantic.color.border',
      'semantic.color.muted-foreground',
      'semantic.color.card',
      'semantic.color.card-foreground',
      'semantic.color.input',
      'semantic.surface.radius',
      'semantic.color.destructive'
    ],
    snippet: '<section aria-label="帮助中心" style="background:var(--background);color:var(--foreground)"><fieldset><legend>问题分类</legend><label style="background:var(--primary);color:var(--primary-foreground)"><input type="radio" name="topic" checked> 门打不开或锁不上</label><label style="border-top:1px solid var(--border)"><input type="radio" name="topic"> 指纹或密码不灵</label></fieldset><details><summary>门锁没电时从外面开门 <span style="color:var(--muted-foreground)">约 2 分钟</span></summary><p>用充电宝接门锁底部的应急供电口。</p></details><form style="background:var(--card);color:var(--card-foreground)"><label>手机号 <input type="tel" aria-invalid="true" aria-describedby="ticket-phone" style="background:var(--background);color:var(--foreground);border-width:1px;border-style:solid;border-color:var(--input);border-radius:var(--radius)"></label><p id="ticket-phone" style="color:var(--destructive)">紧急工单会打电话给你，请留下手机号</p></form></section>'
  }),
  block({
    id: 'block-design-tokens-inspector',
    name: '设计令牌实时检视',
    a11y: {
      keyboard: '分组与令牌均为原生单选组，方向键即可逐个检视；每行有独立的复制按钮，复制结果通过状态区播报；清除条件后焦点回到搜索框。',
      reducedMotion: '切换令牌与主题时直接更新样例和数值，按钮颜色过渡在减少动态效果时关闭。'
    },
    tokensUsed: [
      'semantic.color.background',
      'semantic.color.foreground',
      'semantic.color.card',
      'semantic.color.card-foreground',
      'semantic.color.border',
      'semantic.color.primary',
      'semantic.color.primary-foreground',
      'semantic.color.muted-foreground',
      'semantic.color.input',
      'semantic.surface.radius',
      'semantic.color.secondary',
      'semantic.color.secondary-foreground'
    ],
    snippet: '<section aria-label="设计令牌检视" style="background:var(--background);color:var(--foreground)"><div style="background:var(--card);color:var(--card-foreground);border-width:1px;border-style:solid;border-color:var(--border)"><div style="background:var(--primary);color:var(--primary-foreground);height:96px">配套的文字颜色</div><h3>主色</h3><p style="color:var(--muted-foreground)">主要按钮与选中状态</p></div><input type="search" aria-label="搜索令牌" style="border-width:1px;border-style:solid;border-color:var(--input);border-radius:var(--radius)"><div style="background:var(--secondary);color:var(--secondary-foreground)">主色 <code>--primary</code> <button type="button">复制主色</button></div></section>'
  }),
  block({
    id: 'block-org-sso-security-settings',
    name: '企业单点登录与安全策略',
    a11y: {
      keyboard: '协议为原生单选组，安全策略为 role="switch" 按钮并关联说明；条件不足时开关仍可聚焦并读出缺少的条件；测试或保存有误时焦点定位到第一处错误，保存与放弃后落在标题。',
      reducedMotion: '开关位移与颜色过渡在减少动态效果时关闭，检查与测试中的图标不旋转。'
    },
    tokensUsed: [
      'semantic.color.background',
      'semantic.color.foreground',
      'semantic.color.success',
      'semantic.color.warning',
      'semantic.color.surface-sunken',
      'semantic.color.destructive',
      'semantic.color.input',
      'semantic.surface.radius',
      'semantic.color.muted-foreground',
      'semantic.color.border',
      'semantic.color.primary',
      'semantic.color.primary-foreground',
      'semantic.color.card',
      'semantic.color.card-foreground'
    ],
    snippet: '<section aria-label="单点登录与安全策略" style="background:var(--background);color:var(--foreground)"><h3>公司域名</h3><p>hengzhun.example <span style="color:var(--success)">已验证</span></p><p>hz-tax.example <span style="color:var(--warning)">等待验证</span> <code style="background:var(--surface-sunken)">hub-verify=c908d4</code></p><p>hengzhun-sh.example <span style="color:var(--destructive)">验证失败</span></p><label>登录地址 <input type="url" style="background:var(--background);color:var(--foreground);border-width:1px;border-style:solid;border-color:var(--input);border-radius:var(--radius)"></label><p style="color:var(--muted-foreground);border-top:1px solid var(--border)">46 人中有 37 人已经开启</p><button type="button" role="switch" aria-checked="true" style="background:var(--primary);color:var(--primary-foreground)">必须开启二次验证</button><div style="background:var(--card);color:var(--card-foreground)">9 人还没设置二次验证</div></section>'
  }),
  block({
    id: 'block-data-export-scheduler',
    name: '定时数据导出与脱敏',
    a11y: {
      keyboard: '频率与格式为原生单选组，字段与脱敏为原生复选框；文件预览可聚焦后用方向键左右滚动；试跑开始与完成通过状态区播报，按钮保持焦点。',
      reducedMotion: '试跑中的图标不旋转，记录直接插入表格，按钮颜色过渡在减少动态效果时关闭。'
    },
    tokensUsed: [
      'semantic.color.background',
      'semantic.color.foreground',
      'semantic.color.muted-foreground',
      'semantic.color.input',
      'semantic.surface.radius',
      'semantic.color.primary',
      'semantic.color.primary-foreground',
      'semantic.color.card',
      'semantic.color.card-foreground',
      'semantic.color.border',
      'semantic.color.success',
      'semantic.color.destructive'
    ],
    snippet: '<section aria-label="定时数据导出" style="background:var(--background);color:var(--foreground)"><h2>就诊记录定时导出</h2><p style="color:var(--muted-foreground)">下一次在 7月22日（周三） 06:30</p><label>时间 <input type="time" value="06:30" style="border-width:1px;border-style:solid;border-color:var(--input);border-radius:var(--radius)"></label><button type="button" style="background:var(--primary);color:var(--primary-foreground)">立即试跑</button><table style="background:var(--card);color:var(--card-foreground);border-width:1px;border-style:solid;border-color:var(--border)"><caption>导出记录</caption><tr><td>7月21日 06:30</td><td style="color:var(--success)">成功</td></tr><tr><td>7月20日 06:30</td><td style="color:var(--destructive)">失败</td></tr></table></section>'
  }),
  block({
    id: 'block-ai-agent-playground-split',
    name: 'AI Agent 双栏调试工作台',
    a11y: {
      keyboard: '工具为原生开关，温度与回放进度为原生滑块，方向键即可微调；回放可播放、暂停与逐步前后移动，当前步骤以 aria-current 标记并通过状态区播报。',
      reducedMotion: '回放逐条直接显示步骤，不使用位移或淡入；按钮颜色过渡在减少动态效果时关闭，也可以拖动进度自行控制节奏。'
    },
    tokensUsed: [
      'semantic.color.background',
      'semantic.color.foreground',
      'semantic.color.input',
      'semantic.surface.radius',
      'semantic.color.card',
      'semantic.color.card-foreground',
      'semantic.color.warning',
      'semantic.color.secondary',
      'semantic.color.secondary-foreground',
      'semantic.color.border',
      'semantic.color.muted-foreground',
      'semantic.color.primary',
      'semantic.color.primary-foreground'
    ],
    snippet: '<section aria-label="智能体调试工作台" style="background:var(--background);color:var(--foreground)"><label>系统提示 <textarea style="background:var(--background);color:var(--foreground);border-width:1px;border-style:solid;border-color:var(--input);border-radius:var(--radius)">你是拾页旧书店的客服。</textarea></label><label><input type="checkbox" role="switch" checked> 查库存</label><div style="background:var(--card);color:var(--card-foreground)"><p style="color:var(--warning)">配置已改动，下面仍是上一次运行的结果</p><p style="background:var(--secondary);color:var(--secondary-foreground)">有没有 1982 年版的《城南旧事》？</p><ol><li style="border-width:1px;border-style:solid;border-color:var(--border)">查库存 <span style="color:var(--muted-foreground)">0.45 秒</span></li><li aria-current="step" style="border-width:1px;border-style:solid;border-color:var(--primary)">回答顾客</li></ol><button type="button" style="background:var(--primary);color:var(--primary-foreground)">运行</button></div></section>'
  })
]
