import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  ArrowDownWideNarrow, ArrowUpRight, Ban, Check, ChevronLeft, ChevronRight,
  CircleCheck, ClipboardList, Flag, Folder, FolderInput, Inbox, Mail, MessageSquare,
  PencilLine, Search, Star, StickyNote, Tag, X,
} from 'lucide-react';
import { TOTAL_QUESTIONS } from '../data/chapters';
import { getQuestion, MAIN_QUESTIONS, QUESTIONS, UPGRADE_AREAS } from '../data/questions';
import type { GameSession, QuestionDef } from '../game/types';
import { folderOf, reviewOf, type Annotation, type Workspace } from './data';
import { fmt, type Status as RecordFilter } from './model';
import './records.css';

type Review = NonNullable<Annotation['review']>;
type Props = {
  page: 'records' | 'messages';
  sessions: GameSession[];
  workspace: Workspace;
  annotate: (id: string, patch: Annotation) => void;
  initialStatus?: RecordFilter;
};
type ItemProps = Pick<Props, 'workspace' | 'annotate'> & { session: GameSession };

const reviews = {
  normal: { label: '正常', Icon: CircleCheck },
  flagged: { label: '待复核', Icon: Flag },
  excluded: { label: '已排除', Icon: Ban },
};
const statuses = { completed: '已完成', in_progress: '进行中', declined: '未同意' };
const willingness = { yes: '愿意', no: '暂不愿意', unsure: '暂不确定', '': '未填写' };
const dateTime = new Intl.DateTimeFormat('zh-CN', {
  year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false,
});

function stamp(iso: string | null) {
  return iso ? dateTime.format(new Date(iso)) : '—';
}

function elapsed(s: GameSession) {
  if (!s.startedAt || !s.completedAt) return null;
  return Math.max(0, Math.round((Date.parse(s.completedAt) - Date.parse(s.startedAt)) / 1000));
}

function duration(s: GameSession) {
  const seconds = elapsed(s);
  if (seconds === null) return '—';
  return `${Math.floor(seconds / 60)} 分 ${String(seconds % 60).padStart(2, '0')} 秒`;
}

function folderName(workspace: Workspace, id: string) {
  return workspace.folders.find(f => f.id === folderOf(workspace, id))?.name ?? '未分类';
}

function progress(s: GameSession) {
  const groups = new Set(MAIN_QUESTIONS.map(q => q.number));
  for (const q of MAIN_QUESTIONS) if (!s.answers[q.id]) groups.delete(q.number);
  return groups.size;
}

function letter(s: GameSession) {
  const answer = s.answers.Q09;
  return !answer?.skipped ? answer?.answerText.trim() : '';
}

function feedback(s: GameSession) {
  return s.followUp?.feedback.trim();
}

function answerText(session: GameSession, question: QuestionDef) {
  const answer = session.answers[question.id];
  if (!answer) return '未作答';
  if (answer.skipped) return '已跳过';
  if (question.id === 'Q02' && answer.answerData.allocation) {
    const values = answer.answerData.allocation as Record<string, number>;
    return UPGRADE_AREAS.map(a => `${a.title} ${values[a.id] ?? 0} 点`).join('、');
  }
  return answer.answerText || answer.optionLabels.join('、');
}

function ReviewMark({ value }: { value: Review }) {
  const { label, Icon } = reviews[value];
  return <span className={`rec-mark rec-${value}`}><Icon size={14} />{label}</span>;
}

function Status({ session }: { session: GameSession }) {
  return (
    <span className={`rec-status rec-${session.status}`}>
      {statuses[session.status]}
      {session.status === 'in_progress' && ` ${progress(session)}/${TOTAL_QUESTIONS}`}
    </span>
  );
}

function Pagination({ page, total, size, change }: {
  page: number; total: number; size: number; change: (value: number) => void;
}) {
  const count = Math.ceil(total / size);
  const first = Math.max(1, Math.min(page - 2, count - 4));
  const numbers = Array.from({ length: Math.min(count, 5) }, (_, i) => first + i);
  return (
    <nav className="rec-pagination" aria-label="翻页">
      <span>共 {fmt(total)} 条<span className="rec-pages"> · 第 {page} / {count} 页</span></span>
      <div>
        <button type="button" aria-label="上一页" disabled={page === 1} onClick={() => change(page - 1)}>
          <ChevronLeft size={16} />
        </button>
        {first > 1 && (
          <button type="button" className="rec-page-edge" aria-label="第一页" onClick={() => change(1)}>1</button>
        )}
        {first > 2 && <span className="rec-page-edge">…</span>}
        {numbers.map(n => (
          <button type="button" key={n} aria-current={n === page ? 'page' : undefined} onClick={() => change(n)}>{n}</button>
        ))}
        {first + 5 < count && <span className="rec-page-edge">…</span>}
        {first + 4 < count && (
          <button type="button" className="rec-page-edge" aria-label="最后一页" onClick={() => change(count)}>{count}</button>
        )}
        <button type="button" aria-label="下一页" disabled={page === count} onClick={() => change(page + 1)}>
          <ChevronRight size={16} />
        </button>
      </div>
    </nav>
  );
}

