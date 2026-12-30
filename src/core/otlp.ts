// OTLP/HTTP JSON. Keep one trace per file so unrelated runs cannot be added together.
import type { AgentTrace, TraceStep } from '../types/schema'
import type { Language } from '../i18n'
import { maxTraceSteps } from './validator'

type Obj = Record<string, unknown>
function object(value: unknown): Obj {
  return typeof value === 'object' && value !== null && !Array.isArray(value) ? value as Obj : {}
}
function array(value: unknown): unknown[] {
  return Array.isArray(value) ? value : []
}
function text(value: unknown): string | undefined {
  return typeof value === 'string' ? value : undefined
}
function count(value: unknown) {
  const n = typeof value === 'number' || (typeof value === 'string' && /^\d+$/.test(value)) ? Number(value) : NaN
  return Number.isSafeInteger(n) && n >= 0 ? n : undefined
}
function time(nanos: unknown) {
  if (typeof nanos !== 'string' || !/^\d{1,20}$/.test(nanos)) return undefined
  const value = BigInt(nanos)
  return value > 0n && value <= 18446744073709551615n ? value : undefined
}
const iso = (ns: bigint) => new Date(Number(ns / 1000000n)).toISOString()

export function convertOtlp(input: unknown, language: Language): unknown {
  const resources = object(input).resourceSpans
  if (!Array.isArray(resources) || 'steps' in object(input)) return input
  const zh = language === 'zh'
  const invalid = zh ? 'OTLP 数据不完整，请检查标识、名称及纳秒时间戳。' : 'Invalid OTLP span. Check IDs, name and nanosecond timestamps.'
  const spans: { step: TraceStep; start: bigint; end: bigint }[] = []
  let id = ''
  for (const resource of resources) {
    for (const scope of array(object(resource).scopeSpans)) {
      for (const value of array(object(scope).spans)) {
        if (spans.length >= maxTraceSteps) throw new Error(zh ? '最多支持 500 个 span。' : 'Maximum 500 spans.')
        const span = object(value)
        const traceId = text(span.traceId)?.toLowerCase()
        const spanId = text(span.spanId)?.toLowerCase()
        const parent = text(span.parentSpanId)?.toLowerCase()
        const title = text(span.name)
        const start = time(span.startTimeUnixNano), end = time(span.endTimeUnixNano)
        if (!traceId || !/^[a-f0-9]{32}$/.test(traceId) || /^0+$/.test(traceId) ||
            !spanId || !/^[a-f0-9]{16}$/.test(spanId) || /^0+$/.test(spanId) ||
            (parent && !/^[a-f0-9]{16}$/.test(parent)) || !title || !start || !end || end < start) throw new Error(invalid)
        if (id && id !== traceId) throw new Error(zh ? '文件包含多条 Trace，请按 traceId 分开导入。' : 'Split this file by traceId before importing.')
        id = traceId
        const attrs = new Map<string, unknown>()
        for (const a of array(span.attributes)) {
          const key = text(object(a).key), val = object(object(a).value)
          if (key) attrs.set(key, val.stringValue ?? val.intValue ?? val.doubleValue ?? val.boolValue ?? val)
        }
        const attr = (key: string) => text(attrs.get(key))
        const model = attr('gen_ai.response.model') ?? attr('gen_ai.request.model')
        const tool = attr('gen_ai.tool.name')
        const inputCount = count(attrs.get('gen_ai.usage.input_tokens') ?? attrs.get('gen_ai.usage.prompt_tokens'))
        const outputCount = count(attrs.get('gen_ai.usage.output_tokens') ?? attrs.get('gen_ai.usage.completion_tokens'))
        const tokens = inputCount != null || outputCount != null ? { input: inputCount, output: outputCount } : undefined
        const status = object(span.status)
        const failed = status.code === 2 || status.code === 'STATUS_CODE_ERROR'
        const step: TraceStep = {
          id: spanId, parentId: parent && !/^0+$/.test(parent) ? parent : undefined, title, order: 0,
          type: tool ? 'tool_call' : model || tokens ? 'llm_call' : 'agent_event',
          startedAt: iso(start), endedAt: iso(end), latencyMs: Number(end - start) / 1e6,
          status: failed ? 'error' : 'success', model, tokens,
          tool: tool ? { name: tool, arguments: attrs.get('gen_ai.tool.call.arguments') } : undefined,
          input: attrs.get('gen_ai.input.messages'), output: attrs.get('gen_ai.output.messages') ?? attrs.get('gen_ai.tool.call.result'),
          error: failed ? { message: text(status.message) || 'OTLP STATUS_CODE_ERROR' } : undefined,
          metadata: { attributes: Object.fromEntries(attrs), otlpStatus: status.code ?? 0 },
        }
        spans.push({ step, start, end })
      }
    }
  }
  if (!spans.length) throw new Error(invalid)
  spans.sort((a,b) => a.start < b.start ? -1 : a.start > b.start ? 1 : 0)
  const ids = new Set(spans.map(s => s.step.id))
  let last = spans[0].end
  const steps = spans.map(({step, end}, i) => {
    if (end > last) last = end
    step.order = i + 1
    if (step.parentId && !ids.has(step.parentId)) {
      step.metadata = { ...step.metadata, externalParent: step.parentId }
      delete step.parentId
    }
    return step
  })
  return {
    schemaVersion: '0.1', traceId: id, title: steps.find(s => !s.parentId)?.title ?? steps[0].title,
    source: 'custom', metadata: { format: 'OTLP' }, startedAt: iso(spans[0].start), endedAt: iso(last), steps,
  } satisfies AgentTrace
}
