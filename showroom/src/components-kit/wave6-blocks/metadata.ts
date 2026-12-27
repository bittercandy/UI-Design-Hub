// 六期 8 款高频业务整页区块的注册表元数据。字段与 schemas/components-registry.v1.schema.json 一致，
// 另带 showpiece 供接入时核对；v1 schema 不接受额外字段，写入 components-registry.json 前需去掉它。
// snippet 引用的变量必须与 tokensUsed 完全一致，且不得使用 <main>（工作台页面已有唯一的 main 地标）。
export type Wave6BlockMetadata = {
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

const block = (item: Pick<Wave6BlockMetadata, 'id' | 'name' | 'a11y' | 'tokensUsed' | 'snippet'>): Wave6BlockMetadata => ({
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

export const wave6BlockMetadata: Wave6BlockMetadata[] = [
  block({
    id: 'block-incident-status-page',
    name: '公开服务状态页',
    a11y: {
      keyboard: '90 天日期由一个原生滑块选择，方向键逐日移动并同步标出所有服务的同一天；故障记录为带 aria-expanded 的按钮，“查看经过”会把焦点带到对应记录。',
      reducedMotion: '可用率条与当日详情直接更新，展开箭头的旋转过渡在减少动态效果时关闭。'
    },
    tokensUsed: [
      'semantic.color.background',
      'semantic.color.foreground',
      'semantic.color.warning',
      'semantic.color.warning-foreground',
      'semantic.color.success',
      'semantic.color.destructive',
      'semantic.color.card',
      'semantic.color.card-foreground',
      'semantic.color.border'
    ],
    snippet: '<section aria-label="服务状态" style="background:var(--background);color:var(--foreground)"><h2 style="background:var(--warning);color:var(--warning-foreground)">部分服务性能下降</h2><ul aria-label="服务状态"><li>支付与退款 <span role="img" aria-label="过去 90 天可用率 99.96%"><i style="display:inline-block;width:4px;height:16px;background:var(--success)"></i><i style="display:inline-block;width:4px;height:32px;background:var(--destructive)"></i></span></li></ul><article style="background:var(--card);color:var(--card-foreground);border-top:1px solid var(--border)"><h3>故障记录</h3><p>7月12日，支付接口无法创建新订单，已恢复</p></article></section>'
  }),
  block({
    id: 'block-marketplace-plugin-grid',
    name: '插件与模板市场',
    a11y: {
      keyboard: '分类与类型为原生单选组支持方向键切换，星标与安装为带 aria-pressed 的按钮；只看已安装时卸载，焦点会移到结果标题，不会丢失位置。',
      reducedMotion: '筛选与排序结果直接替换，按钮颜色过渡在减少动态效果时关闭。'
    },
    tokensUsed: [
      'semantic.color.background',
      'semantic.color.foreground',
      'semantic.color.input',
      'semantic.color.secondary',
      'semantic.color.secondary-foreground',
      'semantic.color.card',
      'semantic.color.card-foreground',
      'semantic.color.border',
      'semantic.color.primary',
      'semantic.color.primary-foreground',
      'semantic.surface.radius'
    ],
    snippet: '<section aria-label="插件与模板市场" style="background:var(--background);color:var(--foreground)"><label>搜索 <input type="search" style="border-style:solid;border-width:1px;border-color:var(--input)" /></label><fieldset><legend>分类</legend><label style="background:var(--secondary);color:var(--secondary-foreground)"><input type="radio" name="category" checked /> 协作与通知 2</label></fieldset><article style="background:var(--card);color:var(--card-foreground);border-style:solid;border-width:1px;border-color:var(--border);border-radius:var(--radius)"><h3>值班提醒</h3><p>3.9 万次安装</p><button type="button" aria-pressed="false" style="background:var(--primary);color:var(--primary-foreground)">安装</button></article></section>'
  }),
  block({
    id: 'block-feature-flags-console',
    name: '功能开关与灰度控制台',
    a11y: {
      keyboard: '环境为原生单选组，开关使用 role=switch，灰度比例为原生滑块；生产环境改动会打开确认区并移入焦点，Escape 取消后焦点回到开关。',
      reducedMotion: '开关与比例立即更新，颜色过渡在减少动态效果时关闭。'
    },
    tokensUsed: [
      'semantic.color.background',
      'semantic.color.foreground',
      'semantic.color.destructive',
      'semantic.color.destructive-foreground',
      'semantic.color.primary',
      'semantic.color.primary-foreground',
      'semantic.color.card',
      'semantic.color.card-foreground',
      'semantic.typo.family.mono'
    ],
    snippet: '<section aria-label="功能开关" style="background:var(--background);color:var(--foreground)"><p style="color:var(--destructive)">生产环境的改动需要确认后才会生效</p><button type="button" role="switch" aria-checked="true" style="background:var(--primary);color:var(--primary-foreground)">新版结算页</button> <code style="font-family:var(--typo-mono)">checkout-v2</code><label>灰度比例 <input type="range" min="0" max="100" step="5" value="25" /></label><form aria-label="确认改动" style="background:var(--card);color:var(--card-foreground);border-style:solid;border-width:2px;border-color:var(--destructive)"><label><input type="checkbox" /> 我已通知值班负责人</label><button type="submit" style="background:var(--destructive);color:var(--destructive-foreground)">确认改动</button></form></section>'
  }),
  block({
    id: 'block-webhook-events-debugger',
    name: 'Webhook 事件调试器',
    a11y: {
      keyboard: '事件列表为原生按钮并以 aria-current 标记当前项，内容视图为原生单选组，代码区可聚焦滚动；重放结果通过 status 播报，进行中以 aria-disabled 防止重复发送。',
      reducedMotion: '重放期间只替换图标与文字，不使用旋转动画，颜色过渡在减少动态效果时关闭。'
    },
    tokensUsed: [
      'semantic.color.background',
      'semantic.color.foreground',
      'semantic.color.secondary',
      'semantic.color.secondary-foreground',
      'semantic.color.destructive',
      'semantic.color.destructive-foreground',
      'semantic.color.primary',
      'semantic.color.primary-foreground',
      'semantic.color.surface-sunken',
      'semantic.color.success',
      'semantic.typo.family.mono'
    ],
    snippet: '<section aria-label="Webhook 事件" style="background:var(--background);color:var(--foreground)"><button type="button" aria-current="true" style="background:var(--secondary);color:var(--secondary-foreground)"><span style="background:var(--destructive);color:var(--destructive-foreground)">500</span> 订单已支付</button><article><h3>订单已支付</h3><button type="button" style="background:var(--primary);color:var(--primary-foreground)">重放事件</button><pre tabindex="0" style="background:var(--surface-sunken);font-family:var(--typo-mono)">{ "order_id": <span style="color:var(--success)">"SO-20931"</span> }</pre></article></section>'
  }),
  block({
    id: 'block-multi-step-survey-form',
    name: '多步调研问卷',
    a11y: {
      keyboard: '单选、多选与评分均为原生控件，回车提交当前题；校验失败时焦点移到需要作答的控件并以 alert 播报，换题后焦点移到新题目。',
      reducedMotion: '题目直接替换，进度条宽度过渡在减少动态效果时关闭。'
    },
    tokensUsed: [
      'semantic.color.background',
      'semantic.color.foreground',
      'semantic.color.muted',
      'semantic.color.primary',
      'semantic.color.primary-foreground',
      'semantic.color.secondary',
      'semantic.color.secondary-foreground',
      'semantic.color.input',
      'semantic.color.destructive'
    ],
    snippet: '<section aria-label="园区食堂满意度问卷" style="background:var(--background);color:var(--foreground)"><div role="progressbar" aria-label="问卷进度" aria-valuemin="0" aria-valuemax="100" aria-valuenow="25" style="background:var(--muted)"><div style="width:25%;height:8px;background:var(--primary)"></div></div><form><fieldset><legend>你常去哪几个窗口？</legend><label style="background:var(--secondary);color:var(--secondary-foreground)"><input type="checkbox" checked /> 家常小炒</label><label style="border-style:solid;border-width:1px;border-color:var(--input)"><input type="checkbox" /> 现煮面档</label></fieldset><p role="alert" style="color:var(--destructive)">最多选 3 项</p><button type="submit" style="background:var(--primary);color:var(--primary-foreground)">下一步</button></form></section>'
  }),
  block({
    id: 'block-recruitment-ats-pipeline',
    name: '招聘候选人看板',
    a11y: {
      keyboard: '候选人用按钮在阶段间推进，无需拖拽；推进或淘汰后焦点移到“撤销”，备注表单支持 Escape 关闭并把焦点还给触发按钮，不可推进时以 aria-disabled 说明原因。',
      reducedMotion: '卡片直接出现在新阶段，不做位移动画，颜色过渡在减少动态效果时关闭。'
    },
    tokensUsed: [
      'semantic.color.background',
      'semantic.color.foreground',
      'semantic.color.surface-sunken',
      'semantic.color.card',
      'semantic.color.card-foreground',
      'semantic.color.border',
      'semantic.color.input',
      'semantic.color.success',
      'semantic.color.muted-foreground',
      'semantic.typo.family.numeric'
    ],
    snippet: '<section aria-label="候选人" style="background:var(--background);color:var(--foreground)"><section aria-label="面试" style="background:var(--surface-sunken)"><h3>面试</h3><article style="background:var(--card);color:var(--card-foreground);border-style:solid;border-width:1px;border-color:var(--border)"><h4>贺云舒</h4><p style="font-family:var(--typo-numeric)">4.7</p><div style="width:94%;height:4px;background:var(--success)"></div><p style="color:var(--muted-foreground)">停留 4 天</p><button type="button" style="border-style:solid;border-width:1px;border-color:var(--input)">进入录用</button></article></section></section>'
  }),
  block({
    id: 'block-invoice-editor-preview',
    name: '发票与报价单编辑器',
    a11y: {
      keyboard: '全部字段为原生控件并与错误说明关联；添加明细后焦点进入新行，删除后移到相邻行，开具失败时移到第一处错误，总额以 output 播报。',
      reducedMotion: '预览与合计随输入立即更新，没有动画，颜色过渡在减少动态效果时关闭。'
    },
    tokensUsed: [
      'semantic.color.background',
      'semantic.color.foreground',
      'semantic.color.input',
      'semantic.color.primary',
      'semantic.color.primary-foreground',
      'semantic.color.surface-sunken',
      'semantic.color.card',
      'semantic.color.card-foreground',
      'semantic.surface.shadow.md',
      'semantic.typo.family.numeric'
    ],
    snippet: '<section aria-label="编辑发票" style="background:var(--background);color:var(--foreground)"><form><label>项目 <input value="包装视觉设计" style="border-style:solid;border-width:1px;border-color:var(--input)" /></label><label>单价（元） <input inputmode="decimal" value="18000" style="border-style:solid;border-width:1px;border-color:var(--input)" /></label><button type="submit" style="background:var(--primary);color:var(--primary-foreground)">开具发票</button></form><div style="background:var(--surface-sunken)"><article aria-label="发票预览" style="background:var(--card);color:var(--card-foreground);box-shadow:var(--surface-shadow-md)"><h3>发票</h3><p>应付总额 <output style="font-family:var(--typo-numeric)">¥19,080.00</output></p></article></div></section>'
  }),
  block({
    id: 'block-ai-knowledge-base-rag',
    name: 'AI 知识库检索管理',
    a11y: {
      keyboard: '检索框回车即可提交，返回条数与匹配度为原生滑块；引用编号是按钮，激活后焦点移到对应来源，命中词用 mark 与下划线标出，不只依赖颜色。',
      reducedMotion: '索引状态以文字和图标更新，不使用旋转动画，颜色过渡在减少动态效果时关闭。'
    },
    tokensUsed: [
      'semantic.color.background',
      'semantic.color.foreground',
      'semantic.color.success',
      'semantic.color.input',
      'semantic.color.surface-sunken',
      'semantic.color.primary',
      'semantic.color.primary-foreground',
      'semantic.color.card',
      'semantic.color.card-foreground',
      'semantic.color.secondary',
      'semantic.color.secondary-foreground'
    ],
    snippet: '<section aria-label="行政制度知识库" style="background:var(--background);color:var(--foreground)"><ul aria-label="文档列表"><li>员工休假制度 <span style="color:var(--success)">已索引</span> 3 个分块</li></ul><form><label>提问 <input value="年假可以结转吗" style="border-style:solid;border-width:1px;border-color:var(--input)" /></label><button type="submit" style="background:var(--primary);color:var(--primary-foreground)">检索</button></form><p style="background:var(--surface-sunken)">年假可以结转到次年 3 月 31 日。<button type="button" aria-pressed="true">1</button></p><article style="background:var(--card);color:var(--card-foreground);border-style:solid;border-width:2px;border-color:var(--primary)">没有休完的<mark style="background:var(--secondary);color:var(--secondary-foreground)">年假</mark>可以<mark style="background:var(--secondary);color:var(--secondary-foreground)">结转</mark></article></section>'
  })
]
