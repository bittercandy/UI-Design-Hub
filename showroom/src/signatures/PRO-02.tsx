import { useState } from 'react'
import {
  Box, CheckCircle2, CircleDashed, Copy, Eye, EyeOff, GitBranch, KeyRound, LoaderCircle,
  Play, Plus, RotateCcw, Rocket, Terminal, Trash2, XCircle
} from 'lucide-react'
import { Badge, type Tone } from '../components/ui/badge'
import { Button } from '../components/ui/button'
import { Switch } from '../components/ui/form'
import { cn } from '../lib/cn'

type StageState = 'passed' | 'failed' | 'running' | 'queued'
interface Stage { id: string; name: string; dur: string; state: StageState; log: string[] }

const STAGES: Stage[] = [
  { id: 'checkout', name: 'checkout', dur: '4s', state: 'passed', log: ['$ git fetch --depth=1 origin main', 'HEAD is now at 9c1e4b2 feat(api): paginate /v2/projects', 'checkout completed in 3.8s'] },
  { id: 'install', name: 'install', dur: '38s', state: 'passed', log: ['$ pnpm install --frozen-lockfile', 'Lockfile is up to date, resolution step is skipped', 'Packages: +1124', 'Done in 37.6s using pnpm v10.4.1'] },
  { id: 'test', name: 'test', dur: '1m 12s', state: 'passed', log: ['$ pnpm vitest run --coverage', ' ✓ api/projects.test.ts (42 tests) 812ms', ' ✓ api/keys.test.ts (18 tests) 304ms', ' Test Files  27 passed (27)', ' Coverage    91.4% lines'] },
  { id: 'build', name: 'build', dur: '2m 03s', state: 'running', log: ['$ docker buildx build --platform linux/amd64 -t registry.internal/api:9c1e4b2 .', ' => [builder 4/7] RUN pnpm build', ' => [runtime 2/3] COPY --from=builder /app/dist ./dist', ' => exporting layers …'] },
  { id: 'deploy', name: 'deploy:prod', dur: '—', state: 'queued', log: ['waiting for build to finish', 'requires manual approval from @release-managers'] }
]

const ENDPOINTS = [
  { m: 'GET', path: '/v2/projects', p95: '42ms', rpm: '18.2k' },
  { m: 'POST', path: '/v2/deploy', p95: '184ms', rpm: '312' },
  { m: 'GET', path: '/v2/keys/:id', p95: '21ms', rpm: '2.4k' },
  { m: 'DELETE', path: '/v2/keys/:id', p95: '33ms', rpm: '18' }
]

interface ApiKey { id: string; name: string; prefix: string; secret: string; scope: string; last: string; revoked: boolean }
const KEYS: ApiKey[] = [
  { id: 'k1', name: 'ci-runner-prod', prefix: 'sk_live_', secret: 'Q7m2aX9pLk4R', scope: 'deploy:write', last: '3 分钟前', revoked: false },
  { id: 'k2', name: 'grafana-readonly', prefix: 'sk_live_', secret: 'Vd8Tn1Zc6Yq0', scope: 'metrics:read', last: '1 小时前', revoked: false },
  { id: 'k3', name: 'legacy-webhook', prefix: 'sk_test_', secret: 'Hb3Rw5Ue2Jo9', scope: 'hooks:write', last: '41 天前', revoked: false }
]

const ENVS = [
  { key: 'DATABASE_POOL_SIZE', value: '40', prod: true, stg: true },
  { key: 'FEATURE_EDGE_CACHE', value: 'true', prod: false, stg: true },
  { key: 'RATE_LIMIT_RPM', value: '1200', prod: true, stg: true },
  { key: 'OTEL_EXPORTER_ENDPOINT', value: 'otel.internal:4317', prod: true, stg: false }
]

