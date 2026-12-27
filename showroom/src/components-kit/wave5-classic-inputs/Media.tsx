import { useEffect, useRef, useState } from 'react'
import { ChevronsLeftRight, Pause, Play, RotateCcw, Volume2, VolumeX } from 'lucide-react'

function Coast({ before = false }: { before?: boolean }) {
  return <svg className="w5i-coast" data-before={before} viewBox="0 0 400 160" aria-hidden="true">
    <circle cx="272" cy="54" r="31" />
    <path d="M0 48 54 72 98 54 172 90 215 66 290 95 365 49 400 70V160H0Z" />
    <path d="M0 96H400V160H0Z" />
    <path d="M230 101h79l-42 4 25 4-64 2 49-5zM96 128h76l-59 3zM290 129h70l-56 3z" />
    <path d="M0 63 57 86 109 95 143 115H0ZM0 160V143L60 131 195 151 400 124V160Z" />
    <path d="M65 89 69 47H82L86 93ZM65 44 75 35 86 44V47H65Z" />
    <path d="M69 50H82V57H69Z" />
  </svg>
}

export function ImageCompareSlider() {
  const [split, setSplit] = useState(50)
  return <div className="w5i">
    <div className="w5i-frame">
      <Coast />
      <div className="w5i-layer" style={{ clipPath: 'inset(0 ' + (100 - split) + '% 0 0)' }}><Coast before /></div>
      <div className="w5i-divider" style={{ left: split + '%' }}><ChevronsLeftRight aria-hidden="true" /></div>
      <input type="range" min="0" max="100" step="1" aria-label="原图占比" value={split}
        aria-valuetext={'原图 ' + split + '%'} onChange={e => setSplit(Number(e.currentTarget.value))} />
    </div>
    <div className="w5i-row">
      <output>原图 {split}% · 调色后 {100 - split}%</output>
      <button type="button" className="w5i-end" onClick={() => setSplit(50)}><RotateCcw aria-hidden="true" />归中</button>
    </div>
  </div>
}

const duration = 12
const rates = [1, 1.25, 1.5, 2, 0.75]
const clock = (seconds: number) => '0:' + String(Math.floor(seconds)).padStart(2, '0')

// 离线试听用单声道 PCM。用缓慢起伏的滤波噪声模拟潮汐，不依赖网络资源。
export function surfWav() {
  const rate = 16000
  const size = duration * rate * 2
  const buffer = new ArrayBuffer(44 + size)
  const view = new DataView(buffer)
  const tag = (offset: number, text: string) => [...text].forEach((c, i) => view.setUint8(offset + i, c.charCodeAt(0)))
  tag(0, 'RIFF')
  view.setUint32(4, size + 36, true)
  tag(8, 'WAVEfmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, 1, true)
  view.setUint32(24, rate, true)
  view.setUint32(28, rate * 2, true)
  view.setUint16(32, 2, true)
  view.setUint16(34, 16, true)
  tag(36, 'data')
  view.setUint32(40, size, true)
  let sample = 0
  for (let i = 0; i < size / 2; i++) {
    const t = i / rate
    const wave = Math.sin(t * Math.PI / 4) ** 2
    sample += (Math.random() * 2 - 1 - sample) * (0.05 + 0.12 * wave)
    const fade = Math.min(1, t * 4, (duration - t) * 4)
    view.setInt16(44 + i * 2, sample * (4000 + 10500 * wave) * fade, true)
  }
  return new Blob([buffer], { type: 'audio/wav' })
}

export function AudioMiniPlayer() {
  const audio = useRef<HTMLAudioElement>(null)
  const [time, setTime] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [muted, setMuted] = useState(false)
  const [speed, setSpeed] = useState(0)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    const player = audio.current!
    const url = URL.createObjectURL(surfWav())
    player.src = url
    return () => {
      player.pause()
      URL.revokeObjectURL(url)
    }
  }, [])

  async function toggle() {
    const player = audio.current
    if (!player) return
    if (!player.paused) return player.pause()
    setFailed(false)
    try {
      await player.play()
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'AbortError')) setFailed(true)
    }
  }

  return <div className="w5i">
    <audio ref={audio} muted={muted} onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)}
      onTimeUpdate={e => setTime(e.currentTarget.currentTime)} onError={() => setFailed(true)}
      onEnded={() => setPlaying(false)} />
    <div className="w5i-row">
      <button type="button" className="w5i-action" aria-label={playing ? '暂停' : '播放'} onClick={toggle}>
        {playing ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}
      </button>
      <strong>潮汐 · 近岸</strong>
      <button type="button" className="w5i-end" aria-label="切换倍速" onClick={() => {
        const next = (speed + 1) % rates.length
        if (audio.current) audio.current.playbackRate = rates[next]
        setSpeed(next)
      }}>{rates[speed]}×</button>
      <button type="button" aria-label="静音" aria-pressed={muted} onClick={() => setMuted(!muted)}>
        {muted ? <VolumeX aria-hidden="true" /> : <Volume2 aria-hidden="true" />}
      </button>
    </div>
    <div className="w5i-row">
      <input type="range" aria-label="播放进度" min="0" max={duration} step="0.1" value={time}
        aria-valuetext={clock(time)} onChange={e => {
          const next = Number(e.currentTarget.value)
          if (audio.current) audio.current.currentTime = next
          setTime(next)
        }} />
      <output aria-live="polite">{clock(time)} / {clock(duration)}</output>
    </div>
    {failed && <span role="alert">无法播放，请检查浏览器的音频权限。</span>}
  </div>
}
