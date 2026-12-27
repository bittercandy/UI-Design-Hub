import { useId, useReducer } from 'react'
import {
  Archive,
  ChevronRight,
  FileCode2,
  FileSpreadsheet,
  FileText,
  Folder,
  FolderOpen,
  HardDrive,
  LayoutGrid,
  List,
  Search,
  Star,
  Trash2
} from 'lucide-react'

export type FileViewMode = 'grid' | 'list'
export type FileKind = 'folder' | 'doc' | 'sheet' | 'code'
export type FileSortBy = 'name' | 'size' | 'updated'

export type DriveItem = {
  id: string
  parentId: string | null
  name: string
  kind: FileKind
  sizeKb: number
  updatedAt: string
  owner: string
  starred: boolean
}

export const INITIAL_FILES: DriveItem[] = [
  { id: 'dir-design', parentId: null, name: '设计资产库', kind: 'folder', sizeKb: 0, updatedAt: '2026-12-26', owner: '沈清禾', starred: true },
  { id: 'dir-specs', parentId: null, name: '产品需求文档', kind: 'folder', sizeKb: 0, updatedAt: '2026-12-25', owner: '林知夏', starred: false },
  { id: 'dir-archive', parentId: null, name: '历史归档', kind: 'folder', sizeKb: 0, updatedAt: '2026-12-10', owner: '周砚白', starred: false },
  { id: 'file-tokens', parentId: null, name: 'tokens-v4-release.json', kind: 'code', sizeKb: 148, updatedAt: '2026-12-26', owner: '顾明远', starred: true },
  { id: 'file-q4-kpi', parentId: null, name: 'Q4 交付效率核算表.xlsx', kind: 'sheet', sizeKb: 640, updatedAt: '2026-12-24', owner: '林知夏', starred: false },
  { id: 'file-a11y', parentId: null, name: '无障碍对比度验收报告.pdf', kind: 'doc', sizeKb: 1280, updatedAt: '2026-12-23', owner: '沈清禾', starred: false },
  { id: 'dir-presets', parentId: 'dir-design', name: '行业主题预设', kind: 'folder', sizeKb: 0, updatedAt: '2026-12-26', owner: '沈清禾', starred: false },
  { id: 'file-palette', parentId: 'dir-design', name: '语义色板规范说明.md', kind: 'doc', sizeKb: 92, updatedAt: '2026-12-25', owner: '沈清禾', starred: true },
  { id: 'file-grid', parentId: 'dir-presets', name: 'container-query-layout.css', kind: 'code', sizeKb: 36, updatedAt: '2026-12-26', owner: '周砚白', starred: false },
  { id: 'file-prd', parentId: 'dir-specs', name: 'AI 编排工作台 PRD v2.md', kind: 'doc', sizeKb: 215, updatedAt: '2026-12-25', owner: '顾明远', starred: false }
]

export type FileManagerState = {
  items: DriveItem[]
  currentFolderId: string | null
  view: FileViewMode
  sortBy: FileSortBy
  query: string
  selectedIds: string[]
  notice: string
}

export type FileManagerAction =
  | { type: 'navigate'; folderId: string | null }
  | { type: 'view'; value: FileViewMode }
  | { type: 'sort'; value: FileSortBy }
  | { type: 'query'; value: string }
  | { type: 'toggle-select'; id: string }
  | { type: 'select-all-visible'; ids: string[] }
  | { type: 'clear-selection' }
  | { type: 'toggle-star'; id: string }
  | { type: 'batch-star' }
  | { type: 'batch-archive' }
  | { type: 'batch-delete' }

export const initialFileManagerState: FileManagerState = {
  items: INITIAL_FILES,
  currentFolderId: null,
  view: 'grid',
  sortBy: 'name',
  query: '',
  selectedIds: [],
  notice: ''
}

export function formatFileSize(sizeKb: number, kind: FileKind) {
  if (kind === 'folder') return '文件夹'
  if (sizeKb >= 1024) return `${(sizeKb / 1024).toFixed(1)} MB`
  return `${sizeKb} KB`
}

export function getBreadcrumbs(items: DriveItem[], currentFolderId: string | null) {
  const trail: { id: string | null; name: string }[] = []
  let cursor = currentFolderId
  const seen = new Set<string>()
  while (cursor && !seen.has(cursor)) {
    seen.add(cursor)
    const folder = items.find(i => i.id === cursor)
    if (!folder) break
    trail.unshift({ id: folder.id, name: folder.name })
    cursor = folder.parentId
  }
  return [{ id: null, name: '团队云盘' }, ...trail]
}

