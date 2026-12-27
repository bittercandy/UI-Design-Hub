import { useEffect, useRef, useState } from 'react'

type Upload = {
  name: string
  progress: number
  state: '上传中' | '已暂停' | '失败' | '已完成'
}

const samples: Upload[] = [
  { name: '封面.pdf', progress: 40, state: '上传中' },
  { name: '目录.csv', progress: 15, state: '失败' },
]

export function advanceUploads(files: Upload[]): Upload[] {
  return files.map(file => {
    if (file.state !== '上传中') return file
    const progress = Math.min(100, file.progress + 5)
    return { ...file, progress, state: progress === 100 ? '已完成' : '上传中' }
  })
}

export function FileUploadQueue() {
  const [files, setFiles] = useState(samples)
  const [notice, setNotice] = useState('')
  const serial = useRef(1)
  const running = files.some(file => file.state === '上传中')
  useEffect(() => {
    if (!running) return
    const timer = setInterval(() => setFiles(advanceUploads), 600)
    return () => clearInterval(timer)
  }, [running])

  function add() {
    const name = '样稿-' + serial.current++ + '.pdf'
    setFiles(list => [...list, { name, progress: 0, state: '上传中' }])
    setNotice('已添加 ' + name)
  }

  function remove(name: string) {
    setFiles(list => list.filter(file => file.name !== name))
    setNotice('已移除 ' + name)
  }

  function toggle(name: string) {
    setFiles(list => list.map(file => {
      if (file.name !== name || file.state === '已完成') return file
      if (file.state === '上传中') return { ...file, state: '已暂停' }
      return { ...file, state: '上传中', progress: file.state === '失败' ? 0 : file.progress }
    }))
    setNotice('')
  }

  return <div className="w8f">
    <div className="w8f-row">
      <strong>模拟上传 · {files.length} 项</strong>
      <button type="button" className="w8f-primary w8f-end" onClick={add}>添加示例文件</button>
    </div>
    <ul className="w8f-files">
      {files.map(({ name, state, progress }) => {
        const action = state === '上传中' ? '暂停' : state === '失败' ? '重试' : '继续'
        return <li key={name}>
          <div className="w8f-row">
            <strong>{name}</strong>
            <span role="status" aria-label={name + '状态'}>{state}</span>
            <span className="w8f-end">{progress}%</span>
          </div>
          <progress role="progressbar" aria-label={name + '上传进度'} value={progress} max={100}
            aria-valuemin={0} aria-valuenow={progress} aria-valuemax={100} />
          <div className="w8f-row">
            {state !== '已完成' && <button type="button" aria-label={action + ' ' + name}
              onClick={() => toggle(name)}>{action}</button>}
            <button type="button" aria-label={'移除 ' + name} onClick={() => remove(name)}>移除</button>
          </div>
        </li>
      })}
    </ul>
    <span role="status">{notice} · 已完成 {files.filter(f => f.state === '已完成').length} / {files.length}</span>
  </div>
}
