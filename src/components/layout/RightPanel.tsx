import { useEffect, useRef } from 'react'
import { StepDetail } from '../detail/StepDetail'
import { getCopy } from '../../i18n'
import { useTraceStore } from '../../store/trace-store'
import { Icon } from '../Icon'

export function RightPanel({ collapsed }: { collapsed: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const { language, trace, selectedStepId, inspecting } = useTraceStore()
  const step = trace?.steps.find(s => s.id === selectedStepId)
  const t = getCopy(language)
  useEffect(() => {
    const el = dialog.current!
    const narrow = window.matchMedia('(max-width: 959px)')
    const sync = () => {
      if (inspecting && narrow.matches && !el.open) el.showModal()
      else if ((!inspecting || !narrow.matches) && el.open) el.close()
    }
    sync()
    narrow.addEventListener('change',sync)
    return () => narrow.removeEventListener('change',sync)
  }, [inspecting])
  const content = <div className="flex h-full min-h-0 flex-col">
    <div className="panel-head flex shrink-0 items-center gap-2 font-medium">
      {t.selectedStep}{step && <span className="muted font-mono text-xs">#{step.order}</span>}
      <button className="btn plain mobile-info ml-auto" type="button" onClick={() => dialog.current?.close()} aria-label={t.dismiss}><Icon name="close"/></button>
    </div>
    <div key={step?.id} className="min-h-0 flex-1 overflow-auto">
      {step ? <StepDetail step={step}/> : <p className="muted p-4">{t.selectStep}</p>}
    </div>
  </div>
  return <>
    {!collapsed && <aside className="inspector">{content}</aside>}
    <dialog aria-label={t.selectedStep} ref={dialog} className="sheet" onClose={() => useTraceStore.setState({ inspecting: false })}
      onClick={e => { if (e.target === dialog.current) dialog.current?.close() }}>{inspecting && content}</dialog>
  </>
}
