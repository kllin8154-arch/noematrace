import { getCopy } from '../../i18n'
import { useTraceStore } from '../../store/trace-store'
import { generateMarkdownReport } from '../../core/report'
import { TraceUploader } from '../upload/TraceUploader'
import { Icon } from '../Icon'

export function Header() {
  const { trace, language, toggleLanguage, findings, reset, baseline } = useTraceStore()
  const t = getCopy(language)
  function download() {
    if (!trace) return
    const text = generateMarkdownReport(trace, findings, language, baseline?.trace)
    const url = URL.createObjectURL(new Blob([text], { type: 'text/markdown;charset=utf-8' }))
    const a = document.createElement('a')
    a.href = url
    a.download = trace.traceId.replace(/[^a-z0-9_.-]/gi, '_').slice(0, 80) + '-report.md'
    a.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  return <header className="app-header flex shrink-0 items-center">
    <div className="brand flex items-center gap-2"><img src="/favicon.svg" alt="" width="30" height="30"/>
      <h1 className="font-semibold tracking-tight">NoemaTrace</h1>
    </div>
    <div className="tools ml-auto flex items-center gap-2">
      <TraceUploader/>
      <button type="button" className="btn export" onClick={download} disabled={!trace} title={t.exportReport} aria-label={t.exportReport}><Icon name="download"/><span>{t.exportReport}</span></button>
      <button type="button" className="btn plain lang" onClick={toggleLanguage}>{t.switchLanguage}</button>
      <button type="button" className="btn plain" disabled={!trace} onClick={reset} title={t.clearTrace} aria-label={t.clearTrace}><Icon name="close" size={18}/></button>
    </div>
  </header>
}
