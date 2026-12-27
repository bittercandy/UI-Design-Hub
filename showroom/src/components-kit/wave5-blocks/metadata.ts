// 五期 8 款高频业务整页区块的注册表元数据。字段与 schemas/components-registry.v1.schema.json 一致，
// 另带 showpiece 供接入时核对；v1 schema 不接受额外字段，写入 components-registry.json 前需去掉它。
// snippet 引用的变量必须与 tokensUsed 完全一致，且不得使用 <main>（工作台页面已有唯一的 main 地标）。
export type Wave5BlockMetadata = {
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

const block = (item: Pick<Wave5BlockMetadata, 'id' | 'name' | 'a11y' | 'tokensUsed' | 'snippet'>): Wave5BlockMetadata => ({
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

export const wave5BlockMetadata: Wave5BlockMetadata[] = [
  block({
    id: 'block-developer-docs-hub',
    name: '开发者文档中心',
    a11y: {
      keyboard: '章节目录为原生按钮并以 aria-current 标记当前页，示例语言与响应状态码为原生单选组支持方向键切换，代码区可聚焦滚动，参数错误与输入框关联。',
      reducedMotion: '章节、示例代码与响应内容直接替换，颜色过渡在减少动态效果时关闭。'
    },
    tokensUsed: [
      'semantic.color.background',
      'semantic.color.foreground',
      'semantic.color.card',
      'semantic.color.card-foreground',
      'semantic.color.surface-sunken',
      'semantic.color.secondary',
      'semantic.color.secondary-foreground',
      'semantic.color.success',
      'semantic.color.success-foreground',
      'semantic.color.primary',
      'semantic.color.primary-foreground',
      'semantic.typo.family.mono'
    ],
    snippet: '<section aria-label="开发者文档中心" style="background:var(--background);color:var(--foreground)"><nav aria-label="文档章节"><button type="button" aria-current="page" style="background:var(--secondary);color:var(--secondary-foreground)">发送消息</button></nav><article><h3>发送消息</h3><p><span style="background:var(--success);color:var(--success-foreground)">POST</span> <code style="font-family:var(--typo-mono)">/v1/messages</code></p><pre style="background:var(--surface-sunken)">curl -X POST</pre></article><aside aria-label="试运行" style="background:var(--card);color:var(--card-foreground)"><button type="button" style="background:var(--primary);color:var(--primary-foreground)">发送测试请求</button></aside></section>'
  }),
  block({
    id: 'block-ecommerce-cart-drawer-page',
    name: '购物车与优惠券结算',
    a11y: {
      keyboard: '勾选框、数量增减、移除与优惠码均为原生控件，到达库存上下限以 aria-disabled 说明；移除商品后焦点移到“撤销”，优惠码错误以 alert 播报。',
      reducedMotion: '金额与包邮进度立即更新，进度条宽度过渡在减少动态效果时关闭。'
    },
    tokensUsed: [
      'semantic.color.background',
      'semantic.color.foreground',
      'semantic.color.card',
      'semantic.color.card-foreground',
      'semantic.color.surface-sunken',
      'semantic.color.muted',
      'semantic.color.border',
      'semantic.color.primary',
      'semantic.color.primary-foreground',
      'semantic.typo.family.numeric'
    ],
    snippet: '<section aria-label="购物车与优惠券结算" style="background:var(--background);color:var(--foreground)"><ul style="border-top:1px solid var(--border)"><li><span style="background:var(--surface-sunken)">细口手冲壶</span> <button type="button">增加一件</button></li></ul><aside aria-label="结算" style="background:var(--card);color:var(--card-foreground)"><div role="progressbar" aria-label="包邮进度" aria-valuenow="88" aria-valuemin="0" aria-valuemax="100" style="background:var(--muted)"></div><label>优惠码 <input type="text"></label><p style="font-family:var(--typo-numeric)">¥277.00</p><button type="button" style="background:var(--primary);color:var(--primary-foreground)">提交订单</button></aside></section>'
  }),
  block({
    id: 'block-social-community-feed',
    name: '社区动态流',
    a11y: {
      keyboard: '热门与最新、话题筛选为原生单选组，点赞与收藏以 aria-pressed 表达状态，评论按钮带 aria-expanded 并关联展开区，发帖与评论支持键盘提交。',
      reducedMotion: '点赞、排序与评论展开均直接更新，不播放弹跳或滚动动画。'
    },
    tokensUsed: [
      'semantic.color.background',
      'semantic.color.foreground',
      'semantic.color.muted-foreground',
      'semantic.color.surface-sunken',
      'semantic.color.secondary',
      'semantic.color.secondary-foreground',
      'semantic.color.brand',
      'semantic.color.primary',
      'semantic.color.primary-foreground'
    ],
    snippet: '<section aria-label="社区动态流" style="background:var(--background);color:var(--foreground)"><form><label>动态内容 <textarea></textarea></label><button type="submit" style="background:var(--primary);color:var(--primary-foreground)">发布</button></form><article><span style="background:var(--secondary);color:var(--secondary-foreground)">郑</span><p>南岸芦苇荡来了一小群震旦鸦雀。</p><p style="background:var(--surface-sunken);border-left:4px solid var(--brand)">震旦鸦雀，7 只</p><button type="button" aria-pressed="false" style="color:var(--muted-foreground)">赞 46</button></article></section>'
  }),
  block({
    id: 'block-course-learning-player',
    name: '在线课程学习工作台',
    a11y: {
      keyboard: '讲义、笔记、问答遵循 tabs 模式，支持左右方向键与 Home / End；播放进度为原生滑块并播报时间，目录按钮以 aria-current 标记当前小节。',
      reducedMotion: '字幕按播放位置直接替换，进度条宽度过渡在减少动态效果时关闭，不自动播放。'
    },
    tokensUsed: [
      'semantic.color.background',
      'semantic.color.foreground',
      'semantic.color.surface-sunken',
      'semantic.color.border',
      'semantic.color.primary',
      'semantic.color.primary-foreground',
      'semantic.color.success',
      'semantic.color.success-foreground',
      'semantic.typo.family.heading'
    ],
    snippet: '<section aria-label="在线课程学习工作台" style="background:var(--background);color:var(--foreground)"><div style="background:var(--foreground);color:var(--background)"><p style="font-family:var(--typo-heading)">先量温度。20 度，是所有时间表的起点。</p><button type="button">播放</button></div><button type="button" style="background:var(--primary);color:var(--primary-foreground)">完成打卡</button><nav aria-label="课程目录" style="background:var(--surface-sunken);border-left:1px solid var(--border)"><span style="background:var(--success);color:var(--success-foreground)">已完成</span> 怎样算足够黑</nav></section>'
  }),
  block({
    id: 'block-deployment-pipeline-console',
    name: '发布流水线控制台',
    a11y: {
      keyboard: '阶段、级别与关键词筛选均为原生控件；回滚需输入稳定版本号确认，打开时焦点进入输入框，Esc 或取消后回到“回滚”按钮。',
      reducedMotion: '阶段状态与流量占比立即更新，流量条宽度过渡在减少动态效果时关闭，运行中状态不使用循环动画。'
    },
    tokensUsed: [
      'semantic.color.background',
      'semantic.color.foreground',
      'semantic.color.card',
      'semantic.color.card-foreground',
      'semantic.color.muted',
      'semantic.color.info',
      'semantic.color.info-foreground',
      'semantic.color.success',
      'semantic.color.success-foreground',
      'semantic.color.primary',
      'semantic.color.destructive',
      'semantic.color.destructive-foreground'
    ],
    snippet: '<section aria-label="发布流水线控制台" style="background:var(--background);color:var(--foreground)"><ol><li><span style="background:var(--success);color:var(--success-foreground)">构建已完成</span></li><li><span style="background:var(--info);color:var(--info-foreground)">灰度进行中</span></li></ol><div role="meter" aria-label="新版本流量占比" aria-valuenow="10" aria-valuemin="0" aria-valuemax="100" style="background:var(--muted)"><div style="width:10%;height:12px;background:var(--primary)"></div></div><form style="background:var(--card);color:var(--card-foreground)"><label>输入稳定版本号确认 <input type="text"></label><button type="submit" style="background:var(--destructive);color:var(--destructive-foreground)">确认回滚</button></form></section>'
  }),
  block({
    id: 'block-crm-deal-detail-panel',
    name: 'CRM 商机详情',
    a11y: {
      keyboard: '五个阶段为原生按钮并以 aria-current 标记当前阶段，跟进方式为单选组支持方向键，表单可用键盘提交，错误以 alert 播报并关联输入框。',
      reducedMotion: '阶段推进、折算金额与时间线新增均直接更新，颜色过渡在减少动态效果时关闭。'
    },
    tokensUsed: [
      'semantic.color.background',
      'semantic.color.foreground',
      'semantic.color.card',
      'semantic.color.card-foreground',
      'semantic.color.secondary',
      'semantic.color.secondary-foreground',
      'semantic.color.border',
      'semantic.color.primary',
      'semantic.color.primary-foreground',
      'semantic.typo.family.numeric'
    ],
    snippet: '<section aria-label="CRM 商机详情" style="background:var(--background);color:var(--foreground)"><p style="font-family:var(--typo-numeric)">128 万元</p><ol><li><button type="button" style="background:var(--secondary);color:var(--secondary-foreground)">需求调研</button></li><li><button type="button" aria-current="step" style="background:var(--primary);color:var(--primary-foreground)">方案报价</button></li></ol><form style="background:var(--card);color:var(--card-foreground);border-color:var(--border)"><label>沟通结果 <textarea></textarea></label><button type="submit">保存记录</button></form></section>'
  }),
  block({
    id: 'block-data-import-mapper',
    name: '数据导入字段映射',
    a11y: {
      keyboard: '文件选择为原生单选组，每个源列对应一个带可访问名称的下拉框，预览表格可聚焦横向滚动并含行列表头作用域，导入错误以 alert 播报。',
      reducedMotion: '映射连线、错误统计与预览表格立即更新，颜色过渡在减少动态效果时关闭。'
    },
    tokensUsed: [
      'semantic.color.background',
      'semantic.color.foreground',
      'semantic.color.card',
      'semantic.color.card-foreground',
      'semantic.color.surface-sunken',
      'semantic.color.input',
      'semantic.color.primary',
      'semantic.color.primary-foreground',
      'semantic.color.destructive'
    ],
    snippet: '<section aria-label="数据导入字段映射" style="background:var(--background);color:var(--foreground)"><label>客户名称导入到 <select style="background:var(--background);border-color:var(--input)"><option>客户名称，必填</option></select></label><table style="background:var(--card);color:var(--card-foreground)"><tr><th scope="row">3</th><td>1390000553 <span style="color:var(--destructive)">应为 11 位手机号</span></td></tr></table><aside aria-label="检查结果" style="background:var(--surface-sunken)">2 / 6 行可以导入 <button type="button" style="background:var(--primary);color:var(--primary-foreground)">导入客户</button></aside></section>'
  }),
  block({
    id: 'block-ai-eval-benchmark-board',
    name: 'AI 模型评测对比看板',
    a11y: {
      keyboard: '选型偏好为原生单选组，成本与延迟上限为原生滑块，表头排序按钮带 aria-sort，散点可逐个聚焦并读出总分、成本与延迟。',
      reducedMotion: '推荐结果、散点与表格立即重绘，提示框直接显隐，不播放位移动画。'
    },
    tokensUsed: [
      'semantic.color.background',
      'semantic.color.foreground',
      'semantic.color.muted-foreground',
      'semantic.color.border',
      'semantic.color.secondary',
      'semantic.color.secondary-foreground',
      'semantic.color.primary',
      'semantic.typo.family.numeric'
    ],
    snippet: '<section aria-label="AI 模型评测对比看板" style="background:var(--background);color:var(--foreground)"><label>成本上限 <input type="range" min="1" max="55" value="30" style="accent-color:var(--primary)"></label><table style="border-top:1px solid var(--border)"><tr><th scope="col">模型</th><th scope="col" aria-sort="descending"><button type="button">总分</button></th></tr><tr style="background:var(--secondary);color:var(--secondary-foreground)"><th scope="row">Ember</th><td style="font-family:var(--typo-numeric)">81.8</td></tr><tr style="color:var(--muted-foreground)"><th scope="row">Aster</th><td>超出上限</td></tr></table></section>'
  })
]
