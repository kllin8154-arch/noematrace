import { describe, expect, it } from 'vitest'
import {
  maxTraceFileBytes,
  prepareTraceFileLoad,
  prepareTraceLoad,
  validateTraceFile,
  type TraceFileLike,
} from '../src/core/trace-loader'
import { makeStep, makeTrace } from './helpers'

function makeTraceFile(overrides: Partial<TraceFileLike> = {}): TraceFileLike {
  return {
    name: 'trace.json',
    size: 512,
    type: 'application/json',
    text: async () => JSON.stringify(makeTrace([makeStep('root', 1)])),
    ...overrides,
  }
}

describe('trace loader', () => {
  it('accepts json files under the size limit', () => {
    const result = validateTraceFile(makeTraceFile())

    expect(result.ok).toBe(true)
  })

  it('rejects non-json files before reading contents', async () => {
    let textWasRead = false
    const result = await prepareTraceFileLoad(
      makeTraceFile({
        name: 'trace.txt',
        type: 'text/plain',
        text: async () => {
          textWasRead = true
          return '{}'
        },
      }),
      'en',
    )

    expect(result.ok).toBe(false)
    expect(textWasRead).toBe(false)
    if (!result.ok) {
      expect(result.error).toContain('JSON file')
    }
  })

  it('rejects files larger than the configured limit before reading contents', async () => {
    let textWasRead = false
    const result = await prepareTraceFileLoad(
      makeTraceFile({
        size: maxTraceFileBytes + 1,
        text: async () => {
          textWasRead = true
          return '{}'
        },
      }),
      'en',
    )

    expect(result.ok).toBe(false)
    expect(textWasRead).toBe(false)
    if (!result.ok) {
      expect(result.error).toContain('too large')
    }
  })

  it('localizes file validation errors for Chinese UI', async () => {
    const result = await prepareTraceFileLoad(makeTraceFile({ name: 'trace.txt', type: 'text/plain' }), 'zh')

    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.error).toContain('Trace 文件必须是 JSON 文件')
    }
  })

  it('localizes invalid JSON errors for Chinese UI', () => {
    const result = prepareTraceLoad('{', 'zh')

    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.error).toContain('非法 JSON')
    }
  })
})
