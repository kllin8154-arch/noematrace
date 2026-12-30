import { describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { compare, difference, metrics, timeSeries } from '../src/core/metrics'
import { generateMarkdownReport } from '../src/core/report'
import { prepareTraceLoad } from '../src/core/trace-loader'
import { samples, useTraceStore } from '../src/store/trace-store'
import { makeStep, makeTrace } from './helpers'

const demo = (name: string) => {
  const data = prepareTraceLoad(readFileSync('public/examples/' + name + '.json','utf8'), 'en')
  if (!data.ok) throw Error(data.error)
  return data
}

describe('replay', () => {
  for (const name of Object.keys(samples)) {
    it('validates sample ' + name, () => {
      const run = demo(name)
      expect(timeSeries(run.trace).rows.length).toBeGreaterThan(0)
    })
  }
  it('uses execution order and a cumulative axis if timestamps are absent', () => {
    const series = timeSeries(makeTrace([makeStep('b',2,{latencyMs:10}),makeStep('a',1,{latencyMs:50})]))
    expect(series.rows.map(r => r.start)).toEqual([0,50])
    expect(series.timed).toBe(false)
    expect(series.elapsed).toBe(60)
  })
  it('counts overlapping spans only once for elapsed time', () => {
    const start = '2024-01-01T00:00:00Z'
    const a = timeSeries(makeTrace([makeStep('a',1,{startedAt:start,latencyMs:35}),makeStep('b',2,{startedAt:start,latencyMs:55})]))
    expect(a.timed).toBe(true)
    expect(a.elapsed).toBe(55)
  })
  it('does not present missing cost or a zero baseline as a known percentage', () => {
    const m = metrics(makeTrace([makeStep('a',1)]))
    expect(m.cost).toBeUndefined()
    expect(m.tokens).toBeUndefined()
    expect(difference(undefined,10)).toBeUndefined()
    expect(difference(0,10)).toEqual({delta:10,percent:undefined})
  })
  it('captures a known delta and emits it in the report', () => {
    const a = demo('ci-tests-full'), b = demo('ci-tests')
    expect(compare(a.trace,b.trace)[0].change?.delta).toBe(-9280)
    expect(compare(b.trace,a.trace)[0].change?.delta).toBe(9280)
    expect(generateMarkdownReport(b.trace,b.findings,'zh',a.trace)).toContain('-9280')
    expect(generateMarkdownReport(b.trace,b.findings,'en')).not.toContain('Run comparison')
  })
  it('shows the same CI task and results in both samples', () => {
    const { trace } = demo('ci-tests')
    const baseline = demo('ci-tests-full').trace
    expect(trace.task).toBe(baseline.task)
    expect(trace.steps[3].status).toBe('warning')
    expect(trace.steps[3].output).toMatchObject({ tests: 0, exitCode: 0 })
    expect(trace.steps[7].output).toMatchObject({ passed: 24, failed: 0 })
    expect(baseline.steps[7].output).toEqual(trace.steps[7].output)
    expect(baseline.steps[4].contextWindow?.blocks.find(b => !b.used)?.tokenCount).toBe(9280)
  })
  it('opens the linked demo pair in a single load', async () => {
    const store = useTraceStore.getState()
    vi.stubGlobal('fetch', async (url: string) => new Response(readFileSync('public'+url, 'utf8')))
    try {
      await store.open('ci-tests', false, 'ci-tests-full')
      expect(useTraceStore.getState().activeTab).toBe('compare')
      expect(useTraceStore.getState().baseline?.sample).toBe('ci-tests-full')
      expect(useTraceStore.getState().sample).toBe('ci-tests')
    } finally {
      store.reset()
      vi.unstubAllGlobals()
    }
  })
  it('does not revive an import after clear', async () => {
    const store = useTraceStore.getState()
    const file = {name:'demo.json',size:143,type:'application/json',text:async()=>JSON.stringify(demo('ci-tests').trace)}
    const load = store.open(file as File)
    store.reset()
    await load
    expect(useTraceStore.getState().trace).toBeNull()
  })
  it('preserves an active run on an invalid import and can swap simulations', async () => {
    const file = (name:string) => ({name:name+'.json',size:280,type:'application/json',text:async()=>name ? JSON.stringify(demo(name).trace) : '{'} as File)
    const store = useTraceStore.getState()
    await store.open(file('ci-tests'))
    expect(useTraceStore.getState().selectedStepId).toBe('ci-4')
    await store.open(file(''))
    expect(useTraceStore.getState().error).toBeTruthy()
    expect(useTraceStore.getState().trace?.traceId).toBe('sample-ci-tests')
    await store.open(file('ci-tests-full'),true)
    store.swap()
    expect(useTraceStore.getState().trace?.traceId).toBe('sample-ci-tests-full')
    expect(useTraceStore.getState().baseline?.trace.traceId).toBe('sample-ci-tests')
    store.reset()
  })
})
const span = {traceId:'a'.repeat(32),spanId:'b'.repeat(16),name:'test',startTimeUnixNano:'1720510000000000000',endTimeUnixNano:'1720510000040000000'}
const parse = (spans:unknown[]) => prepareTraceLoad(JSON.stringify({resourceSpans:[{scopeSpans:[{spans}]}]}),'en')

describe('OTLP JSON',()=>{
  it('maps span IDs, usage, errors and time without assuming a price',()=>{
    const child = {...span, spanId:'c'.repeat(16), parentSpanId:span.spanId, status:{code:2,message:'Fail'}, attributes:[
      {key:'gen_ai.request.model',value:{stringValue:'test'}},
      {key:'gen_ai.usage.input_tokens',value:{intValue:'1100'}},
      {key:'gen_ai.usage.output_tokens',value:{intValue:20}},
    ]}
    const result = parse([span,child])
    if (!result.ok) throw Error(result.error)
    expect(result.trace.steps[1]).toMatchObject({type:'llm_call',latencyMs:40,status:'error',parentId:span.spanId})
    expect(metrics(result.trace)).toMatchObject({tokens:1120,errors:1,elapsed:40,cost:undefined})
    expect(generateMarkdownReport(result.trace,result.findings,'en')).toContain('Cost: unknown')
  })
  it('rejects a mixed-trace export, malformed times and a duplicate ID',()=>{
    expect(parse([span,{...span,traceId:'e'.repeat(32)}]).ok).toBe(false)
    expect(parse([{...span,endTimeUnixNano:'4'}]).ok).toBe(false)
    expect(parse([span,span]).ok).toBe(false)
  })
  it('keeps a missing remote parent as metadata',()=>{
    const result = parse([{...span,parentSpanId:'d'.repeat(16)}])
    expect(result.ok && result.trace.steps[0].metadata?.externalParent).toBe('d'.repeat(16))
  })
})
