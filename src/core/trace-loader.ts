import { convertOtlp } from './otlp'
import { localizeErrorMessage, type Language } from '../i18n'
import type { AgentTrace, Finding } from '../types/schema'
import { runAnalyzers } from './analyzers'
import { validateTrace } from './validator'

export const maxTraceFileBytes = 5 * 1024 * 1024

export type PreparedTraceLoad =
  | {
      ok: true
      trace: AgentTrace
      findings: Finding[]
      firstStepId: string | null
    }
  | {
      ok: false
      error: string
    }

export type TraceFileLike = {
  name: string
  size: number
  type?: string
  text: () => Promise<string>
}

export type TraceFileValidationResult =
  | { ok: true }
  | {
      ok: false
      error: string
    }

export function prepareTraceLoad(text: string, language: Language): PreparedTraceLoad {
  let payload: unknown
  try {
    const parsed: unknown = JSON.parse(text)
    payload = typeof parsed === 'string' ? text : parsed
  } catch {
    // Keep the native validator’s localized syntax errors.
    payload = text
  }
  try {
    payload = convertOtlp(payload, language)
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : String(error) }
  }
  const result = validateTrace(payload)

  if (!result.valid) {
    return {
      ok: false,
      error: result.errors.map((message) => localizeValidationErrorMessage(message, language)).join('\n'),
    }
  }

  const steps = [...result.data.steps].sort((left, right) => left.order - right.order)

  return {
    ok: true,
    trace: result.data,
    findings: runAnalyzers(result.data),
    firstStepId: steps[0]?.id ?? null,
  }
}

export async function prepareTraceFileLoad(file: TraceFileLike, language: Language): Promise<PreparedTraceLoad> {
  const fileResult = validateTraceFile(file)

  if (!fileResult.ok) {
    return {
      ok: false,
      error: localizeTraceFileError(fileResult.error, language),
    }
  }

  return prepareTraceLoad(await file.text(), language)
}

export function validateTraceFile(file: TraceFileLike): TraceFileValidationResult {
  const normalizedName = file.name.trim().toLowerCase()
  const normalizedType = (file.type ?? '').trim().toLowerCase()
  const isJsonName = normalizedName.endsWith('.json')
  const isJsonType =
    normalizedType === '' ||
    normalizedType === 'application/json' ||
    normalizedType === 'text/json' ||
    normalizedType === 'application/x-json'

  if (!isJsonName || !isJsonType) {
    return { ok: false, error: 'Trace file must be a JSON file (.json).' }
  }

  if (file.size > maxTraceFileBytes) {
    return {
      ok: false,
      error: `Trace file is too large (${formatBytes(file.size)}). Maximum size is ${formatBytes(maxTraceFileBytes)}.`,
    }
  }

  return { ok: true }
}

function localizeTraceFileError(error: string, language: Language): string {
  if (language === 'en') {
    return error
  }

  const tooLargeMatch = error.match(/^Trace file is too large \(([^)]+)\)\. Maximum size is (.+)\.$/)

  if (tooLargeMatch) {
    return `Trace 文件过大（${tooLargeMatch[1]}）。最大允许 ${tooLargeMatch[2]}。`
  }

  if (error === 'Trace file must be a JSON file (.json).') {
    return 'Trace 文件必须是 JSON 文件（.json）。'
  }

  return error
}

function localizeValidationErrorMessage(message: string, language: Language): string {
  const localizedMessage = localizeErrorMessage(message, language)

  if (language === 'zh' && localizedMessage.startsWith('Invalid JSON: ')) {
    return localizedMessage.replace(/^Invalid JSON: /, '非法 JSON：')
  }

  return localizedMessage
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) {
    return `${bytes} B`
  }

  const units = ['KB', 'MB', 'GB']
  let value = bytes / 1024
  let unitIndex = 0

  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024
    unitIndex += 1
  }

  return `${value.toFixed(1)} ${units[unitIndex]}`
}
