// 二期 8 款区块的注册表条目。字段与 schemas/components-registry.v1.schema.json 一致，
// 另带 showpiece 供接入时核对；v1 schema 不接受额外字段，写入 components-registry.json 前需去掉它。
// snippet 引用的变量必须与 tokensUsed 完全一致，且不得使用 <main>（工作台页面已有唯一的 main 地标）。
export type Wave2BlockMetadata = {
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

const block = (item: Pick<Wave2BlockMetadata, 'id' | 'name' | 'a11y' | 'tokensUsed' | 'snippet'>): Wave2BlockMetadata => ({
  id: item.id, name: item.name, kind: 'block', category: 'page-block', tier: 'standard', showpiece: false,
  a11y: item.a11y, tokensUsed: item.tokensUsed, compatiblePresets: [...ALL_PRESETS], snippet: item.snippet
})

export const wave2BlockMetadata: Wave2BlockMetadata[] = [
  block({
    id: 'block-settings-split', name: '多分区设置页',
    a11y: { keyboard: '分区导航用 aria-current 标出当前项，保存失败时切到出错分区并聚焦输入框。', reducedMotion: '开关直接切换位置，保存状态只用文字提示。' },
    tokensUsed: ['semantic.color.background', 'semantic.color.foreground', 'semantic.color.secondary', 'semantic.color.secondary-foreground', 'semantic.color.primary', 'semantic.color.primary-foreground'],
    snippet: '<section aria-label="账号设置" style="background:var(--background);color:var(--foreground)"><nav aria-label="设置分区"><button type="button" aria-current="true" style="background:var(--secondary);color:var(--secondary-foreground)">资料</button><button type="button">安全</button><button type="button">通知</button></nav><form method="post"><h2>资料</h2><label>显示名称 <input name="name" autocomplete="name" required></label><p role="status">没有未保存的改动</p><button type="submit" style="background:var(--primary);color:var(--primary-foreground)">保存改动</button></form></section>'
  }),
  block({
    id: 'block-checkout-summary', name: '结算与优惠汇总',
    a11y: { keyboard: '数量按钮按商品分组命名，移除商品后焦点移到“放回订单”，应付金额变化会播报。', reducedMotion: '金额直接替换，取消数字滚动。' },
    tokensUsed: ['semantic.color.background', 'semantic.color.foreground', 'semantic.color.surface-sunken', 'semantic.typo.family.numeric', 'semantic.color.primary', 'semantic.color.primary-foreground'],
    snippet: '<section aria-label="确认订单" style="background:var(--background);color:var(--foreground)"><ul><li>《城南》春季刊 <label>数量 <input name="qty" type="number" min="1" max="20" value="1"></label> 48.00 元</li></ul><form method="post" style="background:var(--surface-sunken)"><label>优惠码 <input name="coupon" autocomplete="off"></label><p>应付 <output style="font-family:var(--typo-numeric)">60.00 元</output></p><button type="submit" style="background:var(--primary);color:var(--primary-foreground)">提交订单</button></form></section>'
  }),
  block({
    id: 'block-onboarding-wizard', name: '多步注册引导',
    a11y: { keyboard: '方向键选择角色，换步后聚焦新标题，校验失败聚焦第一个出错的控件。', reducedMotion: '步骤直接替换，取消滑动过渡。' },
    tokensUsed: ['semantic.color.background', 'semantic.color.foreground', 'semantic.color.primary', 'semantic.color.primary-foreground'],
    snippet: '<section aria-label="注册" style="background:var(--background);color:var(--foreground)"><ol aria-label="注册步骤"><li aria-current="step">选角色</li><li>填资料</li><li>编辑部</li></ol><form method="post"><fieldset><legend>你在编辑部做什么？</legend><label><input type="radio" name="role" value="lead" required>主编</label><label><input type="radio" name="role" value="reporter">记者</label><label><input type="radio" name="role" value="editor">编辑</label></fieldset><button type="submit" style="background:var(--primary);color:var(--primary-foreground)">下一步</button></form></section>'
  }),
  block({
    id: 'block-changelog-timeline', name: '版本更新日志',
    a11y: { keyboard: '方向键切换变更类型，迁移说明可用回车展开，类型同时用文字标出。', reducedMotion: '筛选结果立即替换，展开箭头不做旋转过渡。' },
    tokensUsed: ['semantic.color.background', 'semantic.color.foreground', 'semantic.color.success', 'semantic.color.success-foreground', 'semantic.color.destructive', 'semantic.color.destructive-foreground'],
    snippet: '<section aria-label="更新日志" style="background:var(--background);color:var(--foreground)"><ol><li><h2>3.0</h2><time datetime="2026-12-15">12 月 15 日</time><ul><li><span style="background:var(--success);color:var(--success-foreground)">新增</span> 批注可以指派给具体的人。</li><li><span style="background:var(--destructive);color:var(--destructive-foreground)">破坏性变更</span> 批注接口改为返回段落编号。<details><summary>需要做什么</summary><p>把读取 line 的地方换成 paragraphId。</p></details></li></ul></li></ol></section>'
  }),
  block({
    id: 'block-faq-help-center', name: '搜索式帮助中心',
    a11y: { keyboard: '搜索框带可见标签，问题按钮用 aria-expanded 说明展开状态，结果数量会播报。', reducedMotion: '答案直接显示或隐藏，取消高度动画。' },
    tokensUsed: ['semantic.color.background', 'semantic.color.foreground', 'semantic.color.surface-sunken', 'semantic.color.muted-foreground'],
    snippet: '<section aria-label="帮助中心" style="background:var(--background);color:var(--foreground)"><form role="search" style="background:var(--surface-sunken)"><label>遇到什么问题了？ <input type="search" name="q"></label></form><details open><summary>断网时写的内容会丢吗？</summary><p style="color:var(--muted-foreground)">不会。改动先存在本机，联网后自动同步。</p></details><details><summary>怎么开发票？</summary><p style="color:var(--muted-foreground)">主编可以在“设置”的“付款”页申请。</p></details></section>'
  }),
  block({
    id: 'block-testimonial-wall', name: '用户评价墙',
    a11y: { keyboard: '行业与角色各为一组单选，方向键切换，无结果时提供查看全部的按钮。', reducedMotion: '卡片静态排列，取消滚动和入场动画。' },
    tokensUsed: ['semantic.color.background', 'semantic.color.foreground', 'semantic.density.unit', 'semantic.color.primary', 'semantic.color.primary-foreground', 'semantic.color.card', 'semantic.color.card-foreground'],
    snippet: '<section aria-label="用户评价" style="display:grid;gap:var(--density-unit);background:var(--background);color:var(--foreground)"><h2>编辑部的人怎么说</h2><figure style="background:var(--primary);color:var(--primary-foreground)"><blockquote>打开一页就知道稿子卡在谁那里。</blockquote><figcaption>顾闻，江城晚报主编</figcaption></figure><figure style="background:var(--card);color:var(--card-foreground)"><blockquote>四十万字的译稿，谁改了哪一处都能查到。</blockquote><figcaption>陆一鸣，半山书局编辑</figcaption></figure></section>'
  }),
  block({
    id: 'block-kanban-board', name: '任务看板',
    a11y: { keyboard: '每张卡片都有移动按钮，不依赖拖动，移动后焦点跟随卡片并播报所在列。', reducedMotion: '卡片直接出现在目标列，取消飞入动画。' },
    tokensUsed: ['semantic.color.background', 'semantic.color.foreground', 'semantic.density.unit', 'semantic.color.surface-sunken', 'semantic.color.card', 'semantic.color.card-foreground'],
    snippet: '<section aria-label="任务看板" style="display:grid;gap:var(--density-unit);background:var(--background);color:var(--foreground)"><div role="group" aria-label="待办" style="background:var(--surface-sunken)"><h2>待办</h2><ul><li style="background:var(--card);color:var(--card-foreground)">核对老城改造的三处数据 <button type="button">开始</button></li></ul></div><div role="group" aria-label="进行中" style="background:var(--surface-sunken)"><h2>进行中</h2></div><div role="group" aria-label="已完成" style="background:var(--surface-sunken)"><h2>已完成</h2></div></section>'
  }),
  block({
    id: 'block-ai-chat-workspace', name: 'AI 对话与引用工作台',
    a11y: { keyboard: '对话记录可聚焦滚动，点引用编号后焦点移到引用面板，面板按钮标明展开状态。', reducedMotion: '新消息直接出现，取消逐字输出和平滑滚动。' },
    tokensUsed: ['semantic.color.background', 'semantic.color.foreground', 'semantic.color.secondary', 'semantic.color.secondary-foreground', 'semantic.color.surface-sunken', 'semantic.color.primary', 'semantic.color.primary-foreground'],
    snippet: '<section aria-label="问问稿库" style="background:var(--background);color:var(--foreground)"><div role="log" aria-label="对话记录" tabindex="0"><p style="background:var(--secondary);color:var(--secondary-foreground)">早市现在还有多少摊位？</p><p>早市现在有 74 个摊位。<a href="#source-2">引用 2</a></p></div><form method="post"><label>问题 <input name="question" autocomplete="off"></label><button type="submit" style="background:var(--primary);color:var(--primary-foreground)">发送</button></form><section id="source-2" aria-label="引用来源" style="background:var(--surface-sunken)"><h2>老城改造采访提纲</h2><blockquote>早市现有摊位 74 个，比改造前少了 31 个。</blockquote></section></section>'
  })
]
