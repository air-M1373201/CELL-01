import { useState, type ReactNode } from 'react';
import { ArrowLeftRight, ArrowDownRight, ArrowUpRight, Check, Info, Minus } from 'lucide-react';
import type { GameSession } from '../game/types';
import { REPORT_INFO_ITEMS, TRUST_OPTIONS } from '../data/questions';
import { folderOf, type Workspace } from './data';
import { distribution, matrix, pointSummary, presets, trustSummary, variables, type Variable } from './metrics';
import './analysis.css';

type Sample = { sessions: GameSession[] };
type PageId = 'expectation' | 'concern' | 'trust' | 'cross';
type Distribution = ReturnType<typeof distribution>;
type Trust = ReturnType<typeof trustSummary>;

const colors = ['#2864ed', '#0dac98', '#826ae6', '#f3ab45', '#5c9cf6', '#e47872', '#9cadc4'];
const trustColors = ['#cf5366', '#f2a769', '#b4c6e1', '#518bed', '#1860d7', '#d7deea'];
const variable = (key: string) => variables.find(v => v.id === key)!;
const num = (x: number) => x.toLocaleString('zh-CN');
const pct = (n: number, total: number) => total ? (100 * n / total).toFixed(1) + '%' : '—';
const fraction = (n: number, total: number) => total ? n / total : 0;

function Panel({ title, code, actions, children }: {
  title: string; code?: string; actions?: ReactNode; children: ReactNode;
}) {
  return (
    <section className="panel ax-panel" aria-label={title}>
      <div className="ax-header">
        <h2 className="panel-title">{code && <span className="ax-code">{code}</span>}{title}</h2>
        {actions}
      </div>
      {children}
    </section>
  );
}

function Switcher({ options, active, onChange, label }: {
  options: string[]; active: number; onChange: (index: number) => void; label: string;
}) {
  return (
    <div className="ax-switch" role="group" aria-label={label}>
      {options.map((name, i) => (
        <button key={name} type="button" onClick={() => onChange(i)} aria-pressed={i === active}>{name}</button>
      ))}
    </div>
  );
}

function Note({ children }: { children: ReactNode }) {
  return <p className="ax-note"><Info size={14} aria-hidden /><span>{children}</span></p>;
}

function Empty() {
  return <div className="ax-empty">当前范围内暂无可比较的作答。</div>;
}

function Track({ ratio, color }: { ratio: number; color: string }) {
  return <span className="ax-track" aria-hidden><i style={{ width: ratio * 100 + '%', backgroundColor: color }} /></span>;
}

function Ring({ segments, label, value }: {
  segments: { ratio: number; color: string }[]; label: string; value: string;
}) {
  let offset = 0;
  return (
    <div className="ax-ring">
      <svg viewBox="0 0 120 120" aria-hidden>
        <circle cx="60" cy="60" r="51" fill="none" stroke="#eff3f9" strokeWidth="14" />
        {segments.map(({ ratio, color }, i) => {
          const start = offset;
          offset += ratio * 100;
          const length = ratio === 1 ? 100 : Math.max(0, ratio * 100 - Math.min(0.55, ratio * 10));
          return <circle key={i} cx="60" cy="60" r="51" fill="none" stroke={color} strokeWidth="14"
            pathLength="100" strokeDasharray={`${length} ${100 - length}`} strokeDashoffset={-start} transform="rotate(-90 60 60)" />;
        })}
      </svg>
      <div><b>{value}</b><span>{label}</span></div>
    </div>
  );
}

function Breakdown({ data }: { data: Distribution }) {
  if (!data.n) return <Empty />;
  return (
    <div className="ax-breakdown">
      <Ring segments={data.items.map((item, i) => ({ ratio: item.count / data.n, color: colors[i] }))}
        value={num(data.n)} label="作答会话" />
      <div className="ax-legend">
        {data.items.map((item, i) => (
          <div key={item.id} className="ax-legend-item">
            <span><i style={{ background: colors[i] }} />{item.label}</span>
            <span>{num(item.count)}</span><b>{pct(item.count, data.n)}</b>
          </div>
        ))}
      </div>
    </div>
  );
}

