import { describe, expect, it } from 'vitest'
import { maxContextBlocks, maxTraceSteps, validateTrace } from '../src/core/validator'
import { makeStep, makeTrace } from './helpers'

describe('validator', () => {
  it('accepts a valid NoemaTrace v0.1 trace', () => {
    const trace = makeTrace([
      makeStep('root', 1, { type: 'user_input', title: 'User request' }),
      makeStep('llm', 2, {
        parentId: 'root',
        type: 'llm_call',
        title: 'Plan',
        model: 'gpt-4o',
        contextWindow: {
          totalTokens: 100,
          blocks: [{ id: 'ctx-1', category: 'user_input', tokenCount: 100, used: true }],
        },
      }),
    ])

    const result = validateTrace(trace)

    expect(result.valid).toBe(true)
    if (result.valid) {
      expect(result.data.traceId).toBe('trace-test')
    }
  })

  it('rejects invalid JSON with a readable message', () => {
    const result = validateTrace('{')

    expect(result.valid).toBe(false)
    if (!result.valid) {
      expect(result.errors[0]).toContain('Invalid JSON')
    }
  })

  it('reports missing fields and type errors', () => {
    const result = validateTrace({
      schemaVersion: '0.1',
      traceId: 'missing-title',
      source: 'custom',
      steps: [{ id: 'root', order: '1', type: 'user_input', title: 'Root', status: 'success' }],
    })

    expect(result.valid).toBe(false)
    if (!result.valid) {
      expect(result.errors.some((message) => message.startsWith('title:'))).toBe(true)
      expect(result.errors.some((message) => message.startsWith('steps.0.order:'))).toBe(true)
    }
  })

  it('rejects duplicate step ids and missing parent references', () => {
    const result = validateTrace(
      makeTrace([
        makeStep('dup', 1),
        makeStep('dup', 2, { parentId: 'missing-parent' }),
      ]),
    )

    expect(result.valid).toBe(false)
    if (!result.valid) {
      expect(result.errors.some((message) => message.includes('duplicate step id'))).toBe(true)
      expect(result.errors.some((message) => message.includes('does not reference an existing step id'))).toBe(true)
    }
  })

  it('rejects contextWindow on non-llm steps', () => {
    const result = validateTrace(
      makeTrace([
        makeStep('root', 1, {
          type: 'tool_call',
          contextWindow: {
            totalTokens: 1,
            blocks: [{ id: 'ctx-1', category: 'user_input', tokenCount: 1 }],
          },
        }),
      ]),
    )

    expect(result.valid).toBe(false)
    if (!result.valid) {
      expect(result.errors.some((message) => message.includes('contextWindow is only valid on llm_call'))).toBe(true)
    }
  })

  it('rejects cyclic parent relationships', () => {
    const result = validateTrace(
      makeTrace([
        makeStep('a', 1, { parentId: 'b' }),
        makeStep('b', 2, { parentId: 'a' }),
      ]),
    )

    expect(result.valid).toBe(false)
    if (!result.valid) {
      expect(result.errors.some((message) => message.includes('parentId chain contains a cycle'))).toBe(true)
      expect(result.errors.some((message) => message.includes('at least one root step'))).toBe(true)
    }
  })

  it('rejects traces with too many steps', () => {
    const steps = Array.from({ length: maxTraceSteps + 1 }, (_, index) => makeStep(`step-${index}`, index))
    const result = validateTrace(makeTrace(steps))

    expect(result.valid).toBe(false)
    if (!result.valid) {
      expect(result.errors.some((message) => message.includes(`steps cannot exceed ${maxTraceSteps}`))).toBe(true)
    }
  })

  it('rejects context windows with too many blocks', () => {
    const blocks = Array.from({ length: maxContextBlocks + 1 }, (_, index) => ({
      id: `ctx-${index}`,
      category: 'user_input' as const,
      tokenCount: 1,
    }))
    const result = validateTrace(
      makeTrace([
        makeStep('root', 1),
        makeStep('llm', 2, {
          parentId: 'root',
          type: 'llm_call',
          contextWindow: { blocks },
        }),
      ]),
    )

    expect(result.valid).toBe(false)
    if (!result.valid) {
      expect(result.errors.some((message) => message.includes(`contextWindow blocks cannot exceed ${maxContextBlocks}`))).toBe(
        true,
      )
    }
  })
})