const stateIcon: Record<StageState, typeof CheckCircle2> = { passed: CheckCircle2, failed: XCircle, running: LoaderCircle, queued: CircleDashed }
const stateColor: Record<StageState, string> = { passed: 'text-success', failed: 'text-destructive', running: 'text-primary', queued: 'text-muted-foreground' }
const methodTone: Record<string, Tone> = { GET: 'info', POST: 'success', DELETE: 'destructive' }

export default function GraphiteDevOpsConsole() {
  const [stages, setStages] = useState(STAGES)
  const [sel, setSel] = useState('build')
  const [keys, setKeys] = useState(KEYS)
  const [shown, setShown] = useState<string | null>(null)
  const [copied, setCopied] = useState<string | null>(null)
  const [envs, setEnvs] = useState(ENVS)
  const stage = stages.find(s => s.id === sel) ?? stages[0]

  const rerun = () => setStages(ss => ss.map(s => {
    if (s.id === 'build') return { ...s, state: 'passed', dur: '2m 11s', log: [...s.log, ' => pushing registry.internal/api:9c1e4b2 done', 'build completed in 131.2s'] }
    if (s.id === 'deploy') return { ...s, state: 'running', log: ['$ kubectl rollout restart deploy/api -n prod', 'deployment.apps/api restarted', 'Waiting for rollout: 2 of 6 updated replicas are available…'] }
    return s
  }))

  return (
    <div className="mx-auto w-full max-w-[1680px] bg-background p-4 text-foreground lg:p-6">
      <header className="mb-5 flex flex-wrap items-center gap-3 border-b border-border pb-4">
        <Terminal className="size-5 text-primary" aria-hidden />
        <h1 className="font-mono text-lg font-strong">graphite / api-gateway</h1>
        <Badge tone="outline" className="font-mono"><GitBranch className="size-3" aria-hidden />main · 9c1e4b2</Badge>
        <div className="ml-auto flex gap-2">
          <Button variant="outline" size="sm" onClick={rerun}><RotateCcw className="size-4" aria-hidden />重新运行</Button>
          <Button size="sm" disabled={stages[3].state !== 'passed'}><Rocket className="size-4" aria-hidden />发布到 prod</Button>
        </div>
      </header>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <section className="sr-card min-w-0 overflow-hidden" aria-label="CI/CD 流水线">
          <div className="flex items-center justify-between border-b border-border px-4 py-3">
            <h2 className="font-mono text-sm font-strong">pipeline #run-2841</h2>
            <span className="font-mono text-xs text-muted-foreground">triggered by push · 6 分钟前</span>
          </div>
          <ol className="flex overflow-x-auto border-b border-border">
            {stages.map((s, i) => {
              const Icon = stateIcon[s.state]
              return (
                <li key={s.id} className="flex min-w-32 flex-1 items-center">
                  <button type="button" onClick={() => setSel(s.id)} aria-pressed={sel === s.id}
                    className={cn('flex w-full flex-col gap-1 border-b-2 px-4 py-3 text-left', sel === s.id ? 'border-primary bg-primary/6' : 'border-transparent hover:bg-muted')}>
                    <span className="flex items-center gap-1.5 font-mono text-sm">
                      <Icon className={cn('size-4', stateColor[s.state])} aria-hidden />{s.name}
                    </span>
                    <span className="sr-num text-xs text-muted-foreground">{s.dur}</span>
                  </button>
                  {i < stages.length - 1 && <span className="h-px w-3 shrink-0 bg-border" aria-hidden />}
                </li>
              )
            })}
          </ol>
          <pre className="sr-well m-4 overflow-x-auto p-4 font-mono text-xs leading-relaxed" aria-live="polite">
            {stage.log.map((l, i) => (
              <div key={i} className="flex gap-4">
                <span className="w-6 shrink-0 select-none text-right text-muted-foreground">{i + 1}</span>
                <span className={cn(l.startsWith('$') && 'text-primary', l.includes('✓') && 'text-success')}>{l}</span>
              </div>
            ))}
          </pre>
          <div className="grid border-t border-border sm:grid-cols-4">
            {ENDPOINTS.map(e => (
              <div key={e.m + e.path} className="border-b border-border p-3 sm:border-b-0 sm:border-r last:border-r-0">
                <div className="flex items-center gap-2"><Badge tone={methodTone[e.m]} subtle className="font-mono">{e.m}</Badge></div>
                <div className="mt-1 truncate font-mono text-xs">{e.path}</div>
                <div className="mt-1 flex justify-between sr-num text-xs text-muted-foreground"><span>p95 {e.p95}</span><span>{e.rpm} rpm</span></div>
              </div>
            ))}
          </div>
        </section>

        <div className="flex min-w-0 flex-col gap-5">
          <section className="sr-card" aria-label="API 密钥">
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <h2 className="flex items-center gap-2 font-mono text-sm font-strong"><KeyRound className="size-4" aria-hidden />API keys</h2>
              <Button size="sm" variant="ghost" onClick={() => setKeys(k => [...k, { id: `k${k.length + 1}`, name: `service-${k.length + 1}`, prefix: 'sk_live_', secret: 'Ne4Gs7Lp1Wx3', scope: 'projects:read', last: '从未使用', revoked: false }])}>
                <Plus className="size-4" aria-hidden />新建
              </Button>
            </div>
            <ul>
              {keys.map(k => (
                <li key={k.id} className={cn('flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-border px-4 py-2.5 last:border-b-0', k.revoked && 'opacity-50')}>
                  <div className="min-w-0 flex-1">
                    <div className="font-mono text-sm">{k.name}</div>
                    <div className="font-mono text-xs text-muted-foreground">
                      {k.prefix}{shown === k.id ? k.secret : '••••••••' + k.secret.slice(-4)} · {k.scope} · {k.last}
                    </div>
                  </div>
                  {k.revoked ? <Badge tone="outline">已吊销</Badge> : (
                    <div className="flex">
                      <Button size="icon" variant="ghost" aria-label="显示密钥" onClick={() => setShown(shown === k.id ? null : k.id)}>
                        {shown === k.id ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
                      </Button>
                      <Button size="icon" variant="ghost" aria-label="复制密钥" onClick={() => { setCopied(k.id); setTimeout(() => setCopied(null), 1200) }}>
                        {copied === k.id ? <CheckCircle2 className="size-4 text-success" aria-hidden /> : <Copy className="size-4" aria-hidden />}
                      </Button>
                      <Button size="icon" variant="ghost" aria-label="吊销密钥" onClick={() => setKeys(ks => ks.map(x => (x.id === k.id ? { ...x, revoked: true } : x)))}>
                        <Trash2 className="size-4 text-destructive" aria-hidden />
                      </Button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </section>

          <section className="sr-card" aria-label="环境变量">
            <div className="flex items-center gap-2 border-b border-border px-4 py-3">
              <Box className="size-4" aria-hidden /><h2 className="font-mono text-sm font-strong">environment</h2>
              <span className="ml-auto font-mono text-xs text-muted-foreground">prod / staging</span>
            </div>
            <table className="w-full text-sm">
              <tbody>
                {envs.map((e, i) => (
                  <tr key={e.key} className="border-b border-border last:border-b-0">
                    <td className="px-4 py-2">
                      <div className="font-mono text-xs font-strong">{e.key}</div>
                      <div className="font-mono text-xs text-muted-foreground">{e.value}</div>
                    </td>
                    <td className="px-2 py-2"><Switch label="prod" checked={e.prod} onChange={v => setEnvs(es => es.map((x, j) => (j === i ? { ...x, prod: v } : x)))} /></td>
                    <td className="px-4 py-2"><Switch label="stg" checked={e.stg} onChange={v => setEnvs(es => es.map((x, j) => (j === i ? { ...x, stg: v } : x)))} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="flex items-center gap-2 border-t border-border px-4 py-2 text-xs text-muted-foreground">
              <Play className="size-3.5" aria-hidden />变更将在下一次部署时生效
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}
