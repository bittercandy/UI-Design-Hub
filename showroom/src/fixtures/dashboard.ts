// 固定种子数据：虚构企业“禾川仓配”的运营工作台。数据为合成，非真实业务。
export const org = { name: '禾川仓配', unit: '华东运营中心', user: '周若宁', role: '运营主管' }

export interface NavItem { id: string; label: string; active?: boolean; badge?: number }
export const nav: { group: string; items: NavItem[] }[] = [
  { group: '概览', items: [{ id: 'home', label: '工作台', active: true }, { id: 'report', label: '经营报表' }] },
  { group: '履约', items: [{ id: 'orders', label: '订单中心', badge: 37 }, { id: 'wave', label: '波次拣货' }, { id: 'ship', label: '出库发运' }] },
  { group: '仓储', items: [{ id: 'stock', label: '库存台账' }, { id: 'inbound', label: '入库预约' }, { id: 'count', label: '盘点任务', badge: 3 }] },
  { group: '设置', items: [{ id: 'members', label: '成员与权限' }, { id: 'rules', label: '计费规则' }] }
]

export const kpis = [
  { label: '本月订单量', value: '48,216', delta: '+12.4%', trend: 'up' as const, note: '较上月同期' },
  { label: '履约及时率', value: '97.3%', delta: '+0.8pt', trend: 'up' as const, note: '目标 96.5%' },
  { label: '平均出库时长', value: '2.6 小时', delta: '-0.4 小时', trend: 'up' as const, note: '越低越好' },
  { label: '待处理异常', value: '37', delta: '+9', trend: 'down' as const, note: '其中 6 条超 24 小时' }
]

export const weeks = ['第 1 周', '第 2 周', '第 3 周', '第 4 周', '第 5 周', '第 6 周', '第 7 周', '第 8 周', '第 9 周', '第 10 周', '第 11 周', '第 12 周']
export const trend = [
  { name: '华东仓', values: [3120, 3340, 3290, 3580, 3710, 3650, 3920, 4080, 4010, 4260, 4390, 4520] },
  { name: '华南仓', values: [2210, 2290, 2460, 2380, 2550, 2700, 2640, 2810, 2950, 3020, 2980, 3160] },
  { name: '华北仓', values: [1480, 1520, 1610, 1590, 1720, 1680, 1810, 1890, 1860, 1940, 2050, 2110] }
]
export const categories = [
  { name: '日化', value: 12840 },
  { name: '食品', value: 10360 },
  { name: '家电', value: 7420 },
  { name: '服饰', value: 9680 },
  { name: '图书', value: 4310 }
]

export type OrderStatus = '已签收' | '运输中' | '待审核' | '异常' | '已取消'
export const orders: { id: string; customer: string; warehouse: string; amount: number; items: number; status: OrderStatus; time: string }[] = [
  { id: 'HC-20261214-0381', customer: '苏州栖木家居', warehouse: '华东仓', amount: 18640, items: 42, status: '运输中', time: '12-14 16:22' },
  { id: 'HC-20261214-0377', customer: '杭州青梧食品', warehouse: '华东仓', amount: 6320, items: 128, status: '已签收', time: '12-14 15:08' },
  { id: 'HC-20261214-0362', customer: '广州南岭电器', warehouse: '华南仓', amount: 42980, items: 16, status: '异常', time: '12-14 13:47' },
  { id: 'HC-20261214-0355', customer: '天津渤源日化', warehouse: '华北仓', amount: 9150, items: 260, status: '待审核', time: '12-14 11:30' },
  { id: 'HC-20261213-0349', customer: '深圳一禾服饰', warehouse: '华南仓', amount: 13470, items: 85, status: '已签收', time: '12-13 18:12' },
  { id: 'HC-20261213-0341', customer: '南京知行书局', warehouse: '华东仓', amount: 3860, items: 64, status: '已取消', time: '12-13 14:55' },
  { id: 'HC-20261213-0336', customer: '北京朗月母婴', warehouse: '华北仓', amount: 21540, items: 37, status: '运输中', time: '12-13 10:19' },
  { id: 'HC-20261212-0328', customer: '厦门海屿茶业', warehouse: '华南仓', amount: 7790, items: 52, status: '待审核', time: '12-12 17:41' }
]