function Bars({ data, color, isolateLast }: { data: Distribution; color: string; isolateLast?: boolean }) {
  if (!data.n) return <Empty />;
  return (
    <div className="ax-bars">
      {data.items.map((item, i) => {
        const isolated = isolateLast && i === data.items.length - 1;
        return (
          <div key={item.id} className={isolated ? 'ax-bar ax-isolated' : 'ax-bar'}>
            <span>{item.label}</span>
            <Track color={isolated ? '#9cadc4' : color} ratio={item.count / data.n} />
            <span>{num(item.count)}</span>
            <b>{pct(item.count, data.n)}</b>
          </div>
        );
      })}
    </div>
  );
}

function Points({ sessions }: Sample) {
  const [mode, setMode] = useState(0);
  const data = pointSummary(sessions);
  const ranked = data.items.sort((a, b) => mode === 2 ? b.top - a.top : b.sum - a.sum);
  const max = Math.max(1, ...ranked.map(item => mode === 2 ? item.top : item.sum));
  return (
    <Panel code="Q2" title="能力投入优先级" actions={
      <Switcher label="能力投入指标" options={['均值', '点数占比', '最高项']} active={mode} onChange={setMode} />
    }>
      {!data.n ? <Empty /> : <>
        <div className="ax-bars ax-point-list">
          {ranked.map(item => (
            <div key={item.id} className="ax-bar">
              <span>{item.label}</span>
              <Track color="var(--blue)" ratio={(mode === 2 ? item.top : item.sum) / max} />
              <b>{mode === 0 ? item.mean!.toFixed(2) + ' 点' :
                mode === 1 ? pct(item.sum, 4 * data.n) : num(item.top) + ' 份'}</b>
            </div>
          ))}
        </div>
        <p className="ax-caption">
          {num(data.n)} 份作答 · {['每份分配 4 点，按各项平均投入排序。', '以全部投入的 ' + num(data.n * 4) + ' 点为分母。', '计入并列最高项，一份作答可计入多项。'][mode]}
        </p>
        <details className="ax-detail">
          <summary>查看 0–4 点分配明细</summary>
          <div className="ax-scroll">
            <table className="ax-table">
              <thead><tr><th>能力</th>{[0, 1, 2, 3, 4].map(p => <th key={p}>{p} 点</th>)}</tr></thead>
              <tbody>{ranked.map(item => <tr key={item.id}>
                <th>{item.label}</th>{item.counts.map((n, i) => <td key={i}>{num(n)}</td>)}
              </tr>)}</tbody>
            </table>
          </div>
        </details>
      </>}
    </Panel>
  );
}

function MatrixPanel({ sessions, row, column, title, code, compare }: Sample & {
  row: Variable; column: Variable; title: string; code?: string; compare?: 'ideal' | 'authorization';
}) {
  const [mode, setMode] = useState(0);
  const [selection, setSelection] = useState<[number, number] | null>(null);
  const { rows, columns, counts, n } = matrix(sessions, row, column);
  const value = (i: number, j: number) => mode === 0 ? counts[i][j] : fraction(counts[i][j], mode === 1 ? rows[i].count : columns[j].count);
  const maximum = Math.max(0, ...rows.map((_, i) => Math.max(...columns.map((_, j) => value(i, j)))));
  const cells = counts.flatMap((line, i) => line.map((count, j) => ({ i, j, count })));
  const peak = cells.reduce((best, cell) => cell.count > best.count ? cell : best, { i: 0, j: 0, count: 0 });
  const [r, c] = selection && rows[selection[0]] && columns[selection[1]] ? selection : [peak.i, peak.j];
  const describe = (i: number, j: number) =>
    `${rows[i].label} × ${columns[j].label}，${num(counts[i][j])} 份，行占比 ${pct(counts[i][j], rows[i].count)}，列占比 ${pct(counts[i][j], columns[j].count)}`;
  return (
    <Panel code={code} title={title} actions={
      <Switcher label={title + '统计方式'} options={['会话数', '行占比', '列占比']} active={mode} onChange={setMode} />
    }>
      {!n ? <Empty /> : <>
        <div className="ax-matrix-caption">
          <span>行 · {row.title}</span><span>列 · {column.title}</span>
          <span>{num(n)} 份配对作答</span>
        </div>
        <div className="ax-scroll">
          <table className="ax-matrix" aria-label={title} style={{ minWidth: 140 + columns.length * 96 }}>
            <thead>
              <tr><th scope="col">分组</th>
                {columns.map(col => <th key={col.id} scope="col">{col.label}<small>n = {num(col.count)}</small></th>)}
              </tr>
            </thead>
            <tbody>
              {rows.map((group, i) => <tr key={group.id}>
                <th scope="row">{group.label}<small>n = {num(group.count)}</small></th>
                {columns.map((col, j) => {
                  const intensity = fraction(value(i, j), maximum);
                  const label = describe(i, j);
                  const base = mode === 1 ? group.count : col.count;
                  return (
                    <td key={col.id}>
                      <button type="button" aria-label={label} title={label}
                        aria-pressed={i === r && j === c}
                        onClick={() => setSelection([i, j])}
                        style={{
                          backgroundColor: `rgba(36, 98, 230, ${0.045 + intensity * 0.935})`,
                          color: intensity > 0.62 ? '#fff' : '#112f68',
                        }}>
                        {mode ? pct(counts[i][j], base) : num(counts[i][j])}
                      </button>
                    </td>
                  );
                })}
              </tr>)}
            </tbody>
          </table>
        </div>
        <div className="ax-cell-summary" aria-live="polite">
          <span><b>{rows[r].label}</b> × <b>{columns[c].label}</b></span>
          <span>{num(counts[r][c])} 份</span>
          <span>行占比 {pct(counts[r][c], rows[r].count)}</span>
          <span>列占比 {pct(counts[r][c], columns[c].count)}</span>
        </div>
        {compare && <div className="ax-comparison">
          {(compare === 'ideal' ? ['授权低于理想档位', '档位一致', '授权高于理想档位'] : ['授权收紧', '保持不变', '授权扩大']).map((name, k) => {
            const total = cells.filter(cell => Math.sign(cell.j - cell.i) === k - 1).reduce((sum, v) => sum + v.count, 0);
            return <div key={name}><span>{name}</span><b>{pct(total, n)}</b><small>{num(total)} 份</small></div>;
          })}
        </div>}
        {(row.multi || column.multi) && <Note>多选及并列最高项分别计入对应分组，比例合计可能超过 100%。</Note>}
      </>}
    </Panel>
  );
}

