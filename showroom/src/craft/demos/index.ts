import type { DemoMap } from '../types'
import { DEMOS_CAT1 } from './cat1-style'
import { DEMOS_CAT2 } from './cat2-light'
import { DEMOS_CAT3 } from './cat3-motion'
import { DEMOS_CAT4 } from './cat4-pointer'
import { DEMOS_CAT5 } from './cat5-scroll'
import { DEMOS_CAT6 } from './cat6-type'
import { DEMOS_CAT7 } from './cat7-layout'
import { DEMOS_CAT8 } from './cat8-ux'
import { DEMOS_CAT9 } from './cat9-ai'

/** 全部 100 个 Demo：key 与 catalog.ts 的 Term.id 一一对应 */
export const DEMOS: DemoMap = {
  ...DEMOS_CAT1, ...DEMOS_CAT2, ...DEMOS_CAT3, ...DEMOS_CAT4, ...DEMOS_CAT5,
  ...DEMOS_CAT6, ...DEMOS_CAT7, ...DEMOS_CAT8, ...DEMOS_CAT9
}
