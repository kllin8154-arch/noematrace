import { useState } from 'react'
import { getCopy, localizeText } from '../../i18n'
import { useTraceStore } from '../../store/trace-store'
import { orderedSteps } from '../trace-utils'
import { Icon } from '../Icon'

export function LeftSidebar() {
  const { trace, sample, selectedStepId, language, selectStep } = useTraceStore()
  const [q, setQuery] = useState('')
  const t = getCopy(language)
  const steps = orderedSteps(trace?.steps ?? []).filter(s =>
    [s.id,s.title,s.model,s.tool?.name,localizeText(s.title,language)].join(' ').toLowerCase().includes(q.toLowerCase()))
  return <aside className="graph-list flex min-h-0 flex-col">
    <input type="search" aria-label={t.searchSteps} placeholder={t.searchSteps} value={q} onChange={e => setQuery(e.target.value)} className="search m-3"/>
    <div className="overflow-auto">{steps.map(s => <button type="button" className="flex w-full items-center gap-2 px-3 py-3 text-left text-sm"
      key={s.id} aria-pressed={s.id === selectedStepId} data-kind={s.type} onClick={() => selectStep(s.id)}>
      <span className="type-icon"><Icon name={s.type}/></span><span className="truncate">{sample ? localizeText(s.title,language) : s.title}</span>
    </button>)}{!steps.length && <p className="muted p-3">{t.noMatchingSteps}</p>}</div>
  </aside>
}
