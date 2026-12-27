import { useId, useState } from 'react'
import { RotateCcw } from 'lucide-react'
import './popular-ai-model-selector.css'

type Ability = { score: number; text: string }
export type Model = { id: string; name: string; note: string; speed: Ability; reasoning: Ability; context: Ability }

export const MODELS: Model[] = [
  { id: 'skiff', name: '轻舟', note: '改错字、起标题、快速问答', speed: { score: 96, text: '每秒约 210 字' }, reasoning: { score: 46, text: '适合一步能答的问题' }, context: { score: 30, text: '约 5 万字' } },
  { id: 'coast', name: '近海', note: '写稿、改稿、整理采访', speed: { score: 72, text: '每秒约 120 字' }, reasoning: { score: 76, text: '能拆解多步任务' }, context: { score: 64, text: '约 20 万字' } },
  { id: 'abyss', name: '深潜', note: '核对长文、推敲复杂论证', speed: { score: 30, text: '每秒约 40 字' }, reasoning: { score: 97, text: '会反复验证再回答' }, context: { score: 92, text: '约 80 万字' } }
]
export const RECOMMENDED = 'coast'
export const ABILITIES = [{ id: 'speed', name: '速度' }, { id: 'reasoning', name: '推理' }, { id: 'context', name: '上下文' }] as const

/** 与推荐款相比的文字说明；对照线只是视觉提示，读屏通过这句话得到同样的信息。 */
export function compareText(score: number, base: number) {
  if (score === base) return '与推荐款持平'
  return score > base ? '高于推荐款' : '低于推荐款'
}

export function AbilityBar({ name, ability, base }: { name: string; ability: Ability; base: number }) {
  const uid = useId()
  return (
    <div>
      <p className="flex justify-between gap-3 text-sm"><span id={`${uid}-name`}>{name}</span><span className="text-muted-foreground">{ability.text}</span></p>
      <div className="relative mt-2">
        <div
          role="meter"
          aria-labelledby={`${uid}-name`}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={ability.score}
          aria-valuetext={`${ability.text}，${compareText(ability.score, base)}`}
          className="pms-track"
        >
          <span className="pms-fill" style={{ translate: `${ability.score - 100}% 0` }} />
        </div>
        <span aria-hidden className="pms-mark" style={{ left: `${base}%` }} />
      </div>
    </div>
  )
}

/** 原生单选组：方向键直接切换，下方能力条随之伸缩。 */
export function PopularAiModelSelectorDemo({ initialModel = RECOMMENDED }: { initialModel?: string }) {
  const uid = useId()
  const [modelId, setModelId] = useState(initialModel)
  const model = MODELS.find(({ id }) => id === modelId)!
  const recommended = MODELS.find(({ id }) => id === RECOMMENDED)!
  const atBase = modelId === RECOMMENDED

  return (
    <div className="grid grid-cols-1 gap-5 rounded-lg border border-border bg-card p-5 text-card-foreground">
      <fieldset>
        <legend className="font-heading text-lg">这次对话用哪个模型</legend>
        <div className="mt-3 grid gap-2">
          {MODELS.map(({ id, name, note }) => (
            <label key={id} className={`flex min-h-touch cursor-pointer items-center gap-3 rounded-md border px-3 py-2 outline-offset-2 outline-ring has-focus-visible:outline-2 ${id === modelId ? 'border-primary' : 'border-border hover:border-input'}`}>
              <input type="radio" name={`${uid}-model`} checked={id === modelId} onChange={() => setModelId(id)} className="size-4 shrink-0 accent-primary outline-none" />
              <span className="min-w-0 flex-1"><span className="block font-strong">{name}</span><span className="block text-sm text-muted-foreground">{note}</span></span>
              {id === RECOMMENDED && <span className="shrink-0 rounded-md bg-secondary px-2 py-1 text-xs text-secondary-foreground">推荐</span>}
            </label>
          ))}
        </div>
      </fieldset>
      <section aria-label={`${model.name}的能力`} className="grid gap-4">
        {ABILITIES.map(({ id, name }) => <AbilityBar key={id} name={name} ability={model[id]} base={recommended[id].score} />)}
        <p className="flex items-center gap-2 text-sm text-muted-foreground"><span aria-hidden className="h-4 border-l-2 border-foreground" />竖线是推荐款“{recommended.name}”的水平</p>
      </section>
      <button type="button" aria-disabled={atBase} onClick={() => setModelId(RECOMMENDED)} className="inline-flex min-h-touch cursor-pointer items-center gap-2 justify-self-start rounded-md border border-input bg-card px-4 text-sm outline-offset-2 outline-ring hover:bg-accent hover:text-accent-foreground focus-visible:outline-2 aria-disabled:cursor-not-allowed aria-disabled:opacity-40">
        <RotateCcw aria-hidden className="size-icon" />换回推荐款
      </button>
    </div>
  )
}
