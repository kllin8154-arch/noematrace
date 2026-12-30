import { compare, metrics, type Field } from '../../core/metrics'
import { useTraceStore } from '../../store/trace-store'
import { localizeText, getCopy } from '../../i18n'
import { TraceUploader } from '../upload/TraceUploader'
import { formatCost, formatLatency, formatTokens } from '../trace-utils'
import { Icon } from '../Icon'

function format(key: Field, n?: number) {
  return n == null ? '—' : key === 'elapsed' ? formatLatency(n) : key === 'cost' ? formatCost(n) : formatTokens(n)
}

export function CompareView() {
  const { baseline, open, trace, sample, sourceName, swap, busy, removeBaseline, language } = useTraceStore()
  const zh = language === 'zh', t = getCopy(language)
  if (!trace) return null
  const title = sample ? localizeText(trace.title, language) : trace.title
  const base = baseline?.trace
  const names = { ...t, elapsed: zh ? '耗时' : 'Duration', calls: zh ? '工具调用' : 'Tool calls' }
  return <div className="comparison h-full overflow-auto">
    <div className="mx-auto max-w-5xl">
      <div className="compare-controls mb-6 flex flex-wrap items-center justify-between gap-4">
        <h3 className="text-lg font-semibold">{zh ? '运行对比' : 'Compare runs'}</h3>
        <div className="flex flex-wrap gap-2">
          {base && <button type="button" className="btn" onClick={removeBaseline}>{zh ? '移除基准' : 'Remove baseline'}</button>}
          <TraceUploader compare/>
        </div>
      </div>
      {base && baseline ? <>
        <div className="pair mb-5 grid min-w-0 items-center gap-3">
          <div><span className="muted text-xs">{zh ? '基准' : 'Baseline'}</span><strong>{baseline.sample ? localizeText(base.title,language) : base.title}</strong><small>{baseline.sourceName}</small></div>
          <button type="button" className="btn" disabled={busy} onClick={swap} aria-label={zh ? '交换两次运行' : 'Swap runs'} title={zh ? '交换两次运行' : 'Swap runs'}><Icon name="compare"/></button>
          <div><span className="mint text-xs">{zh ? '当前' : 'Current'}</span><strong>{title}</strong><small>{sourceName}</small></div>
        </div>
        <div className="comparison-table overflow-x-auto">
          <table className="w-full text-right tabular-nums">
            <thead><tr><th>{zh ? '指标' : 'Metric'}</th><th>{zh ? '基准' : 'Baseline'}</th><th>{zh ? '当前' : 'Current'}</th><th>{zh ? '变化' : 'Change'}</th></tr></thead>
            <tbody>{compare(base, trace).map(({key, before, after, change}) => <tr key={key}>
              <td>{names[key]}</td><td>{format(key,before)}</td><td>{format(key,after)}</td>
              <td className={!change || !change.delta ? 'muted' : change.delta > 0 ? 'amber' : 'mint'}>
                {!change ? '—' : change.delta === 0 ? '0' : (change.delta > 0 ? '+' : '−') + format(key,Math.abs(change.delta))}
                {change?.percent != null && change.delta !== 0 && <small> ({change.percent > 0 ? '+' : ''}{change.percent.toFixed(1)}%)</small>}
              </td>
            </tr>)}</tbody>
          </table>
        </div>
        {metrics(base).cumulative !== metrics(trace).cumulative && (
          <p className="muted mt-4 text-xs">{zh ? '两条记录的耗时口径不同，不计算耗时差值。' : 'Elapsed and summed times cannot be compared.'}</p>
        )}
      </> : <div className="empty-pair">
        <Icon name="compare" size={30}/>
        <h4 className="mt-4 mb-2 text-lg font-semibold">{zh ? '添加一条基准记录' : 'Add a baseline run'}</h4>
        <p className="muted mx-auto max-w-md text-sm leading-6">{zh ? '拖入 JSON 或选择示例。' : 'Drop a JSON file or select a sample.'}</p>
        {sample === 'ci-tests' && <button type="button" className="btn mt-5" disabled={busy} onClick={() => void open('ci-tests-full', true)}>
          <Icon name="sample"/>{zh ? '与加载全部工具的示例对比' : 'Compare with the full tool catalog sample'}
        </button>}
        <p className="muted mt-4 text-xs">{zh ? '当前记录 · ' : 'Current · '}{title}</p>
      </div>}
    </div>
  </div>
}
