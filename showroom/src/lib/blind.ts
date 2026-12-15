import { AXES, type Look, type Mode } from './catalog'
import { mulberry32, shuffle } from './random'

export const BLIND_TAGS = ['太冷', '太挤', '有质感', 'AI 味重', '像政府网站', '耐看', '太花', '字太小', '高级感', '读着舒服'] as const
export const FINAL_SIZE = 3

export interface Candidate { key: string; label: string; look: Look }
export interface Rating { score: number; tags: string[] }
export interface Round { index: number; active: string[]; ratings: Record<string, Rating> }
export type Stage = 'rating' | 'final' | 'reveal'

export interface BlindSession {
  version: 1
  seed: number
  createdAt: string
  source: 'scene' | 'all' | 'random'
  note: string
  mode: Mode
  candidates: Candidate[]
  rounds: Round[]
  stage: Stage
  finalChoice?: string
}

const letter = (i: number) => String.fromCharCode(65 + (i % 26)) + (i >= 26 ? String(Math.floor(i / 26)) : '')

export function createSession(input: {
  looks: Look[]; seed: number; source: BlindSession['source']; note: string; mode: Mode; now?: string
}): BlindSession {
  if (input.looks.length < 2) throw new Error('盲选至少需要 2 套候选')
  const order = shuffle(input.looks, mulberry32(input.seed))
  const candidates = order.map((look, i) => ({
    key: AXES.map(k => look.dims[k]).join('.') + '#' + i,
    label: '方案 ' + letter(i),
    look
  }))
  const active = candidates.map(c => c.key)
  return {
    version: 1, seed: input.seed, createdAt: input.now ?? new Date().toISOString(), source: input.source,
    note: input.note, mode: input.mode, candidates,
    rounds: [{ index: 1, active, ratings: {} }],
    stage: active.length <= FINAL_SIZE ? 'final' : 'rating'
  }
}

export const currentRound = (s: BlindSession) => s.rounds[s.rounds.length - 1]

export function rate(s: BlindSession, key: string, score: number, tags?: string[]): BlindSession {
  if (s.stage === 'reveal') return s
  const round = currentRound(s)
  if (!round.active.includes(key)) throw new Error('候选不在当前轮次：' + key)
  const clamped = Math.min(5, Math.max(1, Math.round(score)))
  const prev = round.ratings[key]
  const rating = { score: clamped, tags: tags ?? prev?.tags ?? [] }
  return { ...s, rounds: [...s.rounds.slice(0, -1), { ...round, ratings: { ...round.ratings, [key]: rating } }] }
}

export function toggleTag(s: BlindSession, key: string, tag: string): BlindSession {
  const round = currentRound(s)
  const prev = round.ratings[key]
  const tags = prev?.tags.includes(tag) ? prev.tags.filter(t => t !== tag) : [...(prev?.tags ?? []), tag]
  return { ...s, rounds: [...s.rounds.slice(0, -1), { ...round, ratings: { ...round.ratings, [key]: { score: prev?.score ?? 0, tags } } }] }
}

export const isRated = (r: Rating | undefined) => !!r && r.score >= 1 && r.score <= 5

export function canAdvance(s: BlindSession) {
  const round = currentRound(s)
  return s.stage !== 'reveal' && round.active.every(k => isRated(round.ratings[k]))
}

const totalScore = (s: BlindSession, key: string) =>
  s.rounds.reduce((sum, r) => sum + (r.ratings[key]?.score ?? 0), 0)

/** 当前轮排序：本轮分 → 累计分 → 方案序号（完全确定） */
export function rankActive(s: BlindSession): string[] {
  const round = currentRound(s)
  const order = new Map(s.candidates.map((c, i) => [c.key, i]))
  return [...round.active].sort((a, b) =>
    (round.ratings[b]?.score ?? 0) - (round.ratings[a]?.score ?? 0) ||
    totalScore(s, b) - totalScore(s, a) ||
    order.get(a)! - order.get(b)!)
}

/** 淘汰后半段：保留 max(3, ceil(n/2))；剩 3 套进入终选；终选评分后揭晓 */
export function advance(s: BlindSession): BlindSession {
  if (!canAdvance(s)) return s
  const ranked = rankActive(s)
  if (s.stage === 'final') return { ...s, stage: 'reveal', finalChoice: s.finalChoice ?? ranked[0] }
  const keep = Math.max(FINAL_SIZE, Math.ceil(ranked.length / 2))
  const active = ranked.slice(0, keep)
  const next: Round = { index: s.rounds.length + 1, active, ratings: {} }
  return { ...s, rounds: [...s.rounds, next], stage: active.length <= FINAL_SIZE ? 'final' : 'rating' }
}

/** 终选阶段直接指定最终方案并揭晓 */
export function choose(s: BlindSession, key: string): BlindSession {
  if (s.stage !== 'final' || !currentRound(s).active.includes(key)) return s
  return { ...s, stage: 'reveal', finalChoice: key }
}

export interface ResultRow {
  candidate: Candidate
  scores: (number | null)[]
  total: number
  average: number
  survivedRounds: number
  tags: Record<string, number>
  final: boolean
}

export function results(s: BlindSession): ResultRow[] {
  const rows = s.candidates.map(candidate => {
    const scores = s.rounds.map(r => r.active.includes(candidate.key) ? r.ratings[candidate.key]?.score ?? null : null)
    const rated = scores.filter((v): v is number => v != null)
    const tags: Record<string, number> = {}
    for (const r of s.rounds) for (const t of r.ratings[candidate.key]?.tags ?? []) tags[t] = (tags[t] ?? 0) + 1
    return {
      candidate, scores, total: rated.reduce((a, b) => a + b, 0),
      average: rated.length ? rated.reduce((a, b) => a + b, 0) / rated.length : 0,
      survivedRounds: s.rounds.filter(r => r.active.includes(candidate.key)).length,
      tags, final: s.finalChoice === candidate.key
    }
  })
  return rows.sort((a, b) => Number(b.final) - Number(a.final) || b.survivedRounds - a.survivedRounds ||
    b.average - a.average || a.candidate.label.localeCompare(b.candidate.label))
}

export function shortlist(s: BlindSession, exportedAt = new Date().toISOString()) {
  const rows = results(s)
  return {
    kind: 'ui-design-hub/shortlist',
    version: 1,
    createdAt: s.createdAt,
    exportedAt,
    seed: s.seed,
    pool: { source: s.source, note: s.note, size: s.candidates.length },
    mode: s.mode,
    finalChoice: rows.find(r => r.final)?.candidate.look ?? null,
    finalists: rows.filter(r => r.survivedRounds === s.rounds.length).map(r => ({
      label: r.candidate.label, preset: r.candidate.look.base, dims: r.candidate.look.dims, average: r.average
    })),
    rounds: s.rounds.map(r => ({
      index: r.index,
      scores: r.active.map(k => {
        const c = s.candidates.find(x => x.key === k)!
        return { label: c.label, dims: c.look.dims, score: r.ratings[k]?.score ?? null, tags: r.ratings[k]?.tags ?? [] }
      })
    })),
    candidates: rows.map(r => ({
      label: r.candidate.label, basePreset: r.candidate.look.base, dims: r.candidate.look.dims,
      scores: r.scores, total: r.total, average: Number(r.average.toFixed(2)), tags: r.tags
    }))
  }
}
