import type { ArchiveProfile, GameSession, PermissionSet, ResponseRecord } from '../game/types';
import { MAIN_QUESTIONS, getShortOptionLabel } from '../data/questions';

const RESPONSE_HEADERS = [
  'response_id',
  'participant_id',
  'session_id',
  'is_demo',
  'chapter_id',
  'chapter_number',
  'chapter_title',
  'question_id',
  'question_number',
  'question_title',
  'dimension',
  'dimensions',
  'option_ids',
  'option_labels',
  'answer_text',
  'answer_detail',
  'trust_score',
  'branch',
  'completed',
  'answered_at',
  'response_time_ms',
  'total_elapsed_ms',
] as const;

const SESSION_HEADERS = [
  'session_id',
  'participant_id',
  'is_demo',
  'status',
  'consent',
  'current_node',
  'answered_count',
  'created_at',
  'started_at',
  'completed_at',
  'updated_at',
  'branch',
  'followup_willing',
  'followup_feedback',
] as const;

const PARTICIPANT_HEADERS = [
  'session_id',
  'participant_id',
  'is_demo',
  'status',
  'completed',
  'consent',
  'started_at',
  'completed_at',
  'duration_ms',
  'answered_count',
  'total_questions',
  'direction_id',
  'direction_assigned_by_system',
  'direction_choice',
  'collaboration_mode',
  'initial_protocol',
  'initial_permissions',
  'publish_choice',
  'reauth_choice',
  'final_permissions',
  'q02_allocation',
  'q04_protocol',
  'q05_incident',
  'q06_presentation_order',
  'q06_selected',
  'q06_selected_labels',
  'q06_submitted',
  'q06_submitted_at',
  'q07_publish',
  'q08_trust',
  'q11_trust',
  'q12_trust',
  'q14_trust',
  'q15_reauth',
  'q15_final_permissions',
  'q15_permissions_modified',
  'q16_safeguards',
  'q17_letter',
  'q17_skipped',
  'cards_seen',
  'cards_shown',
  'cards_opened',
  'cards_skipped',
  'followup_willing',
  'followup_submitted_at',
  'followup_feedback',
] as const;

const TRUST_QUESTION_IDS = ['Q08', 'Q11', 'Q12', 'Q14'] as const;

function countAnswered(session: GameSession): number {
  return MAIN_QUESTIONS.filter((q) => Boolean(session.answers[q.id])).length;
}

function permissionCode(p: PermissionSet | null | undefined): string {
  if (!p) return '';
  const keys = ['routine', 'hypothesis', 'plan'] as const;
  const on = keys.filter((k) => p[k]);
  return on.length > 0 ? on.join('+') : 'none';
}

function durationMsOf(session: GameSession): string {
  if (session.status !== 'completed' || !session.completedAt) return '';
  const start = Date.parse(session.startedAt ?? session.createdAt);
  const end = Date.parse(session.completedAt);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) return '';
  return String(end - start);
}