export function getVisibleFiles(
  items: DriveItem[],
  currentFolderId: string | null,
  query: string,
  sortBy: FileSortBy
) {
  const q = query.trim().toLowerCase()
  const filtered = items.filter(item => {
    if (item.parentId !== currentFolderId) return false
    if (!q) return true
    return item.name.toLowerCase().includes(q) || item.owner.toLowerCase().includes(q)
  })
  return [...filtered].sort((a, b) => {
    if (a.kind === 'folder' && b.kind !== 'folder') return -1
    if (a.kind !== 'folder' && b.kind === 'folder') return 1
    if (sortBy === 'size') return b.sizeKb - a.sizeKb
    if (sortBy === 'updated') return b.updatedAt.localeCompare(a.updatedAt)
    return a.name.localeCompare(b.name, 'zh-CN')
  })
}

export function fileManagerReducer(s: FileManagerState, a: FileManagerAction): FileManagerState {
  switch (a.type) {
    case 'navigate': {
      const folder = a.folderId ? s.items.find(i => i.id === a.folderId) : null
      return {
        ...s,
        currentFolderId: a.folderId,
        selectedIds: [],
        notice: folder ? `已进入目录「${folder.name}」` : '已返回团队云盘根目录'
      }
    }
    case 'view':
      return s.view === a.value ? s : { ...s, view: a.value, notice: `已切换为${a.value === 'grid' ? '网格' : '列表'}视图` }
    case 'sort':
      return { ...s, sortBy: a.value }
    case 'query':
      return { ...s, query: a.value }
    case 'toggle-select': {
      const exists = s.selectedIds.includes(a.id)
      const selectedIds = exists ? s.selectedIds.filter(x => x !== a.id) : [...s.selectedIds, a.id]
      return { ...s, selectedIds }
    }
    case 'select-all-visible': {
      const allSelected = a.ids.length > 0 && a.ids.every(id => s.selectedIds.includes(id))
      return {
        ...s,
        selectedIds: allSelected ? [] : [...a.ids],
        notice: allSelected ? '已取消当前目录全选' : `已选中当前目录全部 ${a.ids.length} 个项目`
      }
    }
    case 'clear-selection':
      return { ...s, selectedIds: [], notice: '已清空所选文件' }
    case 'toggle-star': {
      const target = s.items.find(i => i.id === a.id)
      if (!target) return s
      const starred = !target.starred
      return {
        ...s,
        items: s.items.map(i => (i.id === a.id ? { ...i, starred } : i)),
        notice: starred ? `已收藏「${target.name}」` : `已取消收藏「${target.name}」`
      }
    }
    case 'batch-star': {
      if (s.selectedIds.length === 0) return s
      const idSet = new Set(s.selectedIds)
      return {
        ...s,
        items: s.items.map(i => (idSet.has(i.id) ? { ...i, starred: true } : i)),
        notice: `已将所选 ${s.selectedIds.length} 个项目标为星标`
      }
    }
    case 'batch-archive': {
      const movable = s.selectedIds.filter(id => id !== 'dir-archive')
      if (movable.length === 0) return s
      const idSet = new Set(movable)
      return {
        ...s,
        items: s.items.map(i => (idSet.has(i.id) ? { ...i, parentId: 'dir-archive' } : i)),
        selectedIds: [],
        notice: `已将 ${movable.length} 个项目移入「历史归档」`
      }
    }
    case 'batch-delete': {
      if (s.selectedIds.length === 0) return s
      const removed = new Set(s.selectedIds)
      let changed = true
      while (changed) {
        changed = false
        for (const item of s.items) {
          if (item.parentId && removed.has(item.parentId) && !removed.has(item.id)) {
            removed.add(item.id)
            changed = true
          }
        }
      }
      return {
        ...s,
        items: s.items.filter(i => !removed.has(i.id)),
        selectedIds: [],
        notice: `已删除 ${s.selectedIds.length} 个所选项目`
      }
    }
  }
}

function renderKindIcon(kind: FileKind) {
  switch (kind) {
    case 'folder':
      return <Folder aria-hidden className="size-5 shrink-0 text-primary" />
    case 'code':
      return <FileCode2 aria-hidden className="size-5 shrink-0 text-info" />
    case 'sheet':
      return <FileSpreadsheet aria-hidden className="size-5 shrink-0 text-success" />
    case 'doc':
      return <FileText aria-hidden className="size-5 shrink-0 text-muted-foreground" />
  }
}

