import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { ArrowRight, CirclePause, CirclePlay, FilePlus2, FolderPlus, Inbox, Pencil, Trash2 } from 'lucide-react';
import type { GameSession } from '../game/types';
import { createSample, folderOf, type Folder, type Workspace } from './data';
import { fmt, removeFolder, shift, summarize } from './model';
import { Dialog, FolderIcon } from './Shared';
import './activities.css';

interface Props {
  workspace: Workspace;
  sessions: GameSession[];
  update: (next: Workspace, message: string, added?: GameSession) => void;
  selectFolder: (id: string) => void;
}

type Modal = { kind: 'new' } | { kind: 'rename' | 'remove'; folder: Folder };

function normalized(name: string) {
  return name.trim().normalize('NFKC').toLowerCase();
}

// Keep simulated submissions inside the displayed day, even if the saved snapshot is reopened later.
function sampleTime(w: Workspace): string {
  const last = w.samples?.at(-1);
  const start = Date.parse(w.anchor + 'T21:30:00');
  const end = Date.parse(w.anchor + 'T23:59:59.999');
  const next = last ? Math.max(start, Date.parse(last.at) + 60_000) : start;
  return new Date(Math.min(next, end)).toISOString();
}

export function Activities({ workspace, sessions, update, selectFolder }: Props) {
  const [modal, setModal] = useState<Modal | null>(null);
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const { folders } = workspace;
  const grouped = useMemo(() => {
    const groups = new Map<string, GameSession[]>();
    for (const s of sessions) {
      const id = folderOf(workspace, s.id);
      if (!groups.has(id)) groups.set(id, []);
      groups.get(id)!.push(s);
    }
    return groups;
  }, [sessions, workspace]);

  useEffect(() => {
    if (modal && modal.kind !== 'remove') input.current?.select();
  }, [modal]);

  function open(action: Modal) {
    setName(action.kind === 'rename' ? action.folder.name : '');
    setError('');
    setModal(action);
  }

  function saveName(event: FormEvent) {
    event.preventDefault();
    if (!modal || modal.kind === 'remove') return;
    const next = name.trim();
    const key = normalized(next);
    const existing = modal.kind === 'rename' ? modal.folder.id : null;
    if (!next) return setError('请输入活动名称。');
    if (key === '未分类' || key === '全部活动' || folders.some(f => f.id !== existing && normalized(f.name) === key)) {
      return setError('这个名称已在使用，请换一个名称。');
    }
    if (modal.kind === 'new') {
      const base = 'activity-' + Date.now().toString(36);
      let id = base;
      for (let i = 1; folders.some(f => f.id === id); i++) id = base + '-' + i;
      const folder = { id, name: next, paused: false, createdAt: new Date().toISOString() };
      update({ ...workspace, folders: [...folders, folder] }, '已新建活动“' + next + '”');
    } else {
      update({ ...workspace, folders: folders.map(f => f.id === existing ? { ...f, name: next } : f) }, '活动名称已更新');
    }
    setModal(null);
  }

  function toggle(folder: Folder) {
    const next = folders.map(f => f.id === folder.id ? { ...f, paused: !f.paused } : f);
    update({ ...workspace, folders: next }, folder.paused ? '已恢复模拟录入' : '已暂停模拟录入');
  }

  function add(folder: Folder) {
    if (folder.paused) return;
    const samples = workspace.samples ?? [];
    const serial = 1 + samples.reduce((max, sample) => Math.max(max, sample.serial), 0);
    const at = sampleTime(workspace);
    const added = createSample(at, serial);
    update({
      ...workspace, samples: [...samples, { at, serial }],
      records: { ...workspace.records, [added.id]: { folderId: folder.id } },
    }, '已向“' + folder.name + '”添加 1 份模拟答卷', added);
  }

  return <div className="act-view">
    <div className="act-toolbar">
      <div className="act-heading">
        <h2 className="panel-title">活动文件夹 <span>{fmt(folders.length)}</span></h2>
        <p>近 60 天 · {shift(workspace.anchor, -59)} 至 {workspace.anchor}</p>
      </div>
      <button className="btn primary" onClick={() => open({ kind: 'new' })}><FolderPlus size={17}/>新建活动</button>
    </div>

    <div className="act-grid">
      {folders.map((folder, i) => {
        const stats = summarize(grouped.get(folder.id) ?? [], workspace);
        return <section key={folder.id} className="panel act-card" aria-label={folder.name}>
          <div className="act-card-head">
            <FolderIcon i={i}/>
            <h3 title={folder.name}>{folder.name}</h3>
            <span className={'act-status' + (folder.paused ? ' act-paused' : '')}>{folder.paused ? '已暂停' : '录入中'}</span>
            <div className="act-tools">
              <button className="icon-btn" title="重命名" aria-label={'重命名' + folder.name}
                onClick={() => open({ kind: 'rename', folder })}><Pencil size={16}/></button>
              <button className="icon-btn act-delete" title="移除活动" aria-label={'移除' + folder.name}
                onClick={() => open({ kind: 'remove', folder })}><Trash2 size={16}/></button>
            </div>
          </div>
          <dl className="act-stats">
            <div><dt>参与</dt><dd>{fmt(stats.count)}</dd></div>
            <div><dt>已完成</dt><dd>{fmt(stats.done)}</dd></div>
            <div><dt>完成率</dt><dd>{stats.count ? stats.rate.toFixed(1) + '%' : '—'}</dd></div>
            <div><dt>待复核</dt><dd className={stats.flagged ? 'act-flag' : ''}>{fmt(stats.flagged)}</dd></div>
          </dl>
          <div className="act-actions">
            <button className="btn" disabled={folder.paused} onClick={() => add(folder)}>
              <FilePlus2 size={15}/>模拟新增答卷
            </button>
            <button className="act-toggle" onClick={() => toggle(folder)}>
              {folder.paused ? <CirclePlay size={16}/> : <CirclePause size={16}/>}
              {folder.paused ? '恢复录入' : '暂停录入'}
            </button>
            <button className="link-btn" onClick={() => selectFolder(folder.id)}>查看答卷<ArrowRight size={15}/></button>
          </div>
        </section>;
      })}
    </div>

    <section className="panel act-inbox" aria-label="未分类">
      <span className="act-inbox-icon"><Inbox size={20}/></span>
      <div>
        <h3>未分类 <span>{fmt(grouped.get('unfiled')?.length ?? 0)} 条记录</span></h3>
        <p>移除活动后，原有记录会保留在这里。</p>
      </div>
      <button className="link-btn" onClick={() => selectFolder('unfiled')}>查看答卷<ArrowRight size={15}/></button>
    </section>

    {modal && modal.kind !== 'remove' && <Dialog title={modal.kind === 'new' ? '新建活动' : '重命名活动'} close={() => setModal(null)}>
      <form onSubmit={saveName} className="act-form">
        <label>活动名称
          <input className="control" ref={input} value={name} placeholder="例如，校园开放日" autoComplete="off"
            aria-invalid={!!error} aria-describedby={error ? 'act-name-error' : undefined}
            onChange={e => { setName(e.target.value); setError(''); }}/>
        </label>
        {error && <p role="alert" id="act-name-error">{error}</p>}
        <div className="dialog-actions">
          <button type="button" className="btn" onClick={() => setModal(null)}>取消</button>
          <button type="submit" className="btn primary">{modal.kind === 'new' ? '创建活动' : '保存名称'}</button>
        </div>
      </form>
    </Dialog>}
    {modal?.kind === 'remove' && <Dialog title="移除活动？" close={() => setModal(null)}>
      <p className="act-confirm">移除“{modal.folder.name}”后，{fmt(grouped.get(modal.folder.id)?.length ?? 0)} 条记录
        将转入“未分类”。答卷、标签和笔记都会保留。</p>
      <div className="dialog-actions">
        <button className="btn" onClick={() => setModal(null)}>取消</button>
        <button className="btn danger" onClick={() => {
          update(removeFolder(workspace, modal.folder.id), '已移除活动，原有记录已转入未分类');
          setModal(null);
        }}>确认移除</button>
      </div>
    </Dialog>}
  </div>;
}
