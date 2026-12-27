// 七期 8 款高频业务整页区块的注册表元数据。字段与 schemas/components-registry.v1.schema.json 一致，
// 另带 showpiece 供接入时核对；v1 schema 不接受额外字段，写入 components-registry.json 前需去掉它。
// snippet 引用的变量必须与 tokensUsed 完全一致，且不得使用 <main>（工作台页面已有唯一的 main 地标）。
export type Wave7BlockMetadata = {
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

const block = (item: Pick<Wave7BlockMetadata, 'id' | 'name' | 'a11y' | 'tokensUsed' | 'snippet'>): Wave7BlockMetadata => ({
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

export const wave7BlockMetadata: Wave7BlockMetadata[] = [
  block({
    id: 'block-analytics-cohort-retention',
    name: '用户留存矩阵热力图',
    a11y: {
      keyboard: '矩阵为单一 Tab 停靠点，方向键在格子间移动，Home 与 End 跳到该行首尾，自动跳过尚未到来的周期；周期与着色方式为原生单选组。',
      reducedMotion: '切换周期、着色方式与选中格时直接更新数值和曲线，不使用过渡动画。'
    },
    tokensUsed: [
      'semantic.color.background',
      'semantic.color.foreground',
      'semantic.color.primary',
      'semantic.color.primary-foreground',
      'semantic.surface.radius',
      'semantic.color.surface-sunken',
      'semantic.color.success',
      'semantic.color.destructive',
      'semantic.color.card',
      'semantic.color.card-foreground',
      'semantic.color.border'
    ],
    snippet: '<section aria-label="用户留存" style="background:var(--background);color:var(--foreground)"><table><caption>按周留存</caption><tr><th scope="row">6月1日</th><td style="background:var(--primary);color:var(--primary-foreground);border-radius:var(--radius)">55.0%</td><td style="background:var(--surface-sunken)">45.0%</td><td style="color:var(--success)">较同期 +3.3</td></tr><tr><th scope="row">5月25日</th><td style="background:var(--surface-sunken)">44.0%</td><td style="background:var(--surface-sunken)">33.0%</td><td style="color:var(--destructive)">较同期 -7.1</td></tr></table><div style="background:var(--card);color:var(--card-foreground);border-top:1px solid var(--border)">1,406 人里还有 633 人在打卡</div></section>'
  }),
  block({
    id: 'block-email-campaign-builder',
    name: '营销邮件模板编辑与预览',
    a11y: {
      keyboard: '收件人群与预览宽度为原生单选组；变量按钮把变量插入最近编辑的输入框光标处并归还焦点；测试邮箱有误时焦点回到输入框并播报原因。',
      reducedMotion: '变量替换与宽度切换直接更新预览，发送中的图标不旋转，按钮颜色过渡在减少动态效果时关闭。'
    },
    tokensUsed: [
      'semantic.color.background',
      'semantic.color.foreground',
      'semantic.color.input',
      'semantic.surface.radius',
      'semantic.color.surface-sunken',
      'semantic.color.card',
      'semantic.color.card-foreground',
      'semantic.color.border',
      'semantic.color.primary',
      'semantic.color.warning',
      'semantic.color.warning-foreground',
      'semantic.color.primary-foreground'
    ],
    snippet: '<section aria-label="编写会员邮件" style="background:var(--background);color:var(--foreground)"><label>主题 <input value="{{姓名|书友}}，周六来江边听作者聊新书" style="background:var(--background);color:var(--foreground);border-width:1px;border-style:solid;border-color:var(--input);border-radius:var(--radius)"></label><div style="background:var(--surface-sunken)"><article aria-label="邮件预览" style="background:var(--card);color:var(--card-foreground);border-width:1px;border-style:solid;border-color:var(--border)"><p><span style="border-bottom:1px solid var(--primary)">许知微</span>，你好</p><p>你上次买了 <span style="background:var(--warning);color:var(--warning-foreground)">缺少上次买的书</span></p></article><button type="button" style="background:var(--primary);color:var(--primary-foreground)">发送测试邮件</button></div></section>'
  }),
  block({
    id: 'block-order-tracking-timeline',
    name: '物流与订单全链路追踪',
    a11y: {
      keyboard: '包裹为原生单选组；较早动态由带 aria-expanded 的按钮展开；申诉表单打开、提交与撤回后焦点落在该区标题，提交有误时定位第一处错误，Esc 关闭表单。',
      reducedMotion: '进度、动态与申诉区直接切换，按钮颜色过渡在减少动态效果时关闭。'
    },
    tokensUsed: [
      'semantic.color.background',
      'semantic.color.foreground',
      'semantic.color.warning',
      'semantic.color.primary',
      'semantic.color.primary-foreground',
      'semantic.color.border',
      'semantic.color.muted-foreground',
      'semantic.color.card',
      'semantic.color.card-foreground',
      'semantic.surface.radius'
    ],
    snippet: '<section aria-label="订单物流" style="background:var(--background);color:var(--foreground)"><h2>预计 7月23日 送达</h2><p style="color:var(--warning)">在苏州转运中心停留超过 48 小时</p><ol aria-label="包裹进度"><li style="background:var(--primary);color:var(--primary-foreground)">已出库</li><li aria-current="step" style="border-width:1px;border-style:solid;border-color:var(--primary)">运输中</li><li style="border-width:1px;border-style:solid;border-color:var(--border);color:var(--muted-foreground)">派送中</li></ol><div style="background:var(--card);color:var(--card-foreground);border-radius:var(--radius)"><h3>包裹有问题？</h3><button type="button" style="background:var(--primary);color:var(--primary-foreground)">提交申诉</button></div></section>'
  }),
  block({
    id: 'block-saas-usage-quota-panel',
    name: 'SaaS 用量配额与超额预警',
    a11y: {
      keyboard: '账单周期、付费方式与试算方案均为原生单选组，方向键即可对比各方案费用；切换或撤销方案后焦点落在费用结论上。进度条以 meter 播报用量与状态。',
      reducedMotion: '进度条宽度过渡与按钮颜色过渡在减少动态效果时关闭，数值立即更新。'
    },
    tokensUsed: [
      'semantic.color.background',
      'semantic.color.foreground',
      'semantic.color.warning',
      'semantic.color.muted',
      'semantic.surface.radius',
      'semantic.color.card',
      'semantic.color.card-foreground',
      'semantic.color.border',
      'semantic.color.success',
      'semantic.color.primary',
      'semantic.color.primary-foreground'
    ],
    snippet: '<section aria-label="用量与配额" style="background:var(--background);color:var(--foreground)"><h3 id="quota-api">API 调用</h3><p style="color:var(--warning)">预计 7月25日 用完</p><div role="meter" aria-labelledby="quota-api" aria-valuemin="0" aria-valuemax="2000000" aria-valuenow="1720000" style="background:var(--muted);border-radius:var(--radius)"><i style="display:block;width:86%;height:16px;background:var(--warning)"></i></div><div style="background:var(--card);color:var(--card-foreground);border-width:1px;border-style:solid;border-color:var(--border)"><p style="color:var(--success)">换到商业版，这期少付 ¥180</p><button type="button" style="background:var(--primary);color:var(--primary-foreground)">换到商业版</button></div></section>'
  }),
  block({
    id: 'block-docs-api-reference-split',
    name: 'API 参考文档与试运行',
    a11y: {
      keyboard: '接口、代码语言与响应状态为原生单选组；参数表单按 Enter 即可发送，错误说明与输入框关联；代码与响应区可聚焦后用方向键滚动。',
      reducedMotion: '请求代码随输入直接更新，发送中的图标不旋转，按钮颜色过渡在减少动态效果时关闭。'
    },
    tokensUsed: [
      'semantic.color.background',
      'semantic.color.foreground',
      'semantic.color.success',
      'semantic.color.success-foreground',
      'semantic.color.input',
      'semantic.surface.radius',
      'semantic.color.primary',
      'semantic.color.primary-foreground',
      'semantic.color.surface-sunken',
      'semantic.color.border'
    ],
    snippet: '<section aria-label="会议室预订 API" style="background:var(--background);color:var(--foreground)"><h2><span style="background:var(--success);color:var(--success-foreground)">POST</span> <code>/v1/bookings</code></h2><label>minutes <input inputmode="numeric" value="45" style="background:var(--background);color:var(--foreground);border-width:1px;border-style:solid;border-color:var(--input);border-radius:var(--radius)"></label><button type="button" style="background:var(--primary);color:var(--primary-foreground)">发送请求</button><div style="background:var(--surface-sunken)"><p>收到响应 201，已创建</p><pre tabindex="0" style="border-width:1px;border-style:solid;border-color:var(--border)">{ "id": "bk_1048", "status": "confirmed" }</pre></div></section>'
  }),
  block({
    id: 'block-team-activity-audit-feed',
    name: '团队动态与合规审计流',
    a11y: {
      keyboard: '动作类型为带 aria-pressed 的按钮，可多选；每条记录与导出面板由带 aria-expanded 的按钮展开；清除筛选后焦点回到成员选择框。',
      reducedMotion: '记录展开与筛选结果直接切换，箭头旋转与颜色过渡在减少动态效果时关闭。'
    },
    tokensUsed: [
      'semantic.color.background',
      'semantic.color.foreground',
      'semantic.color.primary',
      'semantic.color.primary-foreground',
      'semantic.color.border',
      'semantic.color.muted-foreground',
      'semantic.color.destructive',
      'semantic.color.card',
      'semantic.color.card-foreground',
      'semantic.surface.radius'
    ],
    snippet: '<section aria-label="操作审计" style="background:var(--background);color:var(--foreground)"><button type="button" aria-pressed="true" style="background:var(--primary);color:var(--primary-foreground)">数据导出 2</button><ol><li style="border-top:1px solid var(--border)"><p>梁以宁导出了 1,284 条业主联系方式 <time style="color:var(--muted-foreground)">14:22</time></p><p style="color:var(--destructive)">待复核：单次导出超过 500 条个人信息</p><dl style="background:var(--card);color:var(--card-foreground);border-radius:var(--radius)"><dt>操作对象</dt><dd>清河苑业主名册</dd></dl></li></ol></section>'
  }),
  block({
    id: 'block-feedback-feature-voting',
    name: '用户需求池与投票看板',
    a11y: {
      keyboard: '投票为带 aria-pressed 的按钮，投票后列表顺序不变，焦点不会丢失；排序为原生单选组；提交成功后焦点移到新需求，出错时定位第一处错误。',
      reducedMotion: '排序与投票结果直接更新，按钮颜色过渡在减少动态效果时关闭。'
    },
    tokensUsed: [
      'semantic.color.background',
      'semantic.color.foreground',
      'semantic.color.border',
      'semantic.color.primary',
      'semantic.color.primary-foreground',
      'semantic.surface.radius',
      'semantic.color.warning',
      'semantic.color.muted-foreground',
      'semantic.color.card',
      'semantic.color.card-foreground',
      'semantic.color.input'
    ],
    snippet: '<section aria-label="需求投票" style="background:var(--background);color:var(--foreground)"><ul><li style="border-top:1px solid var(--border)"><button type="button" aria-pressed="true" style="background:var(--primary);color:var(--primary-foreground);border-radius:var(--radius)">487 票，赞同</button><h3>和家人共用一本账</h3><span style="color:var(--warning);border-width:1px;border-style:solid;border-color:var(--warning)">开发中</span><p style="color:var(--muted-foreground)">小满，2 个月前</p></li></ul><form style="background:var(--card);color:var(--card-foreground)"><label>你想要什么 <input style="background:var(--background);color:var(--foreground);border-width:1px;border-style:solid;border-color:var(--input)"></label></form></section>'
  }),
  block({
    id: 'block-ai-prompt-library-gallery',
    name: 'AI 提示词模板库',
    a11y: {
      keyboard: '角色与场景为原生单选组，模板列表为按钮并以 aria-current 标出当前项；补全示例或清空后焦点落在第一个变量；复制结果通过状态区播报。',
      reducedMotion: '变量填写后预览直接更新，按钮与列表的颜色过渡在减少动态效果时关闭。'
    },
    tokensUsed: [
      'semantic.color.background',
      'semantic.color.foreground',
      'semantic.color.secondary',
      'semantic.color.secondary-foreground',
      'semantic.color.primary',
      'semantic.color.input',
      'semantic.color.card',
      'semantic.color.card-foreground',
      'semantic.color.border',
      'semantic.surface.radius',
      'semantic.color.muted-foreground',
      'semantic.color.primary-foreground'
    ],
    snippet: '<section aria-label="提示词模板" style="background:var(--background);color:var(--foreground)"><button type="button" aria-current="true" style="background:var(--secondary);color:var(--secondary-foreground);border-left:4px solid var(--primary)">回复一条投诉</button><label>能提供的补救 <input value="全额退款" style="background:var(--background);color:var(--foreground);border-width:1px;border-style:solid;border-color:var(--input)"></label><div style="background:var(--card);color:var(--card-foreground);border-width:1px;border-style:solid;border-color:var(--border);border-radius:var(--radius)"><p>接着说明补救办法：<span style="border-bottom:2px solid var(--primary)">全额退款</span>。顾客原话：<span style="color:var(--muted-foreground)">顾客说了什么</span></p><button type="button" style="background:var(--primary);color:var(--primary-foreground)">复制提示词</button></div></section>'
  })
]