function Expectations({ sessions }: Sample) {
  return <>
    <div className="ax-grid">
      <Panel code="Q1" title="优先应用方向"><Breakdown data={distribution(sessions, 'Q01')} /></Panel>
      <Points sessions={sessions} />
    </div>
    <MatrixPanel code="Q3" title="理想能力与初始授权" sessions={sessions}
      row={variable('Q03-1')} column={variable('Q03-2')} compare="ideal" />
  </>;
}

function Concerns({ sessions }: Sample) {
  const concerns = distribution(sessions, 'Q04');
  const safeguards = distribution(sessions, 'Q08');
  return <>
    <div className="ax-grid">
      <Panel code="Q4" title="优先顾虑" actions={<span className="ax-n">n = {num(concerns.n)}</span>}>
        <Bars data={concerns} color="var(--blue)" isolateLast />
        <p className="ax-caption">最多选两项。“暂无特别顾虑”单独统计。</p>
      </Panel>
      <Panel code="Q8" title="优先保障措施" actions={<span className="ax-n">n = {num(safeguards.n)}</span>}>
        <Bars data={safeguards} color="var(--teal)" />
        <p className="ax-caption">每份作答选择两项。两图均以该题作答会话数为分母。</p>
      </Panel>
    </div>
    <MatrixPanel code="Q4 × Q8" title="顾虑与保障措施共现" sessions={sessions} row={variable('Q04')} column={variable('Q08')} />
    <Panel code="Q5" title="打开报告时最先追问的信息">
      <div className="ax-report">
        <Breakdown data={distribution(sessions, 'Q05')} />
        <div className="ax-report-items">
          {REPORT_INFO_ITEMS.map(({ question: item }, i) =>
            <p key={item}><i style={{ background: colors[i] }} />{item}</p>)}
        </div>
      </div>
    </Panel>
  </>;
}

