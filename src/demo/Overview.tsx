import { useEffect, useRef, useState } from 'react';
import {
  ArrowDownRight, ArrowRight, ArrowUpRight, ChevronRight, CircleCheckBig, Clock3,
  Files, Info, Mail, MessagesSquare, UsersRound, Gauge, type LucideIcon,
} from 'lucide-react';
import type { GameSession } from '../game/types';
import { getQuestion, TRUST_STAGES } from '../data/questions';
import { folderOf, type Workspace } from './data';
import { allFolders, fmt, pct, periodSeries, summarize, type Navigate, type Range } from './model';
import { Empty, FolderIcon } from './Shared';

type Series = ReturnType<typeof periodSeries>;
type StatKey = 'count' | 'done' | 'rate' | 'letters';
const stats: { key: StatKey; label: string; icon: LucideIcon; hint: string }[] = [
  { key: 'count', label: '参与会话', icon: UsersRound, hint: '同意参与的会话，每次体验单独计数' },
  { key: 'done', label: '完成答卷', icon: Files, hint: '已完成全部主线任务的会话' },
  { key: 'rate', label: '答卷完成率', icon: CircleCheckBig, hint: '完成答卷数 ÷ 同意参与的会话数' },
  { key: 'letters', label: '公众留言', icon: Mail, hint: '已纳入分析且提交了 Q09 信件的会话' },
];
const colors = ['#2d6afa', '#0bb49e', '#8b6be9', '#f49b43'];

function curve(values: number[], x: (i: number) => number, y: (n: number) => number) {
  // Horizontal tangents at extrema keep narrow confidence bands from overshooting.
  const slope = (i: number) => {
    const a = values[i] - values[i - 1], b = values[i + 1] - values[i];
    return a * b > 0 ? (2 * a * b) / (a + b) : 0;
  };
  return values.map((v,i) => {
    if (i === 0) return 'M' + x(i) + ',' + y(v);
    const h = (x(i) - x(i-1)) / 3;
    return 'C' + [x(i-1) + h, y(values[i-1] + slope(i-1) / 3), x(i) - h, y(v - slope(i) / 3), x(i), y(v)].join(' ');
  }).join('');
}

function Sparkline({ values, color, id }: { values: number[]; color: string; id: string }) {
  const max = Math.max(...values), min = Math.min(...values);
  const path = curve(values, i => 1 + 94 * i / (values.length - 1), n => 30 - 25 * (n - min) / (max - min || 1));
  return <svg aria-hidden className="kpi-spark" viewBox="0 0 96 40" fill="none">
    <defs><linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
      <stop stopColor={color} stopOpacity=".21"/><stop offset="1" stopColor={color} stopOpacity=".01"/>
    </linearGradient></defs>
    <path d={path + 'L95 40H1Z'} fill={'url(#' + id + ')'}/>
    <path d={path} stroke={color} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"/>
  </svg>;
}

