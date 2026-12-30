import { create } from 'zustand'
import type { Language } from '../i18n'
import type { AgentTrace, Finding } from '../types/schema'
import type { Run } from '../core/metrics'
import { prepareTraceFileLoad, prepareTraceLoad } from '../core/trace-loader'

export const tabs = ['timeline', 'graph', 'failures', 'budget', 'compare', 'report'] as const
export type ViewTab = typeof tabs[number]
export const samples = {
  'ci-tests': 'Why did CI pass with zero tests?',
  'ci-tests-full': 'CI test discovery · Full tool catalog',
  'successful-coding-agent': 'Successful Coding Agent',
  'failed-tool-loop': 'Failed Tool Loop',
  'error-cascade': 'Error Cascade',
  'context-waste-run': 'Context Waste Run',
}
type ImportSource = File | string
interface TraceState {
  trace: AgentTrace | null
  sourceName: string | null
  sample?: string
  findings: Finding[]
  selectedStepId: string | null
  activeTab: ViewTab
  language: Language
  error: string | null
  baseline: Run | null
  busy: boolean
  playing: boolean
  speed: number
  inspecting: boolean
  selectStep: (stepId: string | null, inspect?: boolean) => void
  setActiveTab: (tab: ViewTab) => void
  toggleLanguage: () => void
  setError: (error: string | null) => void
  reset: () => void
  open: (source: ImportSource, compare?: boolean, initialBaseline?: keyof typeof samples) => Promise<void>
  removeBaseline: () => void
  swap: () => void
}

export async function readRun(source: ImportSource, lang: Language): Promise<Run> {
  if (typeof source !== 'string') {
    const data = await prepareTraceFileLoad(source, lang)
    if (!data.ok) throw new Error(data.error)
    return { trace: data.trace, sourceName: source.name, findings: data.findings }
  }
  if (!Object.hasOwn(samples, source)) throw new Error('Unknown sample')
  const response = await fetch('/examples/' + source + '.json')
  if (!response.ok) throw new Error((lang === 'zh' ? '示例加载失败 ' : 'Sample failed ') + response.status)
  const data = prepareTraceLoad(await response.text(), lang)
  if (!data.ok) throw new Error(data.error)
  return { trace: data.trace, sourceName: source + '.json', sample: source, findings: data.findings }
}

function focused(run: Run) {
  const steps = [...run.trace.steps].sort((a,b) => a.order - b.order)
  const focus = steps.find(s => s.status === 'error') ?? steps.find(s => s.status === 'warning') ?? steps[0]
  return { ...run, sample: run.sample, selectedStepId: focus?.id ?? null, playing: false, inspecting: false }
}

const empty = {
  trace: null, selectedStepId: null, findings: [], sourceName: null, sample: undefined,
  activeTab: 'timeline' as const, baseline: null, error: null, busy: false, playing: false, inspecting: false,
}
// All file, drop and sample entry points share the same ordering and reset rules.
let generation = 0
export const useTraceStore = create<TraceState>((set, get) => ({
  ...empty, language: typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('lang') === 'en' ? 'en' : 'zh', speed: 1,
  selectStep: (selectedStepId, inspecting = true) => set({ selectedStepId, playing: false, inspecting }),
  setActiveTab: (activeTab) => set({ activeTab, inspecting: false, playing: false }),
  toggleLanguage: () => set(s => ({ language: s.language === 'en' ? 'zh' : 'en' })),
  setError: error => set({ error }),
  reset: () => { generation++; set(empty) },
  open: async (source, compare = false, initialBaseline) => {
    const request = ++generation
    set({ busy: true, playing: false, error: null })
    try {
      const language = get().language
      const [run, baseline] = await Promise.all([
        readRun(source, language),
        initialBaseline ? readRun(initialBaseline, language) : null,
      ])
      if (request !== generation) return
      if (compare && get().trace) {
        set({ baseline: run, activeTab: 'compare', inspecting: false, busy: false })
      } else {
        set({ ...focused(run), baseline, activeTab: baseline ? 'compare' : 'timeline', busy: false })
      }
    } catch (error) {
      if (request === generation) set({ busy: false, error: String(error instanceof Error ? error.message : error).slice(0, 800) })
    }
  },
  removeBaseline: () => { generation++; set({ baseline: null, busy: false }) },
  swap: () => {
    const {trace, findings, sourceName, baseline, sample, busy} = get()
    if (trace && baseline && !busy) set({ ...focused(baseline), baseline: { trace, findings, sourceName: sourceName ?? trace.traceId, sample } })
  },
}))