function ConfidenceChart({ stats }: { stats: Trust }) {
  const x = (i: number) => 16 + 36 * i;
  const y = (v: number) => 14 + (5 - v) * 18;
  return (
    <Panel title="三轮信心均值" code="Q6" actions={<span className="ax-n">1–5 分</span>}>
      <div className="ax-chart" role="img" aria-label={stats.stages.map(s => s.label + (s.mean?.toFixed(2) ?? '暂无评分')).join('，')}>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
          {[1, 2, 3, 4, 5].map(v =>
            <line key={v} x1="7" y1={y(v)} x2="98" y2={y(v)} stroke="#dce4f0" strokeDasharray="3 4" vectorEffect="non-scaling-stroke" />)}
          {stats.stages.slice(1).map((stage, i) => {
            const a = stats.stages[i].mean;
            const b = stage.mean;
            return a === null || b === null ? null :
              <line key={stage.key} x1={x(i)} y1={y(a)} x2={x(i + 1)} y2={y(b)} stroke="var(--blue)"
                strokeWidth={3} vectorEffect="non-scaling-stroke" />;
          })}
        </svg>
        {[1, 2, 3, 4, 5].map(v => <span key={v} className="ax-axis" style={{ top: y(v) + '%' }}>{v}</span>)}
        {stats.stages.map((stage, i) =>
          <div key={stage.key}>
            {stage.mean !== null && <span className="ax-marker" style={{ left: x(i) + '%', top: y(stage.mean) + '%' }}>
              <b>{stage.mean.toFixed(2)}</b>
            </span>}
            <span className="ax-stage" style={{ left: x(i) + '%' }}>{stage.label}<small>有效 {num(stage.valid)}</small></span>
          </div>)}
      </div>
      <Note>各轮只计算有效评分。“无法判断”单列，调整后的模型尚未经新一轮独立验证。</Note>
    </Panel>
  );
}

function Recovery({ stats }: { stats: Trust }) {
  const { dropped, recovered, recovery } = stats;
  return (
    <Panel title="信心恢复率" actions={<span className="ax-n">三轮有效 {num(stats.valid)} 份</span>}>
      <div className="ax-recovery">
        <Ring segments={[{ ratio: fraction(recovered, dropped), color: 'var(--teal)' }]}
          value={pct(recovered, dropped)} label={num(recovered) + ' / ' + num(dropped) + ' 份'} />
        <Bars data={{ n: dropped, items: recovery.slice(0, 5) }} color="var(--teal)" />
      </div>
      <div className="ax-other">
        <span>未出现初次下降 {num(recovery[5].count)} 份</span>
        <span>含无法判断 {num(recovery[6].count)} 份</span>
      </div>
      <Note>在三轮评分有效且第二轮下降的会话中，第三轮回到或超过初始信心水平的比例。</Note>
    </Panel>
  );
}

function ConfidenceTable({ stats }: { stats: Trust }) {
  const [mode, setMode] = useState(0);
  return (
    <Panel title="各轮信心分布" actions={<Switcher options={['会话数', '占比']} active={mode} onChange={setMode} label="信心分布口径" />}>
      <div className="ax-scroll">
        <table className="ax-table ax-distribution">
          <thead>
            <tr><th>研究阶段</th>
              {TRUST_OPTIONS.map((o, i) => <th key={o.id}><i style={{ background: trustColors[i] }} />{o.label.replace('信息不足，', '')}</th>)}
            </tr>
          </thead>
          <tbody>{stats.stages.map(stage =>
            <tr key={stage.key}>
              <th>{stage.label}<small>n = {num(stage.n)}</small></th>
              {stage.counts.map((count, i) => (
                <td key={i}>
                  {mode ? pct(count, stage.n) : num(count)}
                  <Track color={trustColors[i]} ratio={fraction(count, stage.n)} />
                </td>
              ))}
            </tr>
          )}</tbody>
        </table>
      </div>
      <p className="ax-caption">占比按该轮全部作答计算，含“无法判断”。</p>
    </Panel>
  );
}

