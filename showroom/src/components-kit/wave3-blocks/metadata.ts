// 三期 8 款整页业务区块的注册表元数据。字段与 schemas/components-registry.v1.schema.json 一致，
// 另带 showpiece 供接入时核对；v1 schema 不接受额外字段，写入 components-registry.json 前需去掉它。
// snippet 引用的变量必须与 tokensUsed 完全一致，且不得使用 <main>（工作台页面已有唯一的 main 地标）。
export type Wave3BlockMetadata = {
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

const block = (item: Pick<Wave3BlockMetadata, 'id' | 'name' | 'a11y' | 'tokensUsed' | 'snippet'>): Wave3BlockMetadata => ({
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

export const wave3BlockMetadata: Wave3BlockMetadata[] = [
  block({
    id: 'block-bento-hero-showcase',
    name: 'Bento 聚合首屏',
    a11y: {
      keyboard: '双操作按钮与预览工作流单选组均支持键盘聚焦与方向键切换，试跑结果通过 status 区域播报。',
      reducedMotion: '取消按钮与标签颜色过渡，预览面板直接切换内容。'
    },
    tokensUsed: [
      'semantic.color.background',
      'semantic.color.foreground',
      'semantic.color.card',
      'semantic.color.card-foreground',
      'semantic.color.primary',
      'semantic.color.primary-foreground',
      'semantic.color.surface-sunken',
      'semantic.typo.family.numeric'
    ],
    snippet: '<section aria-label="Bento 首屏展示" style="background:var(--background);color:var(--foreground)"><div style="background:var(--card);color:var(--card-foreground)"><h2>把设计基准、代码门禁与灰度发布收进同一块画布</h2><button type="button" style="background:var(--primary);color:var(--primary-foreground)">启动沙箱体验</button><dl style="font-family:var(--typo-numeric)"><dt>门禁中位耗时</dt><dd>1.4s</dd></dl></div><div style="background:var(--surface-sunken)"><h3>实时交互预览</h3><p role="status">已执行 1 次视觉门禁检查</p></div></section>'
  }),
  block({
    id: 'block-pricing-comparison-matrix',
    name: '功能对比矩阵定价',
    a11y: {
      keyboard: '计费周期为原生单选组支持方向键切换，功能对照表使用表头作用域与仅看差异复选框。',
      reducedMotion: '价格与差异行立即切换，不播放数字滚动或展开动画。'
    },
    tokensUsed: [
      'semantic.color.background',
      'semantic.color.foreground',
      'semantic.color.card',
      'semantic.color.card-foreground',
      'semantic.color.primary',
      'semantic.color.primary-foreground',
      'semantic.color.brand',
      'semantic.color.brand-foreground',
      'semantic.typo.family.numeric'
    ],
    snippet: '<section aria-label="方案与功能对比" style="background:var(--background);color:var(--foreground)"><fieldset><legend>计费周期</legend><label><input type="radio" name="cycle" value="monthly">按月付费</label><label><input type="radio" name="cycle" value="yearly" checked>按年付费</label></fieldset><article style="background:var(--card);color:var(--card-foreground)"><h3>成长版 <span style="background:var(--brand);color:var(--brand-foreground)">推荐方案</span></h3><p style="font-family:var(--typo-numeric)">¥479 / 月</p><button type="button" style="background:var(--primary);color:var(--primary-foreground)">选用成长版</button></article></section>'
  }),
  block({
    id: 'block-team-members-rbac',
    name: '团队成员与角色权限',
    a11y: {
      keyboard: '搜索框、角色筛选单选组与每行角色下拉均带可见或读屏标签，邀请校验失败时聚焦邮箱框。',
      reducedMotion: '邀请表单与列表筛选结果立即显示，关闭过渡动画。'
    },
    tokensUsed: [
      'semantic.color.background',
      'semantic.color.foreground',
      'semantic.color.card',
      'semantic.color.card-foreground',
      'semantic.color.primary',
      'semantic.color.primary-foreground',
      'semantic.color.success',
      'semantic.color.success-foreground'
    ],
    snippet: '<section aria-label="团队成员与权限" style="background:var(--background);color:var(--foreground)"><h2>团队成员与权限</h2><button type="button" style="background:var(--primary);color:var(--primary-foreground)">邀请成员</button><ul style="background:var(--card);color:var(--card-foreground)"><li>沈清禾 <span style="background:var(--success);color:var(--success-foreground)">已启用</span> <label>角色 <select><option>所有者</option><option>管理员</option></select></label></li></ul></section>'
  }),
  block({
    id: 'block-api-keys-audit',
    name: 'API 密钥与调用审计',
    a11y: {
      keyboard: '密钥显隐、复制与吊销均为独立按钮，新建表单校验失败自动聚焦名称输入，审计筛选支持方向键。',
      reducedMotion: '明文切换与日志筛选即时刷新，无过渡延迟。'
    },
    tokensUsed: [
      'semantic.color.background',
      'semantic.color.foreground',
      'semantic.color.card',
      'semantic.color.card-foreground',
      'semantic.color.surface-sunken',
      'semantic.color.primary',
      'semantic.color.primary-foreground',
      'semantic.typo.family.mono'
    ],
    snippet: '<section aria-label="API 密钥与调用审计" style="background:var(--background);color:var(--foreground)"><button type="button" style="background:var(--primary);color:var(--primary-foreground)">新建密钥</button><div style="background:var(--card);color:var(--card-foreground)"><code style="font-family:var(--typo-mono)">hub_live_••••••••7f2a</code><button type="button">显示</button></div><div style="background:var(--surface-sunken)"><p>200 POST /v1/tokens/export</p></div></section>'
  }),
  block({
    id: 'block-billing-invoices',
    name: '订阅账单与发票中心',
    a11y: {
      keyboard: '自动续费开关、默认支付方式单选组及发票状态筛选全程键盘可达，用量条标明 progressbar 数值。',
      reducedMotion: '配额条与筛选表格静态渲染，取消过渡效果。'
    },
    tokensUsed: [
      'semantic.color.background',
      'semantic.color.foreground',
      'semantic.color.card',
      'semantic.color.card-foreground',
      'semantic.color.surface-sunken',
      'semantic.color.primary',
      'semantic.color.success',
      'semantic.color.success-foreground',
      'semantic.typo.family.numeric'
    ],
    snippet: '<section aria-label="订阅账单与发票中心" style="background:var(--background);color:var(--foreground)"><div style="background:var(--card);color:var(--card-foreground)"><h3>成长版 · 按年计费</h3><div role="progressbar" aria-label="协作席位" aria-valuenow="72" aria-valuemin="0" aria-valuemax="100" style="background:var(--primary)">72%</div></div><div style="background:var(--surface-sunken)"><table><caption>历史发票</caption><tbody><tr><td>INV-2026-1201</td><td style="font-family:var(--typo-numeric)">¥5,748.00</td><td><span style="background:var(--success);color:var(--success-foreground)">已支付</span></td></tr></tbody></table></div></section>'
  }),
  block({
    id: 'block-product-detail-gallery',
    name: '电商商品详情画廊',
    a11y: {
      keyboard: '主图前后切换与缩略图均带清晰名称，配色与规格采用单选组，缺货规格以 aria-disabled 禁用加购并播报。',
      reducedMotion: '切换主图、规格与收藏状态立即生效，不播放缩放或淡入动画。'
    },
    tokensUsed: [
      'semantic.color.background',
      'semantic.color.foreground',
      'semantic.color.surface-sunken',
      'semantic.color.primary',
      'semantic.color.primary-foreground',
      'semantic.color.success',
      'semantic.color.success-foreground',
      'semantic.typo.family.numeric'
    ],
    snippet: '<section aria-label="商品详情" style="background:var(--background);color:var(--foreground)"><figure style="background:var(--surface-sunken)"><figcaption>正面全貌</figcaption></figure><h2>Lumen 01 铝合金双轴台灯</h2><p style="font-family:var(--typo-numeric)">¥699 <span style="background:var(--success);color:var(--success-foreground)">现货充足</span></p><button type="button" style="background:var(--primary);color:var(--primary-foreground)">加入购物袋</button></section>'
  }),
  block({
    id: 'block-blog-editorial-reader',
    name: '长文编辑阅读器',
    a11y: {
      keyboard: '左侧目录用 aria-current 标注当前章节，支持上一节/下一节按钮、字号单选组与重点引用摘录按钮。',
      reducedMotion: '阅读进度条与字号切换直接更新，关闭平滑过渡。'
    },
    tokensUsed: [
      'semantic.color.background',
      'semantic.color.foreground',
      'semantic.color.surface-sunken',
      'semantic.color.card',
      'semantic.color.card-foreground',
      'semantic.color.primary',
      'semantic.color.border'
    ],
    snippet: '<section aria-label="深度阅读" style="background:var(--background);color:var(--foreground)"><div role="progressbar" aria-label="阅读进度" aria-valuenow="25" aria-valuemin="0" aria-valuemax="100" style="background:var(--primary)">25%</div><nav aria-label="文章目录" style="background:var(--surface-sunken)"><button type="button" aria-current="true">一、为什么少用一个颜色更难</button></nav><article><figure style="background:var(--card);color:var(--card-foreground);border-color:var(--border)"><blockquote>克制并不是把界面删到空无一物。</blockquote></figure></article></section>'
  }),
  block({
    id: 'block-command-dashboard-grid',
    name: 'SaaS 综合概览指挥台',
    a11y: {
      keyboard: '周期与活动筛选采用单选组，快捷操作同步播报状态，待办项使用原生复选框与显式标签。',
      reducedMotion: '指标、活动流与待办勾选立即切换，取消入场与勾选过渡。'
    },
    tokensUsed: [
      'semantic.color.background',
      'semantic.color.foreground',
      'semantic.color.card',
      'semantic.color.card-foreground',
      'semantic.color.surface-sunken',
      'semantic.color.primary',
      'semantic.color.primary-foreground',
      'semantic.typo.family.numeric'
    ],
    snippet: '<section aria-label="研发运营概览台" style="background:var(--background);color:var(--foreground)"><button type="button" style="background:var(--primary);color:var(--primary-foreground)">新建发布单</button><dl style="background:var(--card);color:var(--card-foreground);font-family:var(--typo-numeric)"><dt>近 7 天发布</dt><dd>89</dd></dl><div style="background:var(--surface-sunken)"><label><input type="checkbox"> 确认无障碍键盘焦点顺序</label></div></section>'
  })
]
