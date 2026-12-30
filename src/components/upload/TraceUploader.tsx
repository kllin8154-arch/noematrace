import { useRef } from 'react'
import { getCopy, localizeText } from '../../i18n'
import { samples, useTraceStore } from '../../store/trace-store'
import { Icon } from '../Icon'

export function TraceUploader({ compare = false }: { compare?: boolean }) {
  const ref = useRef<HTMLInputElement>(null)
  const { open, busy, language } = useTraceStore()
  const zh = language === 'zh'
  const title = compare ? zh ? '选用示例' : 'Use sample' : zh ? '示例' : 'Samples'
  const hint = zh ? '支持 NoemaTrace v0.1 或单条 OTLP JSON，最大 5 MiB' : 'NoemaTrace v0.1 or one OTLP trace in JSON, up to 5 MiB'
  return (
    <>
      <label className="btn picker relative">
        <Icon name="sample" /><span>{title}</span><Icon name="down" size={13} />
        <select className="absolute inset-0 w-full cursor-pointer opacity-0" aria-label={title} disabled={busy} value=""
          onChange={e => { if (e.target.value) void open(e.target.value, compare) }}>
          <option value="" disabled>{title}</option>
          {Object.entries(samples).map(([id,label]) => <option key={id} value={id}>{localizeText(label, language)}</option>)}
        </select>
      </label>
      <input ref={ref} aria-label={hint} hidden type="file" accept="application/json,.json" onChange={e => {
        const file = e.currentTarget.files?.[0]
        e.currentTarget.value = ''
        if (file) void open(file, compare)
      }}/>
      <button className="btn primary" title={hint} type="button" disabled={busy} onClick={() => ref.current?.click()}>
        <Icon name="upload"/>{compare ? zh ? '导入基准' : 'Import baseline' : getCopy(language).chooseFile}
      </button>
    </>
  )
}
