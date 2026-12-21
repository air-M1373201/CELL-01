import { useState } from 'react';
import { ChartColumn, Check, CircleAlert, CircleCheck, Download, FileJson, Mail, Table2, type LucideIcon } from 'lucide-react';
import type { GameSession } from '../game/types';
import { downloadCsv, downloadJson, exportStamp } from '../services/exportCsv';
import type { Workspace } from './data';
import { fmt } from './model';
import { exportModes, hasLetter, makeBackup, makeCsv, rowsForExport, type ExportMode, type FileKind } from './exportData';
import './exports.css';

interface Props {
  workspace: Workspace;
  sessions: GameSession[];
  scope: string;
}

const files: { kind: FileKind; title: string; description: string; icon: LucideIcon }[] = [
  { kind: 'answers', title: '逐卷明细', description: '每份答卷一行，含活动、原始选项、呈现顺序、复核状态和备注。', icon: Table2 },
  { kind: 'letters', title: '公众信件', description: '仅导出实际提交的信件，附收藏、标签、访谈意愿与体验反馈。', icon: Mail },
  { kind: 'statistics', title: '问卷统计', description: '各题选项分布、能力投入均值、信心变化与恢复率、前后授权变化。', icon: ChartColumn },
  { kind: 'json', title: '完整答卷', description: '保留答卷原始结构、作答时间、关联活动及全部复核标记。', icon: FileJson },
];

const descriptions: Record<ExportMode, string> = {
  eligible: '已完成，剔除人工排除的答卷',
  consented: '含进行中和已排除的答卷',
  completed: '含已排除的完成答卷',
};

export function Exports({ workspace, sessions, scope }: Props) {
  const [mode, setMode] = useState<ExportMode>('eligible');
  const [notice, setNotice] = useState<{ message: string; error: boolean; scope: string }>();
  const options = (Object.keys(exportModes) as ExportMode[]).map(id => ({
    id, sessions: rowsForExport(sessions, workspace, id),
  }));
  const selected = options.find(o => o.id === mode)!.sessions;
  const letterCount = selected.filter(hasLetter).length;
  function prepare(kind: FileKind, title: string) {
    const input = { sessions, workspace, scope, mode };
    const name = `CELL-01-模拟数据-${title}-${exportModes[mode]}-${exportStamp()}`;
    try {
      if (kind === 'json') downloadJson(name + '.json', makeBackup(input));
      else downloadCsv(name + '.csv', makeCsv(kind, input));
      setNotice({ message: `已生成「${title}」文件，请在浏览器下载记录中查看。`, error: false, scope });
    } catch {
      setNotice({ message: '生成或下载文件失败，请检查浏览器下载设置后重试。', error: true, scope });
    }
  }
  return (
    <div className="ex-page">
      <section className="panel ex-panel" aria-labelledby="ex-scope-title">
        <header className="ex-heading">
          <h2 className="panel-title" id="ex-scope-title">导出范围</h2>
          <span className="ex-simulation">模拟数据</span>
        </header>
        <p className="ex-scope">{scope}</p>
        <div className="ex-options" role="group" aria-label="选择导出样本口径">
          {options.map(o => (
            <button key={o.id} type="button" aria-pressed={mode === o.id}
              onClick={() => { setMode(o.id); setNotice(undefined); }}>
              <span className="ex-label">
                <span className="ex-checkbox" aria-hidden>{mode === o.id && <Check size={13} strokeWidth={3} />}</span>
                {exportModes[o.id]}
              </span>
              <b>{fmt(o.sessions.length)} <small>份</small></b>
              <span className="ex-helper">{descriptions[o.id]}</span>
            </button>
          ))}
        </div>
      </section>
      <section className="panel ex-panel" aria-labelledby="ex-files-title">
        <header className="ex-heading">
          <h2 className="panel-title" id="ex-files-title">选择文件</h2>
          <span className="ex-caption">{fmt(selected.length)} 份答卷 · {fmt(letterCount)} 封信件</span>
        </header>
        {!selected.length && <div className="ex-message">当前范围内暂无符合条件的答卷，请调整筛选条件。</div>}
        {notice && notice.scope === scope && (
          <div className={'ex-message ' + (notice.error ? 'ex-error' : 'ex-success')} role={notice.error ? 'alert' : 'status'}>
            {notice.error ? <CircleAlert size={16} /> : <CircleCheck size={16} />}{notice.message}
          </div>
        )}
        {files.map(({ kind, title, description, icon: Icon }) => {
          const format = kind === 'json' ? 'JSON' : 'CSV';
          const empty = !(kind === 'letters' ? letterCount : selected.length);
          return (
            <div className="ex-file" key={kind}>
              <span className={'ex-icon ex-' + kind}><Icon size={21} strokeWidth={1.8} aria-hidden /></span>
              <div>
                <h3>{title} <span>{format}</span></h3>
                <p>{description}</p>
              </div>
              <button type="button" className="btn ex-download" disabled={empty}
                aria-label={`下载${title} ${format}`} onClick={() => prepare(kind, title)}>
                <Download size={15} aria-hidden />{kind === 'letters' && empty ? '暂无信件' : '下载'}
              </button>
            </div>
          );
        })}
        <p className="ex-foot">仅在此浏览器生成文件。CSV 使用 UTF-8 编码，下载的文件均标有“模拟数据”。</p>
      </section>
    </div>
  );
}
