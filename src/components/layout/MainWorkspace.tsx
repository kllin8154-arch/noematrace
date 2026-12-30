import { lazy, Suspense, useState } from 'react'
import { getCopy, localizeText } from '../../i18n'
import { useTraceStore, tabs, type ViewTab } from '../../store/trace-store'
import { FailuresView } from '../failures/FailuresView'
import { TimelineView } from '../timeline/TimelineView'
import { CompareView } from '../compare/CompareView'
import { LeftSidebar } from './LeftSidebar'
import { RightPanel } from './RightPanel'
import { Icon, type IconName } from '../Icon'
import { metrics } from '../../core/metrics'
import { formatLatency, formatCost, formatTokens } from '../trace-utils'

const Graph = lazy(() => import('../graph/TraceGraph').then(m => ({ default: m.TraceGraph })))
const Budget = lazy(() => import('../budget/ContextBudgetView').then(m => ({ default: m.ContextBudgetView })))
const Report = lazy(() => import('../report/ReportView').then(m => ({ default: m.ReportView })))
const icons: Record<ViewTab, IconName> = { timeline:'trace', graph:'graph', failures:'alert', budget:'budget', compare:'compare', report:'report' }

export function MainWorkspace() {
  const { activeTab, setActiveTab, trace, language, findings, sample, sourceName } = useTraceStore()
  const [collapsed, setCollapsed] = useState(false)
  const zh = language === 'zh'
  const t = getCopy(language)
  if (!trace) return null
  const m = metrics(trace)
  const inspect = activeTab === 'timeline' || activeTab === 'graph' || activeTab === 'failures'
  const issues = findings.length || (m.errors + m.warnings)
  const title = sample ? localizeText(trace.title, language) : trace.title
  const filename = sample ? zh ? '示例数据' : 'Sample' : trace.metadata?.format === 'OTLP' ? 'OTLP' : zh ? '本地文件' : 'Local file'
  const durationLabel = m.cumulative ? zh ? '累计耗时' : 'Summed time' : zh ? '总耗时' : 'Duration'
  return <main className="desk flex min-h-0 w-full flex-1 flex-col">
    <section className="overview flex shrink-0 items-center justify-between gap-4">
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <span className="source-tag">{filename}</span>
          <span className="muted truncate font-mono text-xs" title={trace.traceId}>{sourceName}</span>
          {sample && <a className="muted" download href={'/examples/' + sample + '.json'} aria-label={zh ? '下载示例 JSON' : 'Download sample JSON'} title={zh ? '下载示例 JSON' : 'Download sample JSON'}><Icon name="download" size={14}/></a>}
        </div>
        <h2 className="trace-title truncate font-semibold" title={title}>{title}</h2>
      </div>
      <div className="metrics grid shrink-0 grid-cols-4">
        <Stat icon="step" label={t.steps} value={String(m.steps)} />
        <Stat icon="clock" label={durationLabel} value={formatLatency(m.elapsed)} />
        <Stat icon="token" label="Token" value={m.tokens == null ? '—' : formatTokens(m.tokens)}/>
        <Stat icon="dollar" label={t.cost + ' · USD'} value={m.cost == null ? '—' : formatCost(m.cost)}/>
      </div>
    </section>
    <div className="bench flex min-h-0 flex-1 flex-col">
      <div className="tab-line flex shrink-0 items-center">
        <nav className="tabs flex min-w-0 flex-1 items-stretch overflow-x-auto" aria-label={zh ? '分析视图' : 'Views'}>
          {tabs.map((tab, i) => {
            const label = tab === 'compare' ? zh ? '运行对比' : 'Compare' : t[tab]
            return <button type="button" key={tab} aria-current={activeTab === tab ? 'page' : undefined}
              title={label + ' [' + (i+1) + ']'} onClick={() => setActiveTab(tab)}>
              <Icon name={icons[tab]} size={17}/>{label}
              {tab === 'failures' && issues > 0 && <span className="count">{issues}</span>}
            </button>
          })}
        </nav>
        {inspect && <button type="button" className="btn plain panel-toggle" onClick={() => setCollapsed(!collapsed)}
          aria-label={collapsed ? t.expandDetails : t.collapse} title={collapsed ? t.expandDetails : t.collapse} aria-pressed={!collapsed}><Icon name="panel" size={18}/></button>}
      </div>
      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        {activeTab === 'graph' && <LeftSidebar />}
        <section className={'work-area min-h-0 min-w-0 flex-1 overflow-hidden view-' + activeTab}>
          <Suspense fallback={<div className="muted grid h-full place-items-center text-sm" role="status">{zh ? '加载视图中…' : 'Loading view…'}</div>}>
            {activeTab === 'timeline' && <TimelineView />}
            {activeTab === 'graph' && <Graph />}
            {activeTab === 'failures' && <FailuresView />}
            {activeTab === 'budget' && <Budget />}
            {activeTab === 'compare' && <CompareView />}
            {activeTab === 'report' && <Report />}
          </Suspense>
        </section>
        {inspect && <RightPanel collapsed={collapsed} />}
      </div>
    </div>
  </main>
}

function Stat({ icon, label, value }: {icon: IconName; label: string; value: string}) {
  return <div className="stat min-w-0"><span className="muted flex items-center gap-1.5"><Icon name={icon} size={14}/>{label}</span>
    <strong className="block truncate font-medium tabular-nums" title={value}>{value}</strong></div>
}