const FOCUS = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'
const HEADING = { fontFamily: 'var(--typo-heading)', fontWeight: 'var(--typo-weight-heading)', letterSpacing: 'var(--typo-tracking-heading)' }

export function FileManagerBrowser({ defaultState = initialFileManagerState }: { defaultState?: FileManagerState }) {
  const id = useId()
  const [s, dispatch] = useReducer(fileManagerReducer, defaultState)
  const breadcrumbs = getBreadcrumbs(s.items, s.currentFolderId)
  const visible = getVisibleFiles(s.items, s.currentFolderId, s.query, s.sortBy)
  const visibleIds = visible.map(item => item.id)
  const allVisibleSelected = visibleIds.length > 0 && visibleIds.every(itemId => s.selectedIds.includes(itemId))
  const selectedTotalKb = s.items
    .filter(item => s.selectedIds.includes(item.id))
    .reduce((acc, item) => acc + item.sizeKb, 0)

  return (
    <section aria-labelledby={`${id}-title`} className="@container bg-background text-foreground">
      <div className="px-5 py-8 @3xl:px-8 @3xl:py-10">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-5">
          <div>
            <h2 id={`${id}-title`} className="flex items-center gap-2 text-2xl" style={HEADING}>
              <HardDrive aria-hidden className="size-icon shrink-0 text-primary" />
              云盘文件管理浏览器
            </h2>
            <p role="status" className="mt-1 min-h-5 text-sm text-muted-foreground">
              {s.notice || `当前目录共 ${visible.length} 项，可双击或点击文件夹钻取并多选批量管理。`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-44">
              <label htmlFor={`${id}-file-search`} className="sr-only">搜索当前目录文件</label>
              <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <input
                id={`${id}-file-search`}
                type="search"
                value={s.query}
                onChange={e => dispatch({ type: 'query', value: e.target.value })}
                placeholder="筛选文件名或上传者"
                className={`h-control-md w-full rounded-md border border-input bg-background pr-3 pl-9 text-sm text-foreground placeholder:text-muted-foreground max-md:min-h-touch ${FOCUS}`}
              />
            </div>

            <div className="inline-flex items-center gap-1.5">
              <label htmlFor={`${id}-sort`} className="sr-only">文件排序方式</label>
              <select
                id={`${id}-sort`}
                value={s.sortBy}
                onChange={e => dispatch({ type: 'sort', value: e.target.value as FileSortBy })}
                className={`h-control-md cursor-pointer rounded-md border border-input bg-background px-3 text-xs text-foreground max-md:min-h-touch ${FOCUS}`}
              >
                <option value="name">按名称排序</option>
                <option value="updated">按更新时间</option>
                <option value="size">按文件体积</option>
              </select>
            </div>

            <fieldset>
              <legend className="sr-only">切换文件视图</legend>
              <div className="inline-flex rounded-md border border-border bg-surface-sunken p-0.5">
                {([
                  ['grid', '网格视图', LayoutGrid],
                  ['list', '列表视图', List]
                ] as const).map(([val, label, Icon]) => (
                  <label
                    key={val}
                    className={`inline-flex h-control-sm cursor-pointer items-center gap-1 rounded-sm px-2.5 text-xs font-strong transition-colors focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ring motion-reduce:transition-none max-md:min-h-touch ${
                      s.view === val
                        ? 'bg-primary text-primary-foreground'
                        : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
                    }`}
                  >
                    <input
                      type="radio"
                      name={`${id}-view`}
                      value={val}
                      checked={s.view === val}
                      onChange={() => dispatch({ type: 'view', value: val })}
                      className="sr-only"
                    />
                    <Icon aria-hidden className="size-3.5" />
                    {label}
                  </label>
                ))}
              </div>
            </fieldset>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <nav aria-label="文件路径面包屑">
            <ol className="flex flex-wrap items-center gap-1 text-sm">
              {breadcrumbs.map((crumb, idx) => {
                const isLast = idx === breadcrumbs.length - 1
                return (
                  <li key={crumb.id ?? 'root'} className="inline-flex items-center gap-1">
                    {idx > 0 && <ChevronRight aria-hidden className="size-4 text-muted-foreground" />}
                    <button
                      type="button"
                      aria-current={isLast ? 'page' : undefined}
                      onClick={() => dispatch({ type: 'navigate', folderId: crumb.id })}
                      className={`inline-flex h-control-sm cursor-pointer items-center rounded-md px-2 text-sm transition-colors motion-reduce:transition-none max-md:min-h-touch ${
                        isLast
                          ? 'bg-secondary font-strong text-secondary-foreground'
                          : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
                      } ${FOCUS}`}
                    >
                      {crumb.name}
                    </button>
                  </li>
                )
              })}
            </ol>
          </nav>

          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-strong text-foreground">
            <input
              type="checkbox"
              checked={allVisibleSelected}
              onChange={() => dispatch({ type: 'select-all-visible', ids: visibleIds })}
              className={`size-4 cursor-pointer accent-primary ${FOCUS}`}
            />
            全选当前目录（{visible.length}）
          </label>
        </div>

        <div
          role="region"
          aria-label="多选批量操作栏"
          data-batch-bar={s.selectedIds.length > 0 ? 'open' : 'closed'}
          hidden={s.selectedIds.length === 0}
          className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border-(length:--surface-border-width) border-primary bg-surface-sunken px-4 py-3"
        >
          <p className="text-sm font-strong text-foreground">
            已选择 <span className="font-numeric tabular-nums">{s.selectedIds.length}</span> 项
            <span className="ml-2 font-numeric text-xs font-normal text-muted-foreground tabular-nums">
              （文件合计 {selectedTotalKb >= 1024 ? `${(selectedTotalKb / 1024).toFixed(1)} MB` : `${selectedTotalKb} KB`}）
            </span>
          </p>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => dispatch({ type: 'batch-star' })}
              className={`inline-flex h-control-sm cursor-pointer items-center gap-1 rounded-md border border-input bg-background px-3 text-xs font-strong text-foreground transition-colors hover:bg-accent hover:text-accent-foreground motion-reduce:transition-none max-md:min-h-touch ${FOCUS}`}
            >
              <Star aria-hidden className="size-3.5" />
              批量星标
            </button>
            <button
              type="button"
              onClick={() => dispatch({ type: 'batch-archive' })}
              className={`inline-flex h-control-sm cursor-pointer items-center gap-1 rounded-md border border-input bg-background px-3 text-xs font-strong text-foreground transition-colors hover:bg-accent hover:text-accent-foreground motion-reduce:transition-none max-md:min-h-touch ${FOCUS}`}
            >
              <Archive aria-hidden className="size-3.5" />
              移至归档
            </button>
            <button
              type="button"
              onClick={() => dispatch({ type: 'batch-delete' })}
              className={`inline-flex h-control-sm cursor-pointer items-center gap-1 rounded-md bg-destructive px-3 text-xs font-strong text-destructive-foreground transition-colors hover:bg-destructive/88 motion-reduce:transition-none max-md:min-h-touch ${FOCUS}`}
            >
              <Trash2 aria-hidden className="size-3.5" />
              批量删除
            </button>
            <button
              type="button"
              onClick={() => dispatch({ type: 'clear-selection' })}
              className={`inline-flex h-control-sm cursor-pointer items-center rounded-md px-2.5 text-xs text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground motion-reduce:transition-none max-md:min-h-touch ${FOCUS}`}
            >
              取消选择
            </button>
          </div>
        </div>

        {visible.length === 0 ? (
          <div className="mt-5 rounded-xl border-(length:--surface-border-width) border-border bg-surface-sunken p-10 text-center">
            <FolderOpen aria-hidden className="mx-auto size-8 text-muted-foreground" />
            <p className="mt-2 text-sm font-strong text-foreground">当前目录为空或无匹配文件</p>
            <p className="mt-1 text-xs text-muted-foreground">可通过顶部面包屑返回上级目录，或清空筛选关键词。</p>
          </div>
        ) : s.view === 'grid' ? (
          <ul
            data-file-view="grid"
            aria-label="文件网格视图"
            className="mt-5 grid grid-cols-1 gap-4 @xl:grid-cols-2 @3xl:grid-cols-3 @5xl:grid-cols-4"
          >
            {visible.map(item => {
              const checked = s.selectedIds.includes(item.id)
              return (
                <li
                  key={item.id}
                  data-file-id={item.id}
                  className={`flex flex-col justify-between rounded-xl border-(length:--surface-border-width) bg-card p-4 text-card-foreground transition-colors motion-reduce:transition-none ${
                    checked ? 'border-primary' : 'border-border'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-muted-foreground">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => dispatch({ type: 'toggle-select', id: item.id })}
                        className={`size-4 cursor-pointer accent-primary ${FOCUS}`}
                      />
                      <span className="sr-only">选择 {item.name}</span>
                    </label>
                    <button
                      type="button"
                      aria-pressed={item.starred}
                      onClick={() => dispatch({ type: 'toggle-star', id: item.id })}
                      className={`inline-flex h-control-sm cursor-pointer items-center gap-1 rounded-sm px-2 text-xs transition-colors hover:bg-accent hover:text-accent-foreground motion-reduce:transition-none max-md:min-h-touch ${
                        item.starred ? 'text-warning' : 'text-muted-foreground'
                      } ${FOCUS}`}
                    >
                      <Star aria-hidden className="size-3.5" />
                      <span className="sr-only">{item.starred ? `取消收藏 ${item.name}` : `收藏 ${item.name}`}</span>
                    </button>
                  </div>

                  <div className="mt-3">
                    <div className="flex items-center gap-2.5">
                      {renderKindIcon(item.kind)}
                      {item.kind === 'folder' ? (
                        <button
                          type="button"
                          onClick={() => dispatch({ type: 'navigate', folderId: item.id })}
                          className={`truncate text-left text-sm font-strong text-foreground hover:underline ${FOCUS}`}
                        >
                          {item.name}
                        </button>
                      ) : (
                        <span className="truncate text-sm font-strong text-foreground">{item.name}</span>
                      )}
                    </div>
                    <div className="mt-3 flex items-center justify-between gap-2 text-xs text-muted-foreground">
                      <span>{item.owner}</span>
                      <span className="font-numeric tabular-nums">{formatFileSize(item.sizeKb, item.kind)}</span>
                    </div>
                  </div>
                </li>
              )
            })}
          </ul>
        ) : (
          <div data-file-view="list" className="mt-5 overflow-x-auto rounded-xl border-(length:--surface-border-width) border-border bg-card text-card-foreground">
            <table className="w-full border-collapse text-left text-sm">
              <caption className="sr-only">云盘文件列表视图</caption>
              <thead>
                <tr className="border-b border-border text-xs text-muted-foreground">
                  <th scope="col" className="w-12 px-4 py-3 font-strong">选择</th>
                  <th scope="col" className="px-3 py-3 font-strong">名称</th>
                  <th scope="col" className="px-3 py-3 font-strong">负责人</th>
                  <th scope="col" className="px-3 py-3 font-strong">更新日期</th>
                  <th scope="col" className="px-3 py-3 text-right font-strong">大小</th>
                  <th scope="col" className="px-4 py-3 text-right font-strong">收藏</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {visible.map(item => {
                  const checked = s.selectedIds.includes(item.id)
                  return (
                    <tr key={item.id} data-file-id={item.id} className={checked ? 'bg-surface-sunken' : undefined}>
                      <td className="px-4 py-3">
                        <label className="inline-flex cursor-pointer items-center">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => dispatch({ type: 'toggle-select', id: item.id })}
                            className={`size-4 cursor-pointer accent-primary ${FOCUS}`}
                          />
                          <span className="sr-only">选择 {item.name}</span>
                        </label>
                      </td>
                      <th scope="row" className="px-3 py-3 font-strong text-foreground">
                        <div className="flex items-center gap-2">
                          {renderKindIcon(item.kind)}
                          {item.kind === 'folder' ? (
                            <button
                              type="button"
                              onClick={() => dispatch({ type: 'navigate', folderId: item.id })}
                              className={`cursor-pointer text-left hover:underline ${FOCUS}`}
                            >
                              {item.name}
                            </button>
                          ) : (
                            <span>{item.name}</span>
                          )}
                        </div>
                      </th>
                      <td className="px-3 py-3 text-muted-foreground">{item.owner}</td>
                      <td className="px-3 py-3 font-numeric text-muted-foreground tabular-nums">{item.updatedAt}</td>
                      <td className="px-3 py-3 text-right font-numeric text-muted-foreground tabular-nums">
                        {formatFileSize(item.sizeKb, item.kind)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          aria-pressed={item.starred}
                          onClick={() => dispatch({ type: 'toggle-star', id: item.id })}
                          className={`inline-flex h-control-sm cursor-pointer items-center gap-1 rounded-sm px-2 text-xs font-strong transition-colors hover:bg-accent hover:text-accent-foreground motion-reduce:transition-none max-md:min-h-touch ${
                            item.starred ? 'text-warning' : 'text-muted-foreground'
                          } ${FOCUS}`}
                        >
                          <Star aria-hidden className="size-3.5" />
                          {item.starred ? '已星标' : '星标'}
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  )
}
