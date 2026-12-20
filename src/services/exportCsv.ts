import type { ArchiveProfile, GameSession, ResponseRecord } from '../game/types';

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
    Object.keys(s.answers).length,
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
  const lines: string[] = [];
  lines.push('CELL-01 人机科研协作档案（科普调研活动 · 虚构模拟）');
  lines.push(`匿名编号：${profile.participantId}`);
  lines.push(`任务完成状态：已完成 ${profile.answeredCount}/${profile.totalQuestions} 项调研互动`);
  lines.push(`研究方向：${profile.direction?.title ?? '未记录'}（${profile.directionChoiceLabel}）`);
  lines.push(`模拟项目：${profile.direction?.programName ?? '未记录'}`);
  lines.push(`协作风格标签：${profile.styleTag.label}（趣味标签，非心理测评、不代表优劣）`);
  lines.push(`协作模式：${profile.collaborationModeLabel}`);
  lines.push(`初始协议：${profile.initialProtocolLabel}`);
  lines.push(`最终权限：${profile.finalPermissions ? profile.finalPermissionSummary : '未记录'}`);
  lines.push(`优先关注功能：${profile.upgradeAllocation.map((u) => `${u.label} ${u.points} 点`).join('；') || '未记录'}`);
  lines.push(`优先查阅信息：${profile.inspectedOrder.map((i) => i.label).join(' → ') || '未查阅'}`);
  lines.push(`最先查阅的档案：${profile.firstInvestigationFocus}`);
  lines.push(`最重视的保障机制：${profile.safeguardLabels.join('；') || '未记录'}`);
  lines.push(
    `信任变化：${profile.trustPoints
      .map((p) => `${p.label} ${p.optionId ? p.trustLabel : '未记录'}`)
      .join(' → ')}`,
  );
  lines.push(profile.letterText ? `给未来伙伴的信：${profile.letterText}` : '给未来伙伴的信：未填写（选填）');
  lines.push('');
  lines.push('声明：本档案仅呈现本次虚构科研模拟中的选择与变化，不构成人格分类、价值评判或知识评分。');
  return lines.join('\n');
}
