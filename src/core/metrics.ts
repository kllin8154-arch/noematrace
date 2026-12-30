import type { AgentTrace, TraceStep, Finding } from '../types/schema'
import { orderedSteps, stepCostTotal, stepTokenTotal } from './step-math'

export function latency(step: TraceStep) {
  if (step.latencyMs != null) return step.latencyMs
  const diff = Date.parse(step.endedAt ?? '') - Date.parse(step.startedAt ?? '')
  return diff >= 0 ? diff : undefined
}

// Only draw concurrent spans when they share a real time axis.
export function timeSeries(trace: AgentTrace) {
  const steps = orderedSteps(trace.steps)
  const starts = steps.map(s => Date.parse(s.startedAt ?? ''))
  const timed = steps.length > 0 && starts.every(Number.isFinite)
  const first = timed ? Math.min(...starts) : 0
  let right = 0
  const rows = steps.map((step, i) => {
    const start = timed ? starts[i] - first : right
    const ms = latency(step)
    right = Math.max(right, start + (ms ?? 0))
    return { step, start, ms }
  })
  const span = Date.parse(trace.endedAt ?? '') - Date.parse(trace.startedAt ?? '')
  const elapsed = span >= 0 ? span : rows.every(r => r.ms === undefined) ? undefined : right
  return { rows, timed, width: right, elapsed, cumulative: !timed && !(span >= 0) }
}

export function metrics(trace: AgentTrace) {
  const steps = trace.steps
  const { elapsed, cumulative } = timeSeries(trace)
  const hasUsage = (value: TraceStep['tokens']) => value && Object.values(value).some(v => v != null)
  return {
    steps: steps.length,
    tokens: steps.some(s => hasUsage(s.tokens)) ? steps.reduce((sum, s) => sum + stepTokenTotal(s), 0) : undefined,
    cost: steps.some(s => hasUsage(s.costUsd)) ? steps.reduce((sum, s) => sum + stepCostTotal(s), 0) : undefined,
    elapsed, cumulative,
    errors: steps.filter(s => s.status === 'error').length,
    warnings: steps.filter(s => s.status === 'warning').length,
    calls: steps.filter(s => s.type === 'tool_call').length,
  }
}

export type Run = { trace: AgentTrace; sourceName: string; findings: Finding[]; sample?: string }

export function difference(base?: number, current?: number) {
  if (base === undefined || current === undefined) return undefined
  const delta = current - base
  return { delta, percent: base ? 100 * delta / base : undefined }
}

export const fields = ['tokens', 'cost', 'elapsed', 'steps', 'calls', 'errors', 'warnings'] as const
export type Field = (typeof fields)[number]

export function compare(a: AgentTrace, b: AgentTrace) {
  const base = metrics(a), current = metrics(b)
  return fields.map(key => ({
    key, before: base[key], after: current[key],
    change: key === 'elapsed' && base.cumulative !== current.cumulative
      ? undefined : difference(base[key], current[key]),
  }))
}