function RecordTable({ items, workspace, inspect }: {
  items: GameSession[]; workspace: Workspace; inspect: (id: string) => void;
}) {
  return (
    <table className="rec-table" aria-label="答卷列表">
      <thead>
        <tr>
          <th>答卷编号 / 时间</th><th>活动文件夹</th><th>研究方向</th><th>作答状态</th>
          <th>完成用时</th><th>审核标记</th><th>操作</th>
        </tr>
      </thead>
      <tbody>
        {items.map(s => (
          <tr key={s.id}>
            <td className="rec-identity">
              <button type="button" className="rec-id" onClick={() => inspect(s.id)}>{s.participantId}</button>
              <time>{stamp(s.startedAt ?? s.createdAt)}</time>
            </td>
            <td className="rec-activity">
              <span className="rec-meta"><Folder size={14} />{folderName(workspace, s.id)}</span>
            </td>
            <td data-label="方向">{s.answers.Q01?.optionLabels[0] ?? '—'}</td>
            <td><Status session={s} /></td>
            <td data-label="用时" className="rec-duration">{duration(s)}</td>
            <td title={workspace.records[s.id]?.reason}><ReviewMark value={reviewOf(workspace, s.id)} /></td>
            <td className="rec-open">
              <button type="button" className="rec-link" aria-label={`查看答卷 ${s.participantId}`} onClick={() => inspect(s.id)}>
                查看<ChevronRight size={15} />
              </button>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function MessageEditor({ initial, save, cancel }: {
  initial: Annotation; save: (patch: Annotation) => void; cancel: () => void;
}) {
  const [tags, setTags] = useState(initial.tags ?? []);
  const [draft, setDraft] = useState('');
  const [note, setNote] = useState(initial.note ?? '');
  const proposed = () => [...new Set([...tags, ...draft.split(/[，,、；;\n]/).map(t => t.trim()).filter(Boolean)])];
  const add = () => { setTags(proposed()); setDraft(''); };
  return (
    <form className="rec-editor" onSubmit={e => { e.preventDefault(); save({ tags: proposed(), note: note.trim() }); }}>
      <label className="rec-field">
        自定义标签
        <input className="control" autoFocus placeholder="输入后按回车，多个标签用逗号分隔" value={draft}
          onChange={e => setDraft(e.target.value)}
          onKeyDown={e => {
            if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); add(); }
          }} />
      </label>
      {tags.length > 0 && (
        <div className="rec-tags">
          {tags.map(tag => (
            <button type="button" key={tag} className="rec-tag" aria-label={`移除标签 ${tag}`}
              onClick={() => setTags(tags.filter(t => t !== tag))}>{tag}<X size={13} /></button>
          ))}
        </div>
      )}
      <label className="rec-field">
        研究备注
        <textarea className="control" rows={2} placeholder="补充你的观察或待跟进的问题" value={note}
          onChange={e => setNote(e.target.value)} />
      </label>
      <div className="rec-actions">
        <button type="button" className="btn" onClick={cancel}>取消</button>
        <button type="submit" className="btn primary"><Check size={15} />保存标注</button>
      </div>
    </form>
  );
}

function Message({ session: s, workspace, annotate, inspect, kind }: ItemProps & {
  inspect: (id: string) => void; kind: string;
}) {
  const [editing, setEditing] = useState(false);
  const mark = workspace.records[s.id] ?? {};
  const review = reviewOf(workspace, s.id);
  const showLetter = kind === 'letter';
  const submitted = showLetter ? s.answers.Q09?.answeredAt : s.followUp?.feedbackAt ?? s.followUp?.submittedAt;
  return (
    <article className="rec-message">
      <div className="rec-message-header">
        <span className="rec-square">{showLetter ? <Mail size={19} /> : <MessageSquare size={18} />}</span>
        <div className="rec-message-source">
          <button type="button" className="rec-id" onClick={() => inspect(s.id)}>{s.participantId}</button>
          <span className="rec-meta">{folderName(workspace, s.id)}</span>
          {review !== 'normal' && <ReviewMark value={review} />}
        </div>
        <button type="button" className="rec-star" aria-label={`收藏 ${s.participantId} 的留言`}
          title={mark.favorite ? '取消收藏' : '收藏留言'} aria-pressed={!!mark.favorite}
          onClick={() => annotate(s.id, { favorite: !mark.favorite })}>
          <Star size={19} fill={mark.favorite ? 'currentColor' : 'none'} />
        </button>
      </div>
      <div className="rec-message-body">
        <div>
          <div className="rec-subtitle">
            {showLetter ? 'Q09 · 给未来的信' : '体验反馈'}<time>{stamp(submitted ?? null)}</time>
          </div>
          <p>{showLetter ? letter(s) : feedback(s)}</p>
        </div>
        {editing ? (
          <MessageEditor initial={mark} cancel={() => setEditing(false)}
            save={patch => { annotate(s.id, patch); setEditing(false); }} />
        ) : (
          <>
            {mark.note && <div className="rec-note"><StickyNote size={15} /><p>{mark.note}</p></div>}
            <div className="rec-message-actions">
              <div className="rec-tags">
                {mark.tags?.map(t => <span className="rec-tag" key={t}><Tag size={12} />{t}</span>)}
                <button type="button" className="rec-link rec-edit" onClick={() => setEditing(true)}>
                  <PencilLine size={14} />标签与备注
                </button>
              </div>
              <button type="button" className="rec-link" onClick={() => inspect(s.id)}>
                关联答卷<ArrowUpRight size={15} />
              </button>
            </div>
          </>
        )}
      </div>
    </article>
  );
}

function RecordDrawer({ session: s, workspace, annotate, close }: ItemProps & { close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const saved = reviewOf(workspace, s.id);
  const folder = folderOf(workspace, s.id);
  const explanation = workspace.records[s.id]?.reason ?? '';
  const [review, setReview] = useState(saved);
  const [reason, setReason] = useState(explanation);
  const [destination, setDestination] = useState(folder);
  const changed = saved !== review || destination !== folder || (review !== 'normal' && reason.trim() !== explanation);
  useEffect(() => {
    const el = dialog.current!;
    const scroll = document.body.style.overflow;
    const trigger = document.activeElement;
    document.body.style.overflow = 'hidden';
    el.showModal();
    return () => {
      el.close();
      document.body.style.overflow = scroll;
      if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus({ preventScroll: true });
    };
  }, []);
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!changed) return;
    annotate(s.id, { folderId: destination, review, reason: review === 'normal' ? '' : reason.trim() });
    close();
  }
  return (
    <dialog ref={dialog} className="rec-dialog" aria-labelledby="rec-detail-title"
      onCancel={e => { e.preventDefault(); close(); }}
      onClick={e => { if (e.target === e.currentTarget) close(); }}>
      <form className="rec-detail" onSubmit={submit}>
        <div className="rec-detail-header">
          <span className="rec-square"><ClipboardList size={20} /></span>
          <div>
            <h2 id="rec-detail-title" className="panel-title">答卷详情</h2>
            <span className="rec-meta">{s.participantId}</span>
          </div>
          <button type="button" className="rec-close" aria-label="关闭答卷详情" onClick={close}><X size={20} /></button>
        </div>
        <div className="rec-scroll">
          <div className="rec-overview">
            <Status session={s} />
            <span>主线 {progress(s)}/{TOTAL_QUESTIONS}</span>
            <span>完成用时 {duration(s)}</span>
          </div>
          <div className="rec-dates">
            <span>开始时间　{stamp(s.startedAt)}</span>
            <span>完成时间　{stamp(s.completedAt)}</span>
          </div>
          <section className="rec-review">
            <h3>审核与归档</h3>
            <div className="rec-review-options" role="group" aria-label="审核标记">
              {(Object.keys(reviews) as Review[]).map(value => (
                <button type="button" key={value} aria-pressed={review === value} onClick={() => setReview(value)}>
                  <ReviewMark value={value} />
                </button>
              ))}
            </div>
            {review !== 'normal' && (
              <label className="rec-field">{review === 'flagged' ? '待复核原因' : '排除原因'}
                <textarea className="control" placeholder="填写原因，便于后续复核" rows={2} value={reason}
                  onChange={e => setReason(e.target.value)} />
              </label>
            )}
            {review === 'excluded' && <span className="rec-meta">排除后将从分析和公众留言中移除，原始答卷保留，可恢复为正常。</span>}
            <label className="rec-field">
              <span className="rec-meta"><FolderInput size={15} />活动文件夹</span>
              <select className="control" value={destination} onChange={e => setDestination(e.target.value)}>
                <option value="unfiled">未分类</option>
                {workspace.folders.map(f => (
                  <option key={f.id} value={f.id}>{f.name}{f.paused ? '（已暂停）' : ''}</option>
                ))}
              </select>
            </label>
          </section>
          <section className="rec-answers">
            <h3>全部作答</h3>
            <dl>
              {QUESTIONS.map(q => (
                <div key={q.id}>
                  <dt>
                    <span>{q.id}</span>{q.title}
                    {s.answers[q.id] && q.id !== 'Q03-2' && q.id !== 'Q09' && (
                      <small>{q.id === 'Q03-1' && '两项合计 '}{(s.answers[q.id]!.responseTimeMs / 1000).toFixed(1)} 秒</small>
                    )}
                  </dt>
                  <dd className={s.answers[q.id] ? '' : 'rec-empty-value'}>{answerText(s, q)}</dd>
                </div>
              ))}
              <div><dt>访谈意愿</dt><dd>{willingness[s.followUp?.willing ?? '']}</dd></div>
              <div><dt>体验反馈</dt><dd>{feedback(s) || '未填写'}</dd></div>
            </dl>
          </section>
        </div>
        <div className="rec-detail-footer rec-actions">
          <button type="button" className="btn" onClick={close}>取消</button>
          <button type="submit" className="btn primary" disabled={!changed}><Check size={16} />保存更改</button>
        </div>
      </form>
    </dialog>
  );
}

export function Records(props: Props) {
  return <RecordView key={props.page + props.initialStatus} {...props} />;
}

function RecordView({ page, sessions, workspace, annotate, initialStatus }: Props) {
  const messages = page === 'messages';
  const defaultState = initialStatus && initialStatus !== 'flagged' ? initialStatus : 'all';
  const [kind, setKind] = useState<string>(messages ? 'letter' : defaultState);
  const [review, setReview] = useState(!messages && initialStatus === 'flagged' ? 'flagged' : '');
  const [search, setSearch] = useState('');
  const [direction, setDirection] = useState('');
  const [onlyStars, setOnlyStars] = useState(false);
  const [tag, setTag] = useState('');
  const [sort, setSort] = useState('new');
  const [requested, setRequested] = useState(1);
  const [opened, inspect] = useState<string | null>(null);
  const panel = useRef<HTMLElement>(null);
  const selected = sessions.find(s => s.id === opened);
  const scope = sessions.map(s => s.id).join('|');
  useEffect(() => { setRequested(1); }, [scope]);

  const tabs = messages
    ? [
        { id: 'letter', label: '给未来的信', items: sessions.filter(s => letter(s)) },
        { id: 'feedback', label: '体验反馈', items: sessions.filter(s => feedback(s)) },
      ]
    : [
        { id: 'all', label: '全部答卷', items: sessions },
        { id: 'consented', label: '已同意', items: sessions.filter(s => s.consent) },
        ...Object.entries(statuses).map(([id, label]) => ({
          id, label, items: sessions.filter(s => s.status === id),
        })),
      ];
  const source = tabs.find(t => t.id === kind)!.items;
  const tags = messages ? [...new Set(source.flatMap(s => workspace.records[s.id]?.tags ?? []))] : [];
  const keyword = search.trim().toLowerCase();
  const timestamp = (s: GameSession) => Date.parse(
    (kind === 'letter' ? s.answers.Q09?.answeredAt : kind === 'feedback' ? s.followUp?.feedbackAt ?? s.followUp?.submittedAt : s.startedAt)
    ?? s.createdAt,
  );
  const filtered = source.filter(s => {
    if (review && reviewOf(workspace, s.id) !== review) return false;
    if (direction && s.answers.Q01?.optionIds[0] !== direction) return false;
    const mark = workspace.records[s.id];
    if (onlyStars && !mark?.favorite) return false;
    if (tag && !mark?.tags?.includes(tag)) return false;
    if (!keyword) return true;
    const fields = [s.participantId, s.id];
    if (messages) fields.push((kind === 'letter' ? letter(s) : feedback(s)) ?? '', mark?.note ?? '', ...(mark?.tags ?? []));
    return fields.some(value => value.toLowerCase().includes(keyword));
  });
  filtered.sort((a, b) => {
    if (sort === 'long') return (elapsed(b) ?? -1) - (elapsed(a) ?? -1);
    return (timestamp(b) - timestamp(a)) * (sort === 'new' ? 1 : -1);
  });

  const size = messages ? 6 : 10;
  const current = Math.max(1, Math.min(requested, Math.ceil(filtered.length / size)));
  const items = filtered.slice((current - 1) * size, current * size);
  function changePage(value: number) {
    setRequested(value);
    if (panel.current && panel.current.getBoundingClientRect().top < 0) panel.current.scrollIntoView({ block: 'start' });
  }
  const canReset = keyword || direction || review || tag || onlyStars || kind !== (messages ? 'letter' : 'all');
  function clear() {
    setRequested(1);
    setKind(messages ? 'letter' : 'all');
    setSearch(''); setReview(''); setOnlyStars(false); setTag(''); setDirection(''); setSort('new');
  }
  return (
    <section ref={panel} className="panel rec-panel" aria-label={messages ? '公众留言' : '答卷管理'}>
      <div className="rec-tabs">
        {tabs.map(tab => (
          <button type="button" key={tab.id} aria-pressed={kind === tab.id}
            onClick={() => { setKind(tab.id); setRequested(1); setTag(''); }}>
            {tab.label}<span>{fmt(tab.items.length)}</span>
          </button>
        ))}
      </div>
      <div className="rec-filters">
        <label className="rec-search">
          <Search size={17} />
          <input type="search" className="control" aria-label={messages ? '搜索留言内容或答卷编号' : '搜索答卷编号'}
            value={search} placeholder={messages ? '搜索内容、备注或编号' : '搜索答卷编号'}
            onChange={e => { setSearch(e.target.value); setRequested(1); }} />
        </label>
        {messages ? (
          <>
            <select className="control" aria-label="留言标签" value={tag}
              onChange={e => { setTag(e.target.value); setRequested(1); }}>
              <option value="">全部标签</option>
              {tag && !tags.includes(tag) && <option value={tag}>{tag}</option>}
              {tags.map(t => <option key={t} value={t}>{t}</option>)}
            </select>
            <button type="button" className="btn rec-stars" aria-pressed={onlyStars}
              onClick={() => { setOnlyStars(!onlyStars); setRequested(1); }}>
              <Star size={15} fill={onlyStars ? 'currentColor' : 'none'} />仅看收藏
            </button>
          </>
        ) : (
          <>
            <select className="control" aria-label="研究方向" value={direction}
              onChange={e => { setDirection(e.target.value); setRequested(1); }}>
              <option value="">全部研究方向</option>
              {getQuestion('Q01').options.map(o => <option key={o.id} value={o.id}>{o.label}</option>)}
            </select>
            <select className="control" aria-label="审核状态" value={review}
              onChange={e => { setReview(e.target.value); setRequested(1); }}>
              <option value="">全部审核标记</option>
              {Object.entries(reviews).map(([value, o]) => <option key={value} value={value}>{o.label}</option>)}
            </select>
          </>
        )}
        <label className="rec-sort">
          <ArrowDownWideNarrow size={15} />
          <select className="control" aria-label="排序" value={sort}
            onChange={e => { setSort(e.target.value); setRequested(1); }}>
            <option value="new">时间从新到旧</option>
            <option value="old">时间从旧到新</option>
            {!messages && <option value="long">完成用时最长</option>}
          </select>
        </label>
      </div>
      {messages && (
        <div className="rec-message-tip">已排除的答卷不会出现在此页。收藏、标签和备注关联整份答卷。</div>
      )}
      {items.length === 0 ? (
        <div className="rec-empty">
          <Inbox size={30} />
          <span>当前筛选范围暂无{messages ? '留言' : '答卷'}</span>
          {canReset && <button type="button" className="rec-link" onClick={clear}>重置筛选</button>}
        </div>
      ) : (
        <>
          {messages ? items.map(s =>
            <Message key={s.id + kind} session={s} workspace={workspace} annotate={annotate} inspect={inspect} kind={kind} />
          ) : <RecordTable items={items} workspace={workspace} inspect={inspect} />}
          <Pagination total={filtered.length} page={current} size={size} change={changePage} />
        </>
      )}
      {selected && <RecordDrawer key={selected.id} session={selected} workspace={workspace}
        annotate={annotate} close={() => inspect(null)} />}
    </section>
  );
}
