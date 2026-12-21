import { useEffect, useState } from 'react';
import { useGameStore } from '../../game/store';
import { getQuestion, REPORT_INFO_ITEMS, TRUST_STAGES } from '../../data/questions';
import { DIRECTIONS, PREDICTION } from '../../data/directions';
import type { KnowledgeId, QuestionId } from '../../game/types';
import { Icon } from '../ui/Icon';
import { HoloButton } from '../ui/Holo';
import { useSfx } from '../../hooks/useSfx';
import { ConfirmBar, InteractionFrame, SelectableCard, useSubmitGuard } from './parts';

export function toggleSelection(id: 'Q04' | 'Q08', prev: string[], choice: string) {
  if (prev.includes(choice)) return prev.filter((key) => key !== choice);
  if (id === 'Q04' && (choice === 'G' || prev.includes('G'))) return [choice];
  return prev.length < 2 ? [...prev, choice] : prev;
}

export function MultipleChoice({ id }: { id: 'Q04' | 'Q08' }) {
  const q = getQuestion(id);
  const order = useGameStore((s) => s.session?.optionOrders?.[id]);
  const options = order ? order.map((key) => q.options.find((o) => o.id === key)!) : q.options;
  const save = useGameStore((s) => s.answerQuestion);
  const [ids, setIds] = useState<string[]>([]);
  const { guard, submitting, error } = useSubmitGuard();
  const sfx = useSfx();
  const isConcern = id === 'Q04';
  const hint = ids.length === 2 ? '已选 2/2，可先取消一项再更换。'
    : isConcern ? '可选一至两项。暂无特别顾虑可单独提交。' : ids.length ? '还需选择 1 项' : '已选 0/2';
  return (
    <InteractionFrame question={q} compact footer={
      <ConfirmBar hint={error ?? hint} label={isConcern ? '确认并继续' : '提交我的建议'}
        loading={submitting} disabled={ids.length < (isConcern ? 1 : 2)}
        onClick={() => void guard(async () => { sfx('confirm'); await save(id, { optionIds: ids }); })} />
    }>
      <div className="space-y-2">
        {options.map((o) => (
          <SelectableCard key={o.id} icon={o.icon} title={o.label} description={o.description}
            selected={ids.includes(o.id)} onClick={() => {
              const next = toggleSelection(id, ids, o.id);
              if (next !== ids) sfx('select');
              setIds(next);
            }} />
        ))}
      </div>
    </InteractionFrame>
  );
}

type OpenCard = (id: KnowledgeId) => void;

