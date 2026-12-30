import { useState } from 'react'
import hljs from 'highlight.js/lib/core'
import json from 'highlight.js/lib/languages/json'
import { Icon } from '../Icon'
import { latency } from '../../core/metrics'
import { getCopy, getStatusLabel, getStepTypeLabel, localizeText, localizeValue } from '../../i18n'
import { useTraceStore } from '../../store/trace-store'
import type { TraceStep } from '../../types/schema'
import { formatCost, formatLatency, formatTokens, stepCostTotal, stepTokenTotal, stepTypeTone } from '../trace-utils'

hljs.registerLanguage('json', json)

const statusColor: Record<TraceStep['status'], string> = {
  success: 'border-green-500/40 bg-green-500/10 text-green-200',
  warning: 'border-orange-500/40 bg-orange-500/10 text-orange-200',
  error: 'border-red-500/40 bg-red-500/10 text-red-200',
}

export function StepDetail({ step }: { step: TraceStep }) {
  const language = useTraceStore((state) => state.language)
  const t = getCopy(language)
  const sample = useTraceStore(s => s.sample)
  const findings = useTraceStore(s => s.findings).filter(f => f.stepIds.includes(step.id))
  const setActive = useTraceStore(s => s.setActiveTab)
  const lang = sample ? language : 'en'
  const tone = step.status === 'error' ? stepTypeTone.error : stepTypeTone[step.type]

  return (
    <div className="detail" data-kind={step.type}>
      <div className="border-b border-zinc-800 px-4 py-4">
        <h3 className="flex items-center gap-2 text-base font-semibold text-zinc-100"><span className="type-icon"><Icon name={step.type}/></span>{localizeText(step.title, lang)}</h3>
        <div className="mt-3 flex flex-wrap gap-2">
          <span className={`border px-2 py-0.5 font-mono text-[11px] ${tone.border} ${tone.text}`}>
            {getStepTypeLabel(step.type, language)}
          </span>
          <span className={`border px-2 py-0.5 font-mono text-[11px] ${statusColor[step.status]}`}>
            {getStatusLabel(step.status, language)}
          </span>
        </div>
      </div>

      {sample && typeof step.metadata?.note === 'string' &&
        <p className="note mx-5 mt-4 rounded-lg border px-3 py-2 text-sm leading-6">{localizeText(step.metadata.note, lang)}</p>}
      <div className="grid grid-cols-2 border-b border-zinc-900 text-xs">
        {step.model && <Metric label={t.model} value={step.model} />}
        {step.tool && <Metric label={t.tool} value={step.tool.name} />}
        <Metric label={t.latency} value={formatLatency(latency(step))} />
        <Metric label={t.tokens} value={step.tokens ? formatTokens(stepTokenTotal(step)) : '—'} />
        {step.costUsd && <Metric label={t.cost} value={formatCost(stepCostTotal(step))} />}
        <Metric label="ID" value={step.id} />
      </div>

      {findings.length > 0 && <button type="button" className="btn m-3" onClick={() => setActive('failures')}><Icon name="alert" />{t.failures} · {findings.length}<Icon name="right"/></button>}
      <div className="divide-y divide-zinc-900">
        {step.tool?.arguments !== undefined && (
          <JsonBlock
            label={language === 'zh' ? '工具参数' : 'tool.arguments'}
            noData={t.noData}
            value={localizeValue(step.tool.arguments, lang)}
          />
        )}
        {step.input !== undefined && <JsonBlock label={t.input} noData={t.noData} value={localizeValue(step.input, lang)} />}
        {step.output !== undefined && <JsonBlock label={t.output} noData={t.noData} value={localizeValue(step.output, lang)} />}
        {step.error !== undefined && <JsonBlock label={t.error} noData={t.noData} value={localizeValue(step.error, lang)} />}
        {step.contextWindow !== undefined && (
          <JsonBlock
            label={language === 'zh' ? '上下文窗口' : 'contextWindow'}
            noData={t.noData}
            value={localizeValue(step.contextWindow, lang)}
          />
        )}
        {step.metadata !== undefined && (
          <details className="px-4 py-3">
            <summary className="cursor-pointer font-mono text-[10px] uppercase tracking-normal text-zinc-500">{t.metadata}</summary>
            <div className="mt-2">
              <HighlightedCode code={toDisplayCode(localizeValue(step.metadata, lang), t.noData)} />
            </div>
          </details>
        )}
      </div>
    </div>
  )
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="border-r border-t border-zinc-900 px-4 py-3">
      <div className="font-mono text-[10px] uppercase tracking-normal text-zinc-600">{label}</div>
      <div className="mt-1 min-w-0 break-words font-mono text-xs text-zinc-300">{value}</div>
    </div>
  )
}

function JsonBlock({ label, noData, value }: { label: string; noData: string; value: unknown }) {
  const language = useTraceStore((state) => state.language)
  const t = getCopy(language)
  const [message, setMessage] = useState('')
  const code = toDisplayCode(value, noData)

  async function copyBlock() {
    const ok = await copyText(code)

    setMessage(ok ? t.copied : t.copyFailed)
    window.setTimeout(() => setMessage(''), 1800)
  }

  return (
    <div className="px-4 py-3">
      <div className="mb-2 flex items-center justify-between gap-3">
        <div className="font-mono text-[10px] uppercase tracking-normal text-zinc-500">{label}</div>
        <button
          className="h-6 border border-zinc-700 px-2 font-mono text-[10px] text-zinc-300 hover:border-cyan-500/60 hover:text-cyan-200"
          onClick={() => void copyBlock()}
          type="button"
        >
          {message || t.copyBlock}
        </button>
      </div>
      <HighlightedCode code={code} />
    </div>
  )
}

function HighlightedCode({ code }: { code: string }) {
  const html = code.length > 60000 || !(code.startsWith("{") || code.startsWith("[")) ? escapeHtml(code) : highlightJson(code)

  return (
    <pre className="max-h-80 overflow-auto whitespace-pre-wrap break-words border border-zinc-900 bg-[#07080c] p-3 font-mono text-[11px] leading-5 text-zinc-300">
      <code className="hljs language-json" dangerouslySetInnerHTML={{ __html: html }} />
    </pre>
  )
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    return copyTextFallback(text)
  }
}

function copyTextFallback(text: string): boolean {
  const textarea = document.createElement('textarea')
  textarea.value = text
  textarea.setAttribute('readonly', 'true')
  textarea.style.position = 'fixed'
  textarea.style.left = '-9999px'
  textarea.style.top = '0'

  document.body.appendChild(textarea)
  textarea.select()

  try {
    return document.execCommand('copy')
  } catch {
    return false
  } finally {
    document.body.removeChild(textarea)
  }
}

function toDisplayCode(value: unknown, noData: string): string {
  if (value === null || value === undefined) {
    return noData
  }

  if (typeof value === 'string') return value
  // Keep short numeric arrays, such as map extents, on one line.
  return JSON.stringify(value, null, 2).replace(/\[\s*[\d+.,eE\s-]{1,100}\]/g, (v) => v.includes('\n') ? v.replace(/\s+/g,'').replaceAll(',', ', ') : v)
}

function highlightJson(code: string): string {
  try {
    return hljs.highlight(code, { language: 'json', ignoreIllegals: true }).value
  } catch {
    return escapeHtml(code)
  }
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;')
}
