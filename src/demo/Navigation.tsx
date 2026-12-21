import { useEffect, useRef, useState } from 'react';
import {
  CalendarDays, ChevronDown, ChevronRight, CircleHelp, ClipboardList, Download, FileDown,
  Folders, LayoutGrid, Mail, PanelLeft, Settings2, ShieldCheck, Sparkles, TriangleAlert,
  ChartNoAxesCombined, X, type LucideIcon,
} from 'lucide-react';
import { allFolders, pages, shift, type Page, type Range, type Navigate } from './model';
import type { Workspace } from './data';

const icons: Record<Page, LucideIcon> = {
  overview: LayoutGrid, activities: Folders, records: ClipboardList, messages: Mail,
  expectation: Sparkles, concern: TriangleAlert, trust: ShieldCheck,
  cross: ChartNoAxesCombined, exports: FileDown, settings: Settings2,
};
const sections: [string, Page[]][] = [
  ['工作空间', ['overview','activities','records','messages']],
  ['调研分析', ['expectation','concern','trust','cross']],
  ['管理工具', ['exports','settings']],
];

function Logo() {
  return <svg width="41" height="41" viewBox="0 0 44 44" fill="none" aria-hidden="true">
    <defs>
      <linearGradient id="aura" x1="0" y1="0" x2=".6" y2="1">
        <stop stopColor="#80faff"/><stop offset="1" stopColor="#5681ff"/>
      </linearGradient>
    </defs>
    <path d="M36 13C32 5 20 0 10 9S-1 31 13 38c10 6 25 0 27-14" stroke="url(#aura)" strokeWidth="3.2" strokeLinecap="round"/>
    <path d="M28 13C21 8 13 14 12 22S23 36 30 30s3-13-2-17Z" stroke="#68baff" strokeWidth="2"/>
    <circle cx="22" cy="22" r="4.5" fill="#78e8fc"/>
    <circle cx="39" cy="17.5" r="3.4" fill="#77eff7"/>
  </svg>;
}

function Strands() {
  return <svg className="strands" viewBox="0 0 220 106" aria-hidden="true">
    {Array.from({length:16},(_,i) =>
      <path key={i} d={'M-20 ' + (i*1.9+43) + ' C63 ' + (i*5-19) + ' 120 ' + (156-i*5) + ' 245 ' + (i*6-27)}
        fill="none" stroke={i<8?'#578dff':'#43c3fc'} strokeWidth=".8" strokeOpacity={.14+Math.abs(i-8)*.04}/>)}
    {[[22,44],[152,62],[200,27],[61,33],[102,76],[180,77]].map(([x,y],i)=>
      <circle key={i} cx={x} cy={y} r={i%3+1} fill="#82c6fc"/>)}
  </svg>;
}

type NavProps = { page:Page; go:Navigate; saved:boolean; help:()=>void };
export function Sidebar({page,go,close}:{page:Page;go:Navigate;close?:()=>void}) {
  return <div className="side-inner">
    <div className="side-logo"><Logo/><div><b>CELL-01</b><span>调研管理系统</span></div>
      {close && <button className="icon-btn" aria-label="关闭导航" onClick={close}><X size={19}/></button>}
    </div>
    <nav aria-label="工作台导航">{sections.map(([title,items]) =>
      <div className="side-nav" key={title}><div className="side-title">{title}</div>
        {items.map(key => {
          const Icon = icons[key];
          return <button key={key} title={pages[key]} aria-current={key===page?'page':undefined}
            onClick={()=>go(key)} aria-label={pages[key]}><Icon size={18}/><span>{pages[key]}</span></button>;
        })}
      </div>)}
    </nav>
    <div className="side-bottom"><Strands/><span><b>iGEM</b> Human Practices</span></div>
  </div>;
}