export function Report({ openCard }: { openCard: OpenCard }) {
  const answer = useGameStore((s) => s.session?.answers.Q05);
  const direction = useGameStore((s) => s.session?.branch.directionId);
  const proceed = useGameStore((s) => s.completeAnsweredNode);
  const { guard, submitting, error } = useSubmitGuard();
  const reduced = useGameStore((s) => s.settings.reducedMotion);
  const sfx = useSfx();
  const [reportExpanded, setReportExpanded] = useState(false);
  useEffect(() => {
    if (!answer) {
      setReportExpanded(false);
      return;
    }
    if (reduced) {
      setReportExpanded(true);
      return;
    }
    setReportExpanded(false);
    // 其余三项在 650ms 后淡入 240ms；全部展开后再给出选读入口。
    const timer = window.setTimeout(() => setReportExpanded(true), 920);
    return () => window.clearTimeout(timer);
  }, [answer, reduced]);
  if (!answer) return <SingleChoice id="Q05" />;
  const order = answer.answerData.presentationOrder as string[];
  return (
    <div className="space-y-3" data-testid="full-report" data-report-expanded={reportExpanded}>
      <h2 className="text-sm font-semibold text-cyanx">{direction && DIRECTIONS[direction].title} · 细胞恢复过程中的通路活动</h2>
      <p className="text-sm leading-relaxed text-frost">我的初步预测是，{PREDICTION}</p>
      <p className="text-xs text-frost/70">模拟预测，尚未独立验证。</p>
      {order.map((id, i) => {
        const item = REPORT_INFO_ITEMS.find((o) => o.id === id)!;
        return (
          <section key={id}
            style={i && !reduced ? { animation: 'reportReveal 240ms ease-out 650ms backwards' } : undefined}
            className={'border bg-ink/35 p-3 ' + (i ? 'border-frost/15' : 'border-cyanx/70')}>
            {!i && <div className="mb-1 text-xs text-cyanx">你先问了这一项</div>}
            <h3 className="text-sm font-medium text-frost">{item.question}</h3>
            <p className="mt-1 text-[13px] leading-relaxed text-frost/75">{item.answer}</p>
          </section>
        );
      })}
      {reportExpanded && (
        <div
          data-testid="blackbox-entry-panel"
          className="border border-violetx/35 bg-violetx/[0.07] px-3 py-2.5"
        >
          <div className="flex items-start gap-2">
            <Icon name="book-open" className="mt-0.5 h-4 w-4 shrink-0 text-violetx" />
            <div className="min-w-0 flex-1">
              <p className="text-[12.5px] font-medium text-frost">完整报告已全部展开</p>
              <p className="mt-0.5 text-[11.5px] leading-relaxed text-frost/55">
                想进一步分辨「预测结果」「数据依据」和模型的内部过程？这是选读内容，也可以直接提交审核。
              </p>
            </div>
          </div>
          <HoloButton
            size="sm"
            variant="secondary"
            icon="scan-eye"
            onClick={() => openCard('k05')}
            data-testid="blackbox-entry"
            className="mt-2 w-full sm:w-auto"
          >
            了解 AI 为什么像一个黑盒
          </HoloButton>
        </div>
      )}
      <ConfirmBar label="提交审核" loading={submitting} hint={error ?? '初步报告已归档。'}
        onClick={() => void guard(async () => { sfx('advance'); await proceed(); })} />
    </div>
  );
}

type TrustId = typeof TRUST_STAGES[number]['questionId'];

export function SingleChoice({ id }: { id: Extract<QuestionId, 'Q05' | 'Q07' | TrustId> }) {
  const q = getQuestion(id);
  const stage = TRUST_STAGES.find((s) => s.questionId === id);
  const answer = useGameStore((s) => s.answerQuestion);
  const [selected, setSelected] = useState<string>();
  const { guard, submitting, error } = useSubmitGuard();
  const sfx = useSfx();
  const hint = id === 'Q07' ? '无论选择哪种权限设置，所有操作均会保留完整记录。'
    : id === 'Q05' ? '提交后先回答你选的问题，再展开完整报告。' : '请选择一项。';
  const label = id === 'Q07' ? '签署新的协作协议' : id === 'Q05' ? '提出问题' : '提交判断';
  return (
    <div>
      {stage && (
        <div className="mb-3 space-y-2 border-b border-cyanx/20 pb-3 text-[13px] leading-relaxed text-frost/85">
          <div className="text-xs text-cyanx" role="status">
            {id !== 'Q06-1' && '判断已记录 · '}研究进展 {TRUST_STAGES.indexOf(stage) + 1}/3
          </div>
          <p className="text-xs text-frost/65">请设想下一批数据来自从未见过的同类样本。</p>
        </div>
      )}
      <InteractionFrame question={q} compact footer={
        <ConfirmBar label={label} hint={error ?? hint} loading={submitting} disabled={!selected}
          onClick={() => void guard(async () => {
            if (!selected) return;
            sfx(id === 'Q07' ? 'seal' : 'confirm');
            await answer(id, { optionIds: [selected] });
          })} />
      }>
        <div className={stage ? 'grid grid-cols-2 gap-2' : 'space-y-2'}>
          {q.options.map((o) => (
            <SelectableCard key={o.id} title={o.label} description={o.description} tag={stage ? undefined : o.id}
              icon={o.icon} selected={selected === o.id} disabled={submitting}
              className={o.id === 'T6' ? 'col-span-2 mt-2' : ''}
              onClick={() => { setSelected(o.id); sfx('select'); }} />
          ))}
        </div>
      </InteractionFrame>
    </div>
  );
}
