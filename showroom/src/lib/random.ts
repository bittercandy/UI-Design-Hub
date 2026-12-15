import type { Catalog, Dims, Mode } from './catalog'
import { catalog } from './catalog'
import { dimDiff } from './distance'
import { validCombos } from './rules'

export type Rng = () => number

/** mulberry32：确定性伪随机，同种子同序列 */
export function mulberry32(seed: number): Rng {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export const newSeed = () => Math.floor(Math.random() * 2 ** 31)

export function shuffle<T>(items: readonly T[], rng: Rng): T[] {
  const out = [...items]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

export function randomCombo(modes: readonly Mode[], rng: Rng, cat: Catalog = catalog, exclude?: Dims): Dims {
  const pool = validCombos(modes, cat).filter(d => !exclude || dimDiff(d, exclude).length > 0)
  return pool[Math.floor(rng() * pool.length)]
}

/** 从有效组合中抽 n 套，两两至少 minDiff 个维度不同（区分度门槛） */
export function sampleDistinct(n: number, modes: readonly Mode[], rng: Rng, cat: Catalog = catalog, minDiff = 2): Dims[] {
  const picked: Dims[] = []
  for (const combo of shuffle(validCombos(modes, cat), rng)) {
    if (picked.every(p => dimDiff(p, combo).length >= minDiff)) picked.push(combo)
    if (picked.length === n) break
  }
  return picked
}