export function Navigation({ page,go,saved,help }:NavProps) {
  const drawer = useRef<HTMLDialogElement>(null);
  return <>
    <aside className="side"><Sidebar page={page} go={go}/></aside>
    <dialog className="side drawer" aria-label="主导航" ref={drawer} onClick={e=>{
      if(e.target === drawer.current) drawer.current.close();
    }}>
      <Sidebar page={page} close={()=>drawer.current?.close()} go={p=>{drawer.current?.close();go(p);}}/>
    </dialog>
    <header className="topbar">
      <button className="icon-btn" aria-label="切换导航" onClick={()=>{
        if(window.matchMedia('(max-width: 920px)').matches) drawer.current?.showModal();
        else document.getElementById('demo')!.classList.toggle('compact');
      }}><PanelLeft size={19}/></button>
      <i/><span className="crumb">研究工作台 <ChevronRight size={14}/></span><b>{pages[page]}</b>
      <span className={'storage'+(saved?'':' temp')}><span/>{saved?'已保存到本机':'仅本次有效'}</span>
      <button className="icon-btn" aria-label="使用帮助" title="使用帮助" onClick={help}><CircleHelp size={19}/></button>
      <i/><button className="profile" onClick={()=>go('settings')} aria-label="研究人员设置">
        <b>HP</b><span>研究人员</span><ChevronDown size={14}/></button>
    </header>
  </>;
}

export const ranges: Range[] = [7,14,30,60];
type FilterProps = {
  workspace:Workspace; ids:string[]; setIds:(value:string[])=>void;
  days:Range; setDays:(value:Range)=>void; page:Page; go:Navigate;
};
export function Filters({workspace,ids,setIds,days,setDays,page,go}:FilterProps) {
  const [open, show] = useState(false);
  const menu = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const folders = allFolders(workspace);
  const label = ids.length ? ids.length===1 ? folders.find(f=>f.id===ids[0])?.name : ids.length+' 个活动' : '全部活动';
  useEffect(()=>{
    if(!open) return;
    function outside(e:Event) {
      if(!menu.current?.contains(e.target as Node)) show(false);
    }
    function escape(e:KeyboardEvent) {
      if(e.key==='Escape'){show(false);trigger.current?.focus();}
    }
    document.addEventListener('pointerdown',outside);
    document.addEventListener('focusin',outside);
    document.addEventListener('keydown',escape);
    return ()=>{
      document.removeEventListener('pointerdown',outside);
      document.removeEventListener('focusin',outside);
      document.removeEventListener('keydown',escape);
    };
  },[open]);
  return <div className="filters">
    <div className="filter-menu" ref={menu}>
      <button ref={trigger} className="btn" onClick={()=>show(!open)} aria-expanded={open}
        aria-label={'筛选活动，'+label}><Folders size={16}/><span>{label}</span><ChevronDown size={14}/></button>
      {open && <div className="filter-list panel">
        <div className="flexline"><b>选择活动</b><button className="link-btn" onClick={()=>setIds([])}>全部活动</button></div>
        {folders.map(f=><label key={f.id}><input type="checkbox" checked={ids.includes(f.id)}
          onChange={e=>setIds(e.target.checked?[...ids,f.id]:ids.filter(id=>id!==f.id))}/>{f.name}</label>)}
        <div className="flexline"><small>{ids.length?'已选 '+ids.length+' 项':'默认显示全部'}</small>
          <button className="link-btn" onClick={()=>show(false)}>完成</button></div>
      </div>}
    </div>
    <label className="btn range-btn" title={shift(workspace.anchor,1-days)+' 至 '+workspace.anchor}>
      <CalendarDays size={16}/>近 {days} 天<ChevronDown size={14}/>
      <select value={days} aria-label="时间范围" onChange={e=>setDays(Number(e.target.value) as Range)}>
        {ranges.map(n=><option key={n} value={n}>近 {n} 天</option>)}
      </select>
    </label>
    {page!=='exports' && <button className="btn primary export-btn" onClick={()=>go('exports')} aria-label="导出数据">
      <Download size={16}/><span>导出数据</span>
    </button>}
  </div>;
}
