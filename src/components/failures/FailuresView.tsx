import type { Finding } from '../../types/schema'
import { getCopy, localizeText, getStatusLabel, getRuleLabel, getSeverityLabel, localizeFinding } from '../../i18n'
import { useTraceStore } from '../../store/trace-store'
import { severityTone } from '../trace-utils'
import { useState } from 'react'

const severityRank: Record<Finding['severity'], number> = {
  critical: 0,
  warning: 1,
  info: 2,
}

export function FailuresView() {
  const [severityFilter, setSeverityFilter] = useState<Finding['severity'] | 'all'>('all')
  const trace = useTraceStore(s => s.trace)
  const samples = useTraceStore(s => s.sample)
  const flags = [...(trace?.steps ?? [])].filter(s => s.status !== 'success').sort((a,b)=>a.order-b.order)
  const findings = useTraceStore((state) => state.findings)
  const selectedStepId = useTraceStore((state) => state.selectedStepId)
  const selectStep = useTraceStore((state) => state.selectStep)
  const language = useTraceStore((state) => state.language)
  const t = getCopy(language)
  const sortedFindings = [...findings]
    .filter((finding) => severityFilter === 'all' || finding.severity === severityFilter)
    .sort((left, right) => severityRank[left.severity] - severityRank[right.severity] || left.id.localeCompare(right.id))

  return (
    <div className="workspace-surface scroll-panel h-full min-h-0 overflow-auto p-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
        <div className="font-mono text-[11px] uppercase tracking-normal text-zinc-600">{t.findings}</div>
        <div className="flex flex-wrap items-center gap-2">
          {(['all', 'critical', 'warning', 'info'] as const).map((severity) => (
            <button
              className={`h-7 border px-2 font-mono text-[10px] ${
                severityFilter === severity
                  ? 'border-cyan-500/60 bg-cyan-500/10 text-cyan-200'
                  : 'border-zinc-800 bg-zinc-950 text-zinc-500 hover:border-zinc-600 hover:text-zinc-300'
              }`}
              key={severity}
              onClick={() => setSeverityFilter(severity)}
              type="button"
            >
              {severity === 'all' ? t.all : getSeverityLabel(severity, language)}
            </button>
          ))}
          <div className="font-mono text-[11px] text-zinc-500">{sortedFindings.length}/{findings.length}</div>
        </div>
      </div>

      {severityFilter === 'all' && flags.length > 0 && <section className="mb-5 grid gap-2">
        <h3 className="mb-1 text-sm font-medium">{language === 'zh' ? '记录中的异常步骤' : 'Flagged steps'} · {flags.length}</h3>
        {flags.map(s => <button type="button" key={s.id} className="flag-row flex min-w-0 items-center gap-3 rounded-lg border px-4 py-3 text-left" aria-pressed={s.id === selectedStepId} onClick={() => selectStep(s.id)}>
          <span className={s.status === 'error' ? 'text-red-300' : 'amber'}>{getStatusLabel(s.status, language)}</span>
          <span className="muted font-mono">#{s.order}</span><span className="min-w-0 flex-1 truncate">{samples ? localizeText(s.title, language) : s.title}</span>
        </button>)}
      </section>}
      {sortedFindings.length === 0 && (severityFilter !== 'all' || !flags.length) ? (
        <div className="max-w-2xl border border-zinc-800 bg-[#07080c]/90 p-4 text-sm text-zinc-500">{t.noFindings}</div>
      ) : (
        <div className="grid max-w-4xl gap-3">
          {sortedFindings.map((finding) => {
            const tone = severityTone[finding.severity]
            const active = finding.stepIds.includes(selectedStepId ?? '')
            const visibleFinding = localizeFinding(finding, language)

            return (
              <button
                className={`border p-4 text-left transition ${
                  active ? 'border-cyan-500/50 bg-cyan-500/[0.07]' : `${tone.border} ${tone.bg} hover:border-cyan-500/45`
                }`}
                key={finding.id}
                onClick={() => selectStep(finding.stepIds[0] ?? null)}
                type="button"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`border px-2 py-0.5 font-mono text-[10px] uppercase ${tone.border} ${tone.text}`}>
                    {getSeverityLabel(finding.severity, language)}
                  </span>
                  <span className="border border-zinc-700 px-2 py-0.5 font-mono text-[10px] text-zinc-400">
                    {getRuleLabel(finding.ruleId, language)}
                  </span>
                  {finding.experimental && (
                    <span className="border border-purple-500/40 px-2 py-0.5 font-mono text-[10px] text-purple-200">
                      {t.experimental}
                    </span>
                  )}
                </div>
                <h3 className="mt-3 text-base font-semibold text-zinc-100">{visibleFinding.title}</h3>
                <p className="mt-2 text-sm leading-6 text-zinc-400">{visibleFinding.description}</p>
                <div className="mt-3 font-mono text-[11px] text-zinc-500">
                  {t.affectedSteps}: {finding.stepIds.join(', ')}
                </div>
                <p className="mt-3 border-t border-zinc-800 pt-3 text-sm leading-6 text-zinc-300">
                  <span className="font-mono text-[11px] uppercase text-zinc-600">{t.recommendation}: </span>
                  {visibleFinding.recommendation}
                </p>
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
