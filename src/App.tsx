import { useEffect, useState } from 'react'
import { Header } from './components/layout/Header'
import { MainWorkspace } from './components/layout/MainWorkspace'
import { getCopy } from './i18n'
import { samples, tabs, useTraceStore } from './store/trace-store'
import { orderedSteps } from './components/trace-utils'
import { Icon } from './components/Icon'

function App() {
  const [depth, setDepth] = useState(0)
  const { trace, open, error, setError, language, activeTab, busy } = useTraceStore()
  const t = getCopy(language)
  const zh = language === 'zh'

  useEffect(() => {
    const query = new URLSearchParams(window.location.search)
    const name = query.get('example') ?? ''
    const sample = Object.hasOwn(samples, name) ? name : 'ci-tests'
    const baseline = sample === 'ci-tests' && query.get('view') === 'compare' ? 'ci-tests-full' : undefined
    void open(sample, false, baseline)
    function shortcut(e: KeyboardEvent) {
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return
      if (e.key === 'Escape') { setError(null); return }
      if (e.target instanceof HTMLElement && (e.target.isContentEditable || e.target.closest('input,select,textarea,dialog'))) return
      const store = useTraceStore.getState()
      if (!store.trace) return
      if (tabs[+e.key - 1]) {
        e.preventDefault()
        store.setActiveTab(tabs[+e.key - 1])
      } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        e.preventDefault()
        const steps = orderedSteps(store.trace.steps)
        const i = steps.findIndex(s => s.id === store.selectedStepId)
        const next = steps[i + (e.key === 'ArrowUp' ? -1 : 1)]
        if (next) store.selectStep(next.id, false)
      }
    }
    window.addEventListener('keydown', shortcut)
    return () => window.removeEventListener('keydown', shortcut)
  }, [open, setError])

  useEffect(() => { document.documentElement.lang = language === 'zh' ? 'zh-CN' : 'en' }, [language])

  return (
    <div className="app-frame relative flex min-h-0 flex-col overflow-hidden text-zinc-100"
      onDragEnter={e => { if (Array.from(e.dataTransfer.types).includes('Files')) { e.preventDefault(); setDepth(n => n + 1) } }}
      onDragLeave={e => { if (Array.from(e.dataTransfer.types).includes('Files')) setDepth(n => Math.max(n - 1, 0)) }}
      onDragOver={e => e.preventDefault()}
      onDrop={e => {
        e.preventDefault()
        setDepth(0)
        if (e.dataTransfer.files.length > 1) { setError(zh ? '请每次拖入一个文件，在「对比」中添加基准记录。' : 'Drop one file at a time. Add the reference under Compare.'); return }
        const file = e.dataTransfer.files[0]
        if (file) void open(file, activeTab === 'compare')
      }}>
      <Header />
      {error && <div role="alert" className="alert-banner flex items-start gap-3">
        <span className="min-w-0 flex-1 overflow-auto whitespace-pre-wrap break-words">{error}</span>
        <button type="button" onClick={() => setError(null)} aria-label={t.dismiss}><Icon name="close" /></button>
      </div>}
      {trace ? <MainWorkspace key={trace.traceId} /> : <section className="grid flex-1 place-content-center gap-3 px-6 text-center">
        <h2 className="text-xl font-semibold">{busy ? t.loadingTrace : zh ? '打开一条执行记录' : 'Open an agent trace'}</h2>
        <p className="muted text-sm">{zh ? '拖入 NoemaTrace 或单条 OTLP JSON，文件在浏览器内解析。' : 'Drop a NoemaTrace or single-trace OTLP JSON file. Processing stays in this browser.'}</p>
        <button type="button" className="btn primary mx-auto" disabled={busy} onClick={() => void open('ci-tests')}>{zh ? '打开示例' : 'Open sample'}</button>
      </section>}
      {depth > 0 && <div className="drop-overlay pointer-events-none absolute inset-3 z-50 grid place-items-center rounded-xl border-2 border-dashed font-medium backdrop-blur-sm">
        {activeTab === 'compare' ? zh ? '松开以设置基准记录' : 'Drop to set the baseline' : t.dragOverlayTitle}
      </div>}
    </div>
  )
}
export default App
