import { useEffect, useMemo, useRef, useState } from 'react'
import { getCopy, getStatusLabel, getStepTypeLabel, localizeText } from '../../i18n'
import { useTraceStore as useStore } from '../../store/trace-store'
import { formatLatency, formatTokens, stepTokenTotal, stepTypeTone } from '../trace-utils'
import { timeSeries } from '../../core/metrics'
import type { TraceStep } from '../../types/schema'
import type { Language } from '../../i18n'
import { Icon } from '../Icon'

export function TimelineView() {
  const { trace, selectedStepId, selectStep, language, speed, playing, sample } = useStore()
  const zh = language === 'zh'
  const t = getCopy(language)
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('all')
  const selected = useRef<HTMLButtonElement>(null)
  const {rows, timed, width} = useMemo(() => timeSeries(trace!), [trace])
  const visible = useMemo(() => rows.filter(({step}) => matches(step,query,status,language)), [query, rows, status, language])
  const count = visible.length
  const idx = visible.findIndex(r => r.step.id === selectedStepId)
  const next = visible[idx + 1]?.step.id
  const flagCount = rows.filter(r => r.step.status !== 'success').length
  function choose(q: string, filter: string) {
    pause()
    setQuery(q)
    setStatus(filter)
    const first = rows.find(({step:s}) => matches(s,q,filter,language))
    if (first) selectStep(first.step.id,false)
  }
  const to = (i: number) => { if (visible[i]) selectStep(visible[i].step.id, false) }
  const pause = () => useStore.setState({ playing: false })
  function play() {
    if (playing) { pause(); return }
    if (idx < 0 || idx === count - 1) to(0)
    useStore.setState({ playing: true })
  }
  useEffect(() => {
    if (!playing) return
    const id = setTimeout(() => {
      if (next) useStore.setState({ selectedStepId: next, playing: idx + 2 < count })
      else pause()
    }, 1250 / speed)
    return () => clearTimeout(id)
  }, [playing, next, count, idx, speed])
  useEffect(() => { selected.current?.scrollIntoView({ block: 'nearest' }) }, [idx, selectedStepId])
  useEffect(() => {
    function keys(e: KeyboardEvent) {
      if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return
      if (e.target instanceof HTMLElement && e.target.closest('input,select,textarea,dialog')) return
      if (e.altKey || e.metaKey || e.ctrlKey) return
      e.preventDefault()
      const row = visible[Math.max(0, idx + (e.key === 'ArrowDown' ? 1 : -1))]
      if (row) selectStep(row.step.id, false)
    }
    window.addEventListener('keydown', keys, true)
    return () => window.removeEventListener('keydown', keys, true)
  }, [idx, visible, selectStep])

  const playLabel = playing ? zh ? '暂停' : 'Pause' : zh ? '逐步回放' : 'Play steps'
  return <div className="flex h-full min-h-0 flex-col">
    <div className="filters flex shrink-0 flex-wrap items-center gap-2">
      <label className="search flex min-w-0 items-center gap-2">
        <Icon name="search"/><input type="search" className="min-w-0 flex-1" value={query} placeholder={zh ? '搜索步骤、工具或模型' : 'Search steps, tools or models'} aria-label={t.searchSteps}
          onChange={e => { choose(e.target.value,status) }}/>
      </label>
      <label className="btn picker relative"><Icon name="filter"/>
        {status === 'all' ? zh ? '全部步骤' : 'All steps' : status === 'flag' ? zh ? '仅异常' : 'Flagged' : status === 'llm_call' ? t.llmCalls : zh ? '工具调用' : 'Tool calls'}
        <Icon name="down" size={13}/>
        <select className="absolute inset-0 w-full cursor-pointer opacity-0" aria-label={zh ? '筛选步骤' : 'Filter steps'} value={status}
          onChange={e => { choose(query,e.target.value) }}>
          <option value="all">{t.all} ({rows.length})</option>
          <option value="flag">{zh ? '仅异常' : 'Flagged'} ({flagCount})</option>
          <option value="llm_call">{t.llmCalls}</option><option value="tool_call">{zh ? '工具调用' : 'Tool calls'}</option>
        </select>
      </label>
      <div className="player ml-auto flex items-center gap-1">
        <span className="muted mr-2 font-mono text-xs">{idx + 1} / {count}</span>
        <button type="button" className="btn plain" aria-label={zh ? '上一步' : 'Previous'} disabled={idx < 1} onClick={() => to(idx - 1)}><Icon name="prev"/></button>
        <button type="button" className="btn play" aria-label={playLabel} title={playLabel} onClick={play} disabled={count < 2}><Icon name={playing ? 'pause' : 'play'} size={16}/></button>
        <button type="button" className="btn plain" aria-label={zh ? '下一步' : 'Next'} disabled={!next} onClick={() => to(idx + 1)}><Icon name="next"/></button>
        <button type="button" className="btn plain speed font-mono" title={zh ? '每步停留 1.25 秒，点击调速' : '1.25s per step at 1×. Change speed'} onClick={() => useStore.setState({ speed: speed === 2 ? 0.5 : speed * 2 })}>{speed}×</button>
        <button type="button" className="btn mobile-info" disabled={idx < 0} onClick={() => selectStep(selectedStepId)}>{zh ? '详情' : 'Details'}</button>
      </div>
    </div>
    <div className="rows min-h-0 flex-1 overflow-auto">
      <div className="t-row axis sticky top-0 z-10">
        <span className="title-cell">{zh ? '执行步骤' : 'Execution'}<span className="axis-kind">{timed ? zh ? '实际时间' : 'Real time' : zh ? '耗时累加' : 'Summed time'}</span></span>
        <div className="ruler flex justify-between">{width > 0 ? [0,1,2,3,4].map(n => <span key={n}>{Number((n * width / (width >= 1000 ? 4000 : 4)).toFixed(2))}{width >= 1000 ? 's' : 'ms'}</span>) : '—'}</div>
        <span className="text-right">{zh ? '耗时' : 'Latency'}</span><span className="amount text-right">Token</span>
        <span className="state-label">{zh ? '状态' : 'State'}</span>
      </div>
      {visible.map(({step:s, start, ms}) => {
        const title = sample ? localizeText(s.title, language) : s.title
        const type = getStepTypeLabel(s.type, language)
        const state = getStatusLabel(s.status, language)
        const color = s.status === 'error' ? 'error' : s.type
        const focus = selectedStepId === s.id
        const sub = s.tool?.name ?? s.model
        return <button key={s.id} type="button" className="t-row trace-step" data-kind={color}
          aria-pressed={focus} ref={focus ? selected : undefined} onClick={() => selectStep(s.id)}
          title={[title, type, state, formatLatency(ms)].join(' · ')}>
          <span className="title-cell min-w-0">
            <span className="step-num font-mono">{String(s.order).padStart(2, '0')}</span>
            <span className="type-icon"><Icon name={s.type} size={17}/></span>
            <span className="min-w-0">
              <span className="block truncate font-medium">{title}</span>
              <span className="muted block truncate text-xs">{type}{sub && '  ·  ' + sub}</span>
            </span>
          </span>
          <span className="track">{ms != null && <span className="duration" style={{
            left: 'min(calc(100% - 3px),' + (100 * start / (width || 1)) + '%)', width: (100 * ms / (width || 1)) + '%',
            background: stepTypeTone[color].hex,
          }}/>}</span>
          <span className="mono text-right">{formatLatency(ms)}</span>
          <span className="amount mono text-right">{s.tokens ? formatTokens(stepTokenTotal(s)) : '—'}</span>
          <span className={'state ' + s.status} aria-label={state}><Icon name={s.status === 'error' ? 'error' : s.status === 'warning' ? 'alert' : 'check'} size={15}/></span>
        </button>
      })}
      {count === 0 && <div className="muted grid place-items-center gap-4 p-8 text-sm">{t.noMatchingSteps}
        <button type="button" className="btn" onClick={() => { choose('','all') }}>{zh ? '重置筛选' : 'Reset filters'}</button></div>}
    </div>
  </div>
}

function matches(s: TraceStep, query: string, status: string, language: Language) {
  if (status !== 'all' && (status === 'flag' ? s.status === 'success' : s.type !== status)) return false
  if (!query.trim()) return true
  return [s.id, s.title, s.model, s.tool?.name, s.type, getStepTypeLabel(s.type, language),
    getStatusLabel(s.status, language), localizeText(s.title, language), s.error?.message]
    .join(' ').toLowerCase().includes(query.trim().toLowerCase())
}
