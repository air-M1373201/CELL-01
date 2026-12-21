import type { GameSession, QuestionId, ResponseRecord } from '../game/types';
import { TOTAL_QUESTIONS } from '../data/chapters';
import { MAIN_QUESTIONS } from '../data/questions';
import { countAnswered } from './adminStats';

const RESPONSE_HEADERS = [
  'response_id', 'participant_id', 'session_id', 'is_demo', 'schema_version', 'chapter_id', 'chapter_number',
  'chapter_title', 'question_id', 'question_number', 'question_title', 'dimension', 'dimensions', 'option_ids',
  'option_labels', 'answer_text', 'answer_detail', 'presentation_order', 'trust_score', 'confidence_unknown',
  'branch', 'completed', 'answered_at', 'response_time_ms', 'total_elapsed_ms',
] as const;

const SESSION_HEADERS = [
  'session_id', 'participant_id', 'is_demo', 'schema_version', 'status', 'consent', 'current_node', 'answered_count',
  'created_at', 'started_at', 'completed_at', 'updated_at', 'branch', 'followup_willing', 'followup_feedback',
  'followup_contact', 'followup_contact_at', 'option_ids', 'option_labels', 'presentation_orders', 'confidence_unknown',
  'answers',
] as const;

const PARTICIPANT_HEADERS = [
  'completed', 'duration_ms', 'total_questions', 'total_answer_items', 'direction_id', 'direction_choice', 'q02_allocation',
  'q02_top_areas', 'q03_1_ideal', 'q03_2_initial', 'q04_concerns', 'q05_first_question', 'q05_report_order',
  'q06_1_trust', 'q06_2_trust', 'q06_3_trust', 'q06_1_score', 'q06_2_score', 'q06_3_score', 'q07_authorization',
  'q08_safeguards', 'q09_letter', 'q09_skipped', 'cards_seen', 'cards_shown', 'cards_opened', 'cards_skipped',
  'followup_submitted_at', 'interview_at', 'feedback_at', 'interview_contact_at',
] as const;

function list(value: unknown): string {
  return Array.isArray(value) ? value.join('|') : '';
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
  const raw = String(value);
  // Avoid interpreting untrusted text in spreadsheet programs. The JSON backup is lossless.
  const text = typeof value === 'string' && /^\s*[=+@-]/.test(raw) ? "'" + raw : raw;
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
  return toCsv(RESPONSE_HEADERS, responses.map(r => [
    r.id, r.participantId, r.sessionId, r.isDemo ? 1 : 0, r.schemaVersion ?? 1, r.chapterId, r.chapterNumber,
    r.chapterTitle, r.questionId, r.questionNumber, r.questionTitle, r.dimension, list(r.dimensions),
    list(r.optionIds), list(r.optionLabels), r.answerText, JSON.stringify(r.answerData ?? {}),
    list(r.answerData?.presentationOrder), r.trustScore,
    r.optionIds.includes('T6') ? 1 : r.trustScore == null ? '' : 0,
    r.branch, r.completed ? 1 : 0, r.answeredAt, r.responseTimeMs, r.totalElapsedMs,
  ]));
}

// Preserve original labels, option IDs and full answer data, even for retired questions.
function sessionColumns(s: GameSession) {
  const answers = Object.entries(s.answers);
  const orders: Record<string, unknown> = { ...s.optionOrders };
  for (const [id, a] of answers) {
    if (Array.isArray(a.answerData?.presentationOrder)) orders[id] = a.answerData.presentationOrder;
  }
  return [
    s.id, s.participantId, s.isDemo ? 1 : 0, s.schemaVersion ?? 1, s.status, s.consent == null ? '' : Number(s.consent),
    s.currentNodeId, countAnswered(s), s.createdAt, s.startedAt, s.completedAt, s.updatedAt,
    JSON.stringify(s.branch ?? {}), s.followUp?.willing, s.followUp?.feedback,
    s.followUp?.contact, s.followUp?.contactAt,
    JSON.stringify(Object.fromEntries(answers.map(([id, a]) => [id, a.optionIds]))),
    JSON.stringify(Object.fromEntries(answers.map(([id, a]) => [id, a.optionLabels]))),
    JSON.stringify(orders), answers.filter(([, a]) => a.optionIds.includes('T6')).map(([id]) => id).join('|'),
    JSON.stringify(s.answers),
  ];
}

export function sessionsToCsv(sessions: GameSession[]): string {
  return toCsv(SESSION_HEADERS, sessions.map(sessionColumns));
}

export function participantsToCsv(sessions: GameSession[]): string {
  const rows = sessions.map(s => {
    const current = s.schemaVersion === 2;
    const currentAnswer = (id: QuestionId) => current ? s.answers[id] : undefined;
    const selected = (id: QuestionId) => list(currentAnswer(id)?.optionIds);
    const upgrades = currentAnswer('Q02')?.answerData;
    const letter = currentAnswer('Q09');
    return [
      ...sessionColumns(s),
      Number(s.status === 'completed'), durationMsOf(s), current ? TOTAL_QUESTIONS : 12,
      current ? MAIN_QUESTIONS.length : 12, s.branch.directionId,
      s.answers.Q01?.optionIds[0], JSON.stringify(s.answers.Q02?.answerData.allocation ?? {}),
      list(upgrades?.topAreas), selected('Q03-1'), selected('Q03-2'), selected('Q04'), selected('Q05'),
      list(currentAnswer('Q05')?.answerData.presentationOrder), selected('Q06-1'), selected('Q06-2'), selected('Q06-3'),
      currentAnswer('Q06-1')?.answerData.trustScore, currentAnswer('Q06-2')?.answerData.trustScore,
      currentAnswer('Q06-3')?.answerData.trustScore, selected('Q07'), selected('Q08'),
      letter?.answerText, letter ? Number(letter.skipped) : '',
      list(s.cardsSeen), list(s.cardsShown), list(s.cardsOpened), list(s.cardsSkipped),
      s.followUp?.submittedAt, s.followUp?.willingAt, s.followUp?.feedbackAt, s.followUp?.contactAt,
    ];
  });
  return toCsv([...SESSION_HEADERS, ...PARTICIPANT_HEADERS], rows);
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
  const ta = document.createElement('textarea');
  try {
    ta.value = text;
    ta.setAttribute('readonly', 'readonly');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    return document.execCommand('copy');
  } catch {
    return false;
  } finally {
    ta.remove();
  }
}