export function csvEscape(value: unknown): string {
  if (value === null || value === undefined) return '';
  const text = String(value);
  if (/[",\r\n]/.test(text) || /^\s|\s$/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

function toCsv(headers: readonly string[], rows: unknown[][]): string {
  const lines = [headers.map(csvEscape).join(',')];
  for (const row of rows) {
    lines.push(row.map(csvEscape).join(','));
  }
  return lines.join('\r\n');
}

export function responsesToCsv(responses: ResponseRecord[]): string {
  const rows = responses.map((r) => [
    r.id,
    r.participantId,
    r.sessionId,
    r.isDemo ? '1' : '0',
    r.chapterId,
    r.chapterNumber,
    r.chapterTitle,
    r.questionId,
    r.questionNumber,
    r.questionTitle,
    r.dimension,
    r.dimensions.join('|'),
    r.optionIds.join('|'),
    r.optionLabels.join('|'),
    r.answerText,
    JSON.stringify(r.answerData ?? {}),
    r.trustScore === null || r.trustScore === undefined ? '' : r.trustScore,
    r.branch,
    r.completed ? '1' : '0',
    r.answeredAt,
    r.responseTimeMs,
    r.totalElapsedMs,
  ]);
  return toCsv(RESPONSE_HEADERS, rows);
}

export function sessionsToCsv(sessions: GameSession[]): string {
  const rows = sessions.map((s) => [
    s.id,
    s.participantId,
    s.isDemo ? '1' : '0',
    s.status,
    s.consent === null ? '' : s.consent ? '1' : '0',
    s.currentNodeId,
    countAnswered(s),
    s.createdAt,
    s.startedAt ?? '',
    s.completedAt ?? '',
    s.updatedAt,
    JSON.stringify(s.branch ?? {}),
    s.followUp?.willing ?? '',
    s.followUp?.feedback ?? '',
  ]);
  return toCsv(SESSION_HEADERS, rows);
}

/** 研究者宽表：每名参与者（会话）一行，使用稳定题目 ID 与选项 ID */
export function participantsToCsv(sessions: GameSession[]): string {
  const rows = sessions.map((s) => {
    const q06 = s.answers.Q06;
    const q06Data = (q06?.answerData ?? {}) as Record<string, unknown>;
    const q06Order = Array.isArray(q06Data.presentationOrder)
      ? (q06Data.presentationOrder as unknown[]).filter((v): v is string => typeof v === 'string')
      : [];
    const q06Selected = Array.isArray(q06Data.selected)
      ? (q06Data.selected as unknown[]).filter((v): v is string => typeof v === 'string')
      : q06?.optionIds ?? [];
    const q06Labels = q06Selected.map((id) => getShortOptionLabel('Q06', id));
    const q06Submitted = q06 ? (q06Data.submitted === true ? '1' : '0') : '';
    const q06SubmittedAt = q06
      ? typeof q06Data.submittedAt === 'string'
        ? q06Data.submittedAt
        : q06.answeredAt
      : '';

    const q15 = s.answers.Q15;
    const q15Data = (q15?.answerData ?? {}) as Record<string, unknown>;
    const q15Modified = q15 ? (q15Data.permissionsModifiedByUser === true ? '1' : '0') : '';

    const q17 = s.answers.Q17;

    return [
      s.id,
      s.participantId,
      s.isDemo ? '1' : '0',
      s.status,
      s.status === 'completed' ? '1' : '0',
      s.consent === null ? '' : s.consent ? '1' : '0',
      s.startedAt ?? '',
      s.completedAt ?? '',
      durationMsOf(s),
      countAnswered(s),
      MAIN_QUESTIONS.length,
      s.branch.directionId ?? '',
      s.branch.directionAssignedBySystem === undefined ? '' : s.branch.directionAssignedBySystem ? '1' : '0',
      s.answers.Q01?.optionIds[0] ?? '',
      s.branch.collaborationMode ?? 'assistant',
      s.branch.initialProtocol ?? '',
      permissionCode(s.branch.initialPermissions),
      s.answers.Q07?.optionIds[0] ?? '',
      s.branch.reauthChoice ?? '',
      permissionCode(s.branch.finalPermissions),
      JSON.stringify((s.answers.Q02?.answerData ?? {}).allocation ?? {}),
      s.answers.Q04?.optionIds[0] ?? '',
      s.answers.Q05?.optionIds[0] ?? '',
      q06Order.join('|'),
      q06Selected.join('|'),
      q06Labels.join('|'),
      q06Submitted,
      q06SubmittedAt,
      s.answers.Q07?.optionIds[0] ?? '',
      ...TRUST_QUESTION_IDS.map((qid) => s.answers[qid]?.optionIds[0] ?? ''),
      q15?.optionIds[0] ?? '',
      permissionCode(s.branch.finalPermissions),
      q15Modified,
      s.answers.Q16?.optionIds.join('|') ?? '',
      q17 && !q17.skipped ? q17.answerText : '',
      q17 ? (q17.skipped ? '1' : '0') : '',
      (s.cardsSeen ?? []).join('|'),
      (s.cardsShown ?? []).join('|'),
      (s.cardsOpened ?? []).join('|'),
      (s.cardsSkipped ?? []).join('|'),
      s.followUp?.willing ?? '',
      s.followUp?.submittedAt ?? '',
      s.followUp?.feedback ?? '',
    ];
  });
  return toCsv(PARTICIPANT_HEADERS, rows);
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.rel = 'noopener';
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function downloadCsv(filename: string, csv: string): void {
  const blob = new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' });
  triggerDownload(blob, filename);
}

export function downloadJson(filename: string, data: unknown): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json;charset=utf-8' });
  triggerDownload(blob, filename);
}

export function downloadBlob(filename: string, blob: Blob): void {
  triggerDownload(blob, filename);
}

export function formatDuration(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return '0 秒';
  const totalSeconds = Math.round(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  if (minutes <= 0) return `${seconds} 秒`;
  return `${minutes} 分 ${String(seconds).padStart(2, '0')} 秒`;
}

function dateStamp(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${y}${m}${d}-${hh}${mm}`;
}

export function exportStamp(date = new Date()): string {
  return dateStamp(date);
}

export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fall through to legacy path
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', 'readonly');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

export function buildArchiveSummaryText(profile: ArchiveProfile): string {
  const tag = profile.collaborationTag;
  const lines: string[] = [];
  lines.push('CELL-01 人机科研协作档案（科普调研活动 · 虚构模拟）');
  lines.push(`匿名编号：${profile.participantId}`);
  lines.push(`任务完成状态：已完成 ${profile.answeredCount}/${profile.totalQuestions} 项调研互动`);
  lines.push(`科研协作风格：${tag.label} · ${tag.tagline}`);
  lines.push(tag.description);
  lines.push('');
  lines.push('【协作档案速览】');
  lines.push(
    `- 研究方向：${profile.direction?.title ?? '未记录'}${profile.direction ? ` · ${profile.direction.programName}` : ''}；协作模式：${profile.collaborationModeLabel}`,
  );
  lines.push(
    `- 能力期待：${profile.topUpgradeLabels.length > 0 ? profile.topUpgradeLabels.join('、') : '未记录'}（${profile.upgradeAllocation
      .map((u) => `${u.label} ${u.points} 点`)
      .join('，')}）`,
  );
  lines.push(`- 初始协议：${profile.initialProtocolLabel}`);
  lines.push(
    `- 最终权限：${profile.finalPermissionSummary}${profile.permissionChanged ? '（与初始设置不同）' : '（与初始设置一致）'}`,
  );
  lines.push(`- 预测偏差后的授权调整：${profile.reauthChoiceLabel}`);
  lines.push(`- 报告优先了解：${profile.reportFocus.length > 0 ? profile.reportFocus.map((r) => r.shortTitle).join('、') : '未记录'}`);
  lines.push(`- 意外结果处理：${profile.incidentChoiceLabel}；报告公开发布倾向：${profile.publishChoiceLabel}`);
  lines.push(`- 优先保障机制：${profile.safeguardLabels.join('；') || '未记录'}`);
  lines.push('');
  lines.push('【四轮信任变化】');
  lines.push(`- ${profile.trustPoints.map((p) => `${p.label}：${p.optionId ? p.trustLabel : '未记录'}`).join(' → ')}`);
  lines.push('');
  lines.push(
    profile.letterText
      ? `【给未来伙伴的信】${profile.letterText}`
      : profile.letterSkipped
        ? '【给未来伙伴的信】已跳过（选填，未留言）'
        : '【给未来伙伴的信】未填写（选填）',
  );
  lines.push('');
  lines.push(
    '声明：科研协作风格标签仅用于趣味性总结，不属于科学人格测评，不设优劣等级；本档案仅呈现本次虚构科研模拟中的选择，不构成价值评判或知识评分，也不代表长期稳定的价值观。',
  );
  return lines.join('\n');
}