function Trend({ series, weekly, setWeekly }: { series: Series; weekly: boolean; setWeekly: (on:boolean)=>void }) {
  const [hover, setHover] = useState<number | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const [w, resize] = useState(620);
  const [shown, toggle] = useState([true, true]);
  useEffect(() => {
    const obs = new ResizeObserver(([target]) => resize(Math.max(235, target.contentRect.width)));
    obs.observe(box.current!);
    return () => obs.disconnect();
  }, []);
  const n = series.length;
  const max = Math.max(1, ...series.map(d => d.count));
  const rough = max / 4;
  const step = [1,2,3,4,5,8,10,15,20,25,30,40,50,60,80,100,120,150,200,300,500].find(t => t >= rough) ?? Math.ceil(rough);
  const l = 33, r = w - 17, bottom = 207;
  const x = (i: number) => n === 1 ? (l+r)/2 : l + (r-l) * i / (n-1);
  const y = (value: number) => bottom - 192 * value / (4 * step);
  const tickCount = Math.max(1, Math.min(n-1, Math.floor((r-l)/67)));
  const ticks = new Set(Array.from({length:tickCount+1},(_,i) => Math.round(i*(n-1)/tickCount)));
  const focus = hover == null ? null : Math.min(hover, n - 1);
  return <section className="panel ov-chart">
    <div className="flexline"><h2 className="panel-title">参与趋势</h2>
      <div className="ov-switch">{['按日','按周'].map((v,i)=>
        <button key={v} aria-pressed={weekly === !!i} onClick={()=>{setHover(null);setWeekly(!!i);}}>{v}</button>)}</div>
    </div>
    <div className="ov-legend">{['参与会话','完成答卷'].map((label,i)=>
      <button key={label} aria-pressed={shown[i]} onClick={() => {
        if (shown[1-i]) toggle(shown.map((v,j) => j === i ? !v : v));
      }}><i style={{background:colors[i]}}/>{label}</button>)}</div>
    <div className="ov-plot" ref={box}>
      <svg viewBox={'0 0 ' + w + ' 244'} width="100%" height="244" role="group" tabIndex={0}
        aria-label="参与趋势，使用左右方向键逐个查看数据"
        onPointerMove={e => {
          const pos = e.clientX - e.currentTarget.getBoundingClientRect().left;
          setHover(Math.max(0, Math.min(n-1, Math.round((pos-l)/(r-l)*(n-1)))));
        }}
        onFocus={() => setHover(n-1)} onBlur={() => setHover(null)} onPointerLeave={() => setHover(null)}
        onKeyDown={e => {
          if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
            e.preventDefault();
            setHover(Math.max(0,Math.min(n-1,(focus ?? n-1) + (e.key === 'ArrowRight' ? 1 : -1))));
          } else if (e.key === 'Escape') setHover(null);
        }}>
        {[0,1,2,3,4].map(i => <g key={i}>
          <line x1={l} x2={r} y1={y(i*step)} y2={y(i*step)} stroke="#dde5f0" strokeDasharray={i ? '4 4' : undefined}/>
          <text x={l-10} y={y(i*step)+4} textAnchor="end">{i*step}</text>
        </g>)}
        {[...ticks].map(i => <text key={i} x={x(i)} y={233} textAnchor="middle">{series[i].date}</text>)}
        {focus != null && <line x1={x(focus)} x2={x(focus)} y1={15} y2={bottom}
          stroke="#93a8c8" strokeDasharray="3 3"/>}
        {(['count','done'] as const).map((key,i) => {
          if (!shown[i]) return null;
          const path = curve(series.map(d=>d[key]),x,y);
          return <g key={key}>
            <defs><linearGradient id={'trend-' + key} x1="0" x2="0" y1="0" y2="1">
              <stop stopColor={colors[i]} stopOpacity={i ? .12 : .18}/>
              <stop offset="1" stopColor={colors[i]} stopOpacity=".005"/>
            </linearGradient></defs>
            <path d={path+'L'+r+','+bottom+'H'+l+'Z'} fill={'url(#trend-' + key + ')'}/>
            <path d={path} fill="none" stroke={colors[i]} strokeWidth="2.6" strokeLinecap="round"/>
            {series.map((d,j) => focus === j || n <= 8 ?
              <circle key={j} cx={x(j)} cy={y(d[key])} r={focus === j ? 5 : 3.5} fill={colors[i]} stroke="white" strokeWidth="2"/> : null)}
          </g>;
        })}
      </svg>
      {focus != null && <div className="ov-tip" role="status" style={{left:Math.max(1, Math.min(w - 152, x(focus) + (x(focus) > w/2 ? -163 : 14)))}}>
        <b>{series[focus].label}</b>
        <div>参与会话 <strong>{series[focus].count}</strong></div>
        <div>完成答卷 <strong>{series[focus].done}</strong></div>
      </div>}
    </div>
  </section>;
}

function Directions({ rows, go }: { rows: GameSession[]; go: Navigate }) {
  const [hover,set] = useState<number | null>(null);
  const counts = getQuestion('Q01').options.map(o => ({ label:o.label,
    count:rows.filter(s => s.answers.Q01?.optionIds[0] === o.id).length }));
  let offset=0;
  return <section className="panel ov-chart ov-directions">
    <div className="flexline">
      <h2 className="panel-title">研究方向分布</h2>
      <button className="icon-btn" title="查看公众期待" aria-label="查看公众期待" onClick={() => go('expectation')}><ChevronRight size={19}/></button>
    </div>
    {!rows.length ? <Empty/> : <div className="ov-donut-layout">
      <div className="ov-ring">
        <svg viewBox="0 0 180 180" role="img" aria-label="四个研究方向的选择比例">
          {counts.map((d,i) => {
            const part = d.count / rows.length * 100;
            const start = offset;
            offset += part;
            const gap = part >= 100 ? 0 : Math.min(.65, part*.08);
            return d.count > 0 ? <circle key={i} cx="90" cy="90" r="73" fill="none" pathLength="100"
              transform="rotate(-90 90 90)" stroke={colors[i]} strokeWidth={hover === i ? 28 : 23}
              opacity={hover == null || i === hover ? 1 : .43}
              strokeDasharray={(part-gap) + ' ' + (100-part+gap)} strokeDashoffset={-(start + gap/2)}
              onMouseEnter={() => set(i)} onMouseLeave={() => set(null)}/> : null;
          })}
        </svg>
        <div><strong>{fmt(hover == null ? rows.length : counts[hover].count)}</strong>
        <span>{hover == null ? '纳入分析' : counts[hover].label}</span></div>
      </div>
      <div className="ov-dist">
        {counts.map((d,i) => <div key={d.label} tabIndex={0} onFocus={() => set(i)} onBlur={() => set(null)}
          onMouseEnter={()=>set(i)} onMouseLeave={()=>set(null)} className={hover===i ? 'active' : ''}>
          <i style={{background:colors[i]}}/><span>{d.label}</span><b>{fmt(d.count)}</b><em>{pct(d.count,rows.length)}</em>
        </div>)}
      </div>
    </div>}
  </section>;
}

