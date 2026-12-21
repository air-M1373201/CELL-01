import { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { CheckCircle2, Database, FlaskConical, RotateCcw } from 'lucide-react';
import type { GameSession } from '../game/types';
import './demo.css';
import './overview.css';
import { loadDemo, saveWorkspace, seedDemo, folderOf, type Annotation, type Workspace } from './data';
import { allFolders, fmt, pages, scopeByTime, shift, valid, type Navigate, type Page, type Range, type Status } from './model';
import { Dialog } from './Shared';
import { Filters, Navigation, ranges } from './Navigation';
import { Overview } from './Overview';
import { Analysis } from './Analysis';
import { Activities } from './Activities';
import { Records } from './Records';
import { Exports } from './Exports';

function currentPage(): Page {
  const name=location.hash.slice(1);
  return Object.hasOwn(pages,name) ? name as Page : 'overview';
}

function Settings({workspace:w,total,change,reset}:{
  workspace:Workspace;total:number;change:(n:Range)=>void;reset:()=>void;
}) {
  return <section className="panel preferences">
    <div><h2 className="panel-title"><Database size={18}/>本地演示空间</h2>
      <p>共 {fmt(total)} 份模拟会话，覆盖 {shift(w.anchor,-59)} 至 {w.anchor}。新增答卷也会放在这个时间范围内。</p>
      <p>此页不接收玩家提交。文件夹、复核标记和备注仅保存在此浏览器，请勿录入真实个人信息。</p>
    </div>
    <div className="flexline">
      <div><h2 className="panel-title">默认时间范围</h2><p>打开工作台时自动选择的时间段。更改后立即生效。</p></div>
      <select className="control" aria-label="默认时间范围" value={w.defaultDays??30}
        onChange={e=>change(Number(e.target.value) as Range)}>
        {ranges.map(n=><option value={n} key={n}>近 {n} 天</option>)}
      </select>
    </div>
    <div className="flexline">
      <div><h2 className="panel-title">恢复初始样本</h2><p>以今天为截止日重新生成 60 天的虚拟数据，清除当前演示中的改动。</p></div>
      <button className="btn danger" onClick={reset}><RotateCcw size={15}/>重置演示</button>
    </div>
  </section>;
}

function App() {
  const [{sessions:all,workspace:w},setData]=useState(loadDemo);
  const [page, setPage]=useState(currentPage);
  const [status,setStatus]=useState<Status>();
  const [ids,setIds]=useState<string[]>([]);
  const [days,setDays]=useState<Range>(w.defaultDays??30);
  const [modal, show]=useState<'help'|'reset'>();
  const [saved,setSaved]=useState(true);
  const [notice,notify]=useState<{message:string}>();
  useEffect(()=>{
    try { saveWorkspace(w); setSaved(true); } catch { setSaved(false); }
  },[w]);
  useEffect(()=>{
    function navigateBack(){ setPage(currentPage()); setStatus(undefined); show(undefined); }
    window.addEventListener('popstate',navigateBack);
    window.addEventListener('hashchange',navigateBack);
    return ()=>{
      window.removeEventListener('popstate',navigateBack);
      window.removeEventListener('hashchange',navigateBack);
    };
  },[]);
  useEffect(()=>{
    window.scrollTo(0,0);
    document.title=pages[page]+' · CELL-01 调研管理演示';
  },[page]);
  useEffect(()=>{
    if(!notice) return;
    const timer=window.setTimeout(()=>notify(undefined),2500);
    return ()=>window.clearTimeout(timer);
  },[notice]);

  const go:Navigate=(target,filter)=>{
    if(target!==page) history.pushState(null,'','#'+target);
    setPage(target);
    setStatus(filter);
  };
  function selectFolder(id:string) {
    setIds([id]);
    if(page==='activities') setDays(60);
    go('records');
  }
  function update(next:Workspace,message:string,added?:GameSession) {
    setData({workspace:next,sessions:added?[...all,added]:all});
    setIds(ids.filter(id=>id==='unfiled'||next.folders.some(f=>f.id===id)));
    if(message) notify({message});
  }
  function annotate(id:string,patch:Annotation) {
    update({...w,records:{...w.records,[id]:{...w.records[id],...patch}}},'');
  }
  function reset() {
    setData(seedDemo());
    setIds([]); setDays(30); show(undefined); go('overview');
    notify({message:'已恢复初始演示数据'});
  }

  const {sessions,previous,eligible}=useMemo(()=>{
    const selected=ids.length?all.filter(s=>ids.includes(folderOf(w,s.id))):all;
    const sessions=scopeByTime(selected,w.anchor,days);
    return {sessions,previous:scopeByTime(selected,w.anchor,days,true),eligible:sessions.filter(s=>valid(s,w))};
  },[all,w,days,ids]);
  const folders=ids.length ? allFolders(w).filter(f=>ids.includes(f.id)).map(f=>f.name).join('、') : '全部活动';
  const scope=folders+' · '+shift(w.anchor,1-days)+' 至 '+w.anchor;

  return <>
    <Navigation page={page} go={go} saved={saved} help={()=>show('help')}/>
    <main className="work">
      <div className="head-row">
        <div><h1>{pages[page]}</h1><button title="了解模拟数据" className="demo-badge" onClick={()=>show('help')}>
          <FlaskConical size={14}/>模拟数据</button></div>
        {page!=='settings' && page!=='activities' &&
          <Filters page={page} workspace={w} ids={ids} setIds={setIds} days={days} setDays={setDays} go={go}/>}
      </div>
      {!saved && <div className="warning" role="alert">本地存储不可用。关闭或刷新网页后，本次更改将丢失。</div>}
      {page==='overview' && <Overview sessions={sessions} previous={previous} workspace={w} days={days}
        eligible={eligible} go={go} selectFolder={selectFolder}/>}
      {page==='activities' && <Activities workspace={w} sessions={all} update={update} selectFolder={selectFolder}/>}
      {(page==='records'||page==='messages') && <Records page={page} workspace={w} initialStatus={status}
        sessions={page==='records'?sessions:eligible} annotate={annotate}/>}
      {(page==='expectation'||page==='concern'||page==='trust'||page==='cross') &&
        <Analysis page={page} sessions={eligible} workspace={w}/>}
      {page==='exports' && <Exports workspace={w} sessions={sessions} scope={scope}/>}
      {page==='settings' && <Settings total={all.length} workspace={w} change={n=>{
        setDays(n);update({...w,defaultDays:n},'默认时间范围已更新');
      }} reset={()=>show('reset')}/>}
      <footer>CELL-01　/　演示数据截至 {w.anchor}　·　仅供功能预览</footer>
    </main>
    {modal==='reset' && <Dialog title="重置演示数据？" close={()=>show(undefined)}>
      <p>新增活动、模拟答卷、复核、标签和设置都会被清除。此操作无法撤销，玩家数据不受影响。</p>
      <div className="dialog-actions"><button className="btn" onClick={()=>show(undefined)}>取消</button>
        <button className="btn danger" onClick={reset}>确认重置</button></div>
    </Dialog>}
    {modal==='help' && <Dialog title="工作台使用说明" close={()=>show(undefined)}>
      <h3>这是一份模拟调研</h3>
      <p>样本截止到 {w.anchor}，用于演示管理流程。图表中的数字不能作为实际调研结论，所有操作均保留在本机。</p>
      <h3>从活动开始</h3>
      <p>在「活动管理」创建文件夹，模拟新增答卷。用页面顶部的活动和日期筛选器查看同一批数据。活动管理始终展示所有文件夹。</p>
      <h3>如何理解样本数</h3>
      <p>每次同意参与的体验计一次会话。完成率为完成答卷数除以参与会话数。分析和留言只使用同意参与、已完成且未被排除的答卷。「待复核」仍计入分析。</p>
      <p>日期按会话创建时间统计。趋势按周时，从筛选开始日每七天为一组。总览卡片的小图展示最近至多 14 天。</p>
      <div className="dialog-actions"><button className="btn primary" onClick={()=>show(undefined)}>知道了</button></div>
    </Dialog>}
    {notice && <div role="status" className="toast"><CheckCircle2 size={17}/>{notice.message}</div>}
  </>;
}

createRoot(document.getElementById('demo')!).render(<App/>);
