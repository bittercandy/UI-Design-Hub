import { useId, useState } from 'react'
import { Archive, ChevronDown, ChevronRight, Files, History, Inbox, PanelLeft, Settings, Star, Users } from 'lucide-react'

const groups = [
  { title: '资料库', icon: Files, items: [
    { name: '收件箱', icon: Inbox }, { name: '最近访问', icon: History }, { name: '星标', icon: Star },
  ] },
  { title: '团队空间', icon: Users, items: [
    { name: '归档', icon: Archive }, { name: '空间设置', icon: Settings },
  ] },
]

export function CollapsibleSidebar() {
  const id = useId()
  const [mini, setMini] = useState(false)
  const [closed, setClosed] = useState<string[]>([])
  const [current, setCurrent] = useState('收件箱')
  return <div className="w4a">
    <div className="w4a-workspace">
      <nav aria-label="工作区导航" data-mini={mini}>
        <button type="button" aria-label="迷你图标模式" aria-pressed={mini} title={mini ? '展开侧栏' : '收起侧栏'}
          onClick={() => setMini(!mini)}>
          <PanelLeft aria-hidden="true" />{!mini && '收起侧栏'}
        </button>
        {groups.map(({ title, icon: GroupIcon, items }, i) => {
          const open = !closed.includes(title)
          const Icon = mini ? GroupIcon : open ? ChevronDown : ChevronRight
          return <div key={title}>
            <button type="button" aria-label={title} title={title} aria-expanded={open} aria-controls={id + i}
              onClick={() => setClosed(open ? [...closed, title] : closed.filter(name => name !== title))}>
              <Icon aria-hidden="true" />{!mini && title}
            </button>
            <ul id={id + i} hidden={!open}>
              {items.map(({ name, icon: ItemIcon }) => <li key={name}>
                <button type="button" aria-label={name} title={name} aria-current={name === current ? 'page' : undefined}
                  onClick={() => setCurrent(name)}>
                  <ItemIcon aria-hidden="true" />{!mini && name}
                </button>
              </li>)}
            </ul>
          </div>
        })}
      </nav>
      <div className="w4a-page" aria-live="polite">
        <span>{groups.find(group => group.items.some(item => item.name === current))?.title}</span>
        <strong>{current}</strong>
      </div>
    </div>
  </div>
}

const services = [
  { name: '文件同步', tone: 'success', status: '在线', detail: '所有节点同步正常，队列已清空。' },
  { name: '全文检索', tone: 'warning', status: '降级', detail: '索引重建中，最近的文稿可能延迟显示。' },
  { name: '归档服务', tone: 'info', status: '维护', detail: '存储卷定期维护，归档任务将在维护后继续。' },
  { name: '邮件通知', tone: 'destructive', status: '故障', detail: '邮件网关连接中断，待发通知已保留。' },
]

export function StatusBadgeMatrix() {
  const panel = useId()
  const [service, setService] = useState(services[0])
  return <div className="w4a">
    <div className="w4a-services" role="group" aria-label="系统健康度">
      {services.map(item =>
        <button key={item.name} type="button" aria-label={item.name + " " + item.status} aria-pressed={item === service} aria-controls={panel}
          onClick={() => setService(item)}>
          <span>{item.name}</span>
          <span data-tone={item.tone}>{item.status}</span>
        </button>)}
    </div>
    <div className="w4a-detail" id={panel} role="status" aria-atomic="true">
      <strong>{service.name} · {service.status}</strong>
      <span>{service.detail}</span>
    </div>
  </div>
}