function PairTable({ stats }: { stats: Trust }) {
  return (
    <Panel title="同一会话的信心变化">
      <div className="ax-scroll">
        <table className="ax-table ax-pairs">
          <thead>
            <tr><th>比较阶段</th><th>可比较</th><th>上升</th><th>相同</th><th>下降</th><th>平均变化</th></tr>
          </thead>
          <tbody>
            {stats.pairs.map(pair => {
              const diff = pair.mean;
              return (
                <tr key={pair.from + '-' + pair.to}>
                  <th>第 {pair.from + 1} 轮 → 第 {pair.to + 1} 轮</th>
                  <td>{num(pair.n)}</td>
                  {[pair.up, pair.same, pair.down].map((count, i) =>
                    <td key={i}>{num(count)}<small>{pct(count, pair.n)}</small></td>)}
                  <td>
                    <span className={diff === null || diff === 0 ? 'ax-change' : diff > 0 ? 'ax-change ax-rise' : 'ax-change ax-fall'}>
                      {diff === null ? '—' : <>
                        {diff > 0 ? <ArrowUpRight size={15} /> : diff < 0 ? <ArrowDownRight size={15} /> : <Minus size={15} />}
                        {diff > 0 && '+'}{diff.toFixed(2)}
                      </>}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="ax-caption">只比较两轮都有有效评分的会话，各组分母可不同。</p>
    </Panel>
  );
}

function TrustPage({ sessions }: Sample) {
  const stats = trustSummary(sessions);
  return <>
    <div className="ax-grid">
      <ConfidenceChart stats={stats} />
      <Recovery stats={stats} />
    </div>
    <ConfidenceTable stats={stats} />
    <PairTable stats={stats} />
    <MatrixPanel title="前后授权变化" code="Q3-2 × Q7" row={variable('Q03-2')} column={variable('Q07')}
      sessions={sessions} compare="authorization" />
  </>;
}

function CrossPage({ sessions, workspace }: Sample & { workspace: Workspace }) {
  const [rowId, setRow] = useState<string>('Q03-1');
  const [columnId, setColumn] = useState<string>('Q03-2');
  const folders = new Set(sessions.map(s => folderOf(workspace, s.id)));
  const activity: Variable = {
    id: 'activity', title: '调研活动',
    groups: [...workspace.folders, { id: 'unfiled', name: '未分类' }]
      .filter(f => folders.has(f.id)).map(f => ({ id: f.id, label: f.name })),
    values: s => [folderOf(workspace, s.id)],
  };
  const options = [activity, ...variables];
  const row = options.find(v => v.id === rowId)!;
  const column = options.find(v => v.id === columnId)!;
  const selected = presets.findIndex(([, a, b]) => a === rowId && b === columnId);
  const applyPreset = (i: number) => {
    const [, a, b] = presets[i];
    setRow(a);
    setColumn(b);
  };
  const axis = (label: string, current: Variable, opposite: Variable, setter: (id: string) => void) => (
    <label>{label}
      <select className="control" value={current.id} onChange={event => setter(event.target.value)}>
        {options.map(v => <option key={v.id} value={v.id} disabled={v.id === opposite.id}>{v.title}</option>)}
      </select>
    </label>
  );
  const active = [rowId, columnId];
  return <>
    <Panel title="选择分析变量" actions={
      <select aria-label="全部分析预设" className="control ax-presets" value={selected} onChange={e => applyPreset(Number(e.target.value))}>
        <option value={-1} disabled>自定义组合</option>
        {presets.map(([label], i) => <option key={label} value={i}>{String(i + 1).padStart(2, '0')} · {label}</option>)}
      </select>
    }>
      <div className="ax-chips">
        {[2, 5, 6, 9].map(i => <button key={i} type="button" aria-pressed={selected === i} onClick={() => applyPreset(i)}>
          {selected === i && <Check size={14} aria-hidden />}{presets[i][0]}
        </button>)}
      </div>
      <div className="ax-axes">
        {axis('行分组', row, column, setRow)}
        <button type="button" aria-label="交换行列" title="交换行列" className="btn" onClick={() => {
          setRow(columnId);
          setColumn(rowId);
        }}><ArrowLeftRight size={16} aria-hidden /></button>
        {axis('列指标', column, row, setColumn)}
      </div>
      {active.includes('rebound') && <Note>回升指第三轮信心评分高于第二轮。任一轮选择“无法判断”的会话单列。</Note>}
      {active.includes('recovery') && <Note>按三轮信心判断分类。第二轮没有下降的会话归入其他变化。三轮中出现“无法判断”的会话单列。</Note>}
      {active.includes('Q02') && <Note>按 Q2 投入点数最高的能力分组，并列最高时同时计入。</Note>}
    </Panel>
    <MatrixPanel key={rowId + columnId} title="交叉分布" sessions={sessions} row={row} column={column} />
  </>;
}

export function Analysis({ page, sessions, workspace }: Sample & { page: PageId; workspace: Workspace }) {
  if (!sessions.length) {
    return <section className="panel ax-empty">当前筛选范围内没有可分析的已完成会话，请调整筛选条件。</section>;
  }
  return (
    <div className="ax-analysis">
      {page === 'expectation' && <Expectations sessions={sessions} />}
      {page === 'concern' && <Concerns sessions={sessions} />}
      {page === 'trust' && <TrustPage sessions={sessions} />}
      {page === 'cross' && <CrossPage sessions={sessions} workspace={workspace} />}
    </div>
  );
}