interface Props {
  sessions: GameSession[]; previous: GameSession[]; eligible: GameSession[]; workspace: Workspace;
  days: Range; go: Navigate; selectFolder:(id:string)=>void;
}

export function Overview({sessions,previous,eligible,workspace:w,days,go,selectFolder}:Props) {
  const [weekly,setWeekly]=useState(false);
  const current = summarize(sessions,w), before=summarize(previous,w);
  const daily = periodSeries(sessions,w,w.anchor,days,false);
  const folders = allFolders(w).map((f,i) => ({...f,i,...summarize(sessions.filter(s => folderOf(w,s.id)===f.id),w)}))
    .filter(f=>f.count).sort((a,b)=>b.count-a.count);
  const compare = days < 60 && before.count > 0;
  const trust = TRUST_STAGES.map(stage => {
    const scores = eligible.flatMap(s => {
      const score=s.answers[stage.questionId]?.answerData.trustScore;
      return typeof score === 'number' ? [score] : [];
    });
    return {label:stage.shortLabel, n:scores.length, avg:scores.length ? scores.reduce((a,b)=>a+b,0)/scores.length : 0};
  });
  const targets: (()=>void)[]=[()=>go('records','consented'),()=>go('records','completed'),()=>go('records','consented'),()=>go('messages')];
  return <div className="ov-body">
    <div className="ov-stats">
      {stats.map(({key,label,icon:Icon,hint},i)=>{
        const delta = key === 'rate' ? current.rate - before.rate : (current[key]-before[key]) * 100 / before[key];
        const Arrow = delta < 0 ? ArrowDownRight : ArrowUpRight;
        const values = daily.slice(-14).map(d => d[key]);
        return <button key={key} className="panel ov-stat" onClick={targets[i]} title={hint}>
          <span className="ov-caption"><span className={'stat-icon color-'+i}><Icon size={18}/></span>{label}</span>
          <strong>{key==='rate' ? current.count ? current.rate.toFixed(1)+'%' : '—' : fmt(current[key])}</strong>
          <span className="ov-delta">{compare && Number.isFinite(delta) ?
            <><span className={delta<0?'down':''}><Arrow size={14}/>{Math.abs(delta).toFixed(1)}{key==='rate'?' 个百分点':'%'}</span> 较前{days}天</>
            : '近 '+days+' 天'}</span>
          <Sparkline values={values} color={colors[i]} id={'spark-'+i}/>
        </button>;
      })}
    </div>
    <div className="ov-grid">
      <Trend series={weekly ? periodSeries(sessions,w,w.anchor,days,true) : daily} weekly={weekly} setWeekly={setWeekly}/>
      <Directions rows={eligible} go={go}/>
      <section className="panel ov-table">
        <div className="flexline"><h2 className="panel-title">活动概览</h2><button className="link-btn" onClick={()=>go('activities')}>全部活动 <ArrowRight size={15}/></button></div>
        <div className="table-scroll"><table><thead><tr><th>活动名称</th><th>参与</th><th>完成</th><th>完成率</th><th/></tr></thead>
          <tbody>{folders.map(f=><tr key={f.id}>
            <td><button onClick={()=>selectFolder(f.id)}><FolderIcon i={f.i}/>{f.name}</button></td>
            <td>{fmt(f.count)}</td><td>{fmt(f.done)}</td><td><span className="ov-progress"><i style={{width:f.rate+'%'}}/></span>{f.rate.toFixed(1)}%</td>
            <td><button aria-label={'查看'+f.name+'答卷'} onClick={()=>selectFolder(f.id)}><ChevronRight size={15}/></button></td>
          </tr>)}</tbody>
        </table></div>
        {!folders.length && <Empty/>}
      </section>
      <section className="panel ov-trust">
        <div className="flexline"><h2 className="panel-title">三轮信心变化</h2><button className="link-btn" onClick={()=>go('trust')}>详细分析 <ArrowRight size={15}/></button></div>
        <div className="ov-sub"><Info size={14}/>各轮均值，满分 5 分，无法判断单列</div>
        {trust.map((s,i)=><div className="ov-level" key={s.label}>
          <div><span>{s.label}<small>n = {fmt(s.n)}</small></span><b>{s.n?s.avg.toFixed(2):'—'}</b></div>
          <div className="ov-meter"><i style={{width:s.avg * 20+'%',background:colors[[0,3,1][i]]}}/></div>
        </div>)}
      </section>
    </div>
    <div className="panel ov-foot">
      <span><Clock3/>平均完成时间 <b>{current.done? Math.floor(current.duration/60)+' 分 '+current.duration%60+' 秒' : '—'}</b></span>
      <span><MessagesSquare/>愿意访谈 <b>{fmt(current.interview)}</b></span>
      <button onClick={()=>go('records','flagged')}><Gauge/>待复核答卷 <b>{fmt(current.flagged)}</b><ChevronRight/></button>
    </div>
  </div>;
}
