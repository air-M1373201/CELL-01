import { describe, expect, it } from 'vitest';
import {
  buildArchiveSummaryText,
  csvEscape,
  exportStamp,
  formatDuration,
  participantsToCsv,
  responsesToCsv,
  sessionsToCsv,
} from '../services/exportCsv';
import { createResponseRecord } from '../game/recordBuilder';
import { buildArchiveProfile } from '../game/resultGenerator';
import { getQ06PresentationOrder } from '../game/branching';
import { makeSession } from './helpers';
import type { GameSession, ResponseRecord } from '../game/types';

function parseCsv(csv: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;
  for (let i = 0; i < csv.length; i += 1) {
    const ch = csv[i];
    if (inQuotes) {
      if (ch === '"') {
        if (csv[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\r' && csv[i + 1] === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
      i += 1;
    } else {
      field += ch;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

function sampleResponse(overrides: Partial<ResponseRecord> = {}): ResponseRecord {
  return {
    id: 'SES-1:Q17',
    sessionId: 'SES-1',
    participantId: 'P-TEST0001',
    isDemo: false,
    chapterId: 'ch6',
    chapterNumber: 6,
    chapterTitle: '第六章',
    questionId: 'Q17',
    questionNumber: 17,
    questionTitle: '给未来科研伙伴的一封信',
    dimension: 'expectation',
    dimensions: ['expectation', 'concern', 'trust'],
    optionIds: ['OPEN'],
    optionLabels: ['开放式回答'],
    answerText: '你好,\n"世界"',
    answerData: { length: 9, skipped: false },
    trustScore: null,
    branch: 'direction=disease;initial=B',
    completed: true,
    answeredAt: '2026-11-27T08:00:17.000Z',
    responseTimeMs: 4200,
    totalElapsedMs: 60000,
    ...overrides,
  };
}

describe('CSV 转义', () => {
  it('处理空值、数字与特殊字符', () => {
    expect(csvEscape(null)).toBe('');
    expect(csvEscape(undefined)).toBe('');
    expect(csvEscape(0)).toBe('0');
    expect(csvEscape(12)).toBe('12');
    expect(csvEscape('plain')).toBe('plain');
    expect(csvEscape('a,b')).toBe('"a,b"');
    expect(csvEscape('a"b')).toBe('"a""b"');
    expect(csvEscape('a\nb')).toBe('"a\nb"');
    expect(csvEscape('a\rb')).toBe('"a\rb"');
    expect(csvEscape(' 重点')).toBe('" 重点"');
    expect(csvEscape('重点 ')).toBe('"重点 "');
  });
});

describe('作答明细 CSV', () => {
  it('表头为 22 列且首尾列名正确', () => {
    const csv = responsesToCsv([]);
    const headers = csv.split('\r\n')[0].split(',');
    expect(headers).toHaveLength(22);
    expect(headers[0]).toBe('response_id');
    expect(headers[21]).toBe('total_elapsed_ms');
    expect(headers).toContain('participant_id');
    expect(headers).toContain('answer_text');
    expect(headers).toContain('trust_score');
    expect(headers).toContain('is_demo');
  });

  it('对含逗号、换行、引号的文本以及多选字段进行正确转义', () => {
    const multi = sampleResponse({
      id: 'SES-1:Q16',
      questionId: 'Q16',
      questionNumber: 16,
      questionTitle: '安全保障机制',
      dimension: 'concern',
      dimensions: ['concern', 'trust'],
      optionIds: ['D', 'B'],
      optionLabels: ['其他或暂不确定。', '对模型可靠性的检查与评估'],
      answerText: '',
      answerData: { selections: ['D', 'B'], selectionOrder: ['D', 'B'], targetCount: 3 },
      trustScore: null,
    });
    const csv = responsesToCsv([sampleResponse(), multi]);
    const lines = csv.split('\r\n');
    expect(lines).toHaveLength(3);
    expect(lines[1]).toContain('"你好,\n""世界"""');
    expect(lines[1]).toContain('expectation|concern|trust');
    expect(lines[1]).toContain('"{""length"":9,""skipped"":false}"');
    expect(lines[2]).toContain('concern|trust');
    expect(lines[2]).toContain('D|B');
    expect(lines[2]).toContain('其他或暂不确定。|对模型可靠性的检查与评估');

    const demoWithScore = responsesToCsv([sampleResponse({ isDemo: true, trustScore: 0, questionId: 'Q08', answerText: '' })]);
    const row = demoWithScore.split('\r\n')[1].split(',');
    expect(row[3]).toBe('1');
    expect(demoWithScore).toContain(',0,direction=disease;initial=B,1,');
  });

  it('与 createResponseRecord 输出兼容', () => {
    const session = makeSession();
    const answer = session.answers.Q11!;
    const rec = createResponseRecord({ session, questionId: 'Q11', answer, branch: session.branch, totalElapsedMs: 1000 });
    const csv = responsesToCsv([rec]);
    expect(csv).toContain('TEST-SESSION-FORMAL:Q11');
    expect(csv).toContain('P-TEST0001');
  });
});

describe('会话 CSV', () => {
  it('表头为 14 列，包含后续访谈字段与演示标记', () => {
    const session = makeSession({
      q17Text: null,
      isDemo: true,
    });
    session.followUp = { willing: 'yes', feedback: '愿意参加, 后续访谈', submittedAt: '2026-11-28T02:00:00.000Z' };
    const csv = sessionsToCsv([session]);
    const lines = csv.split('\r\n');
    const headers = lines[0].split(',');
    expect(headers).toHaveLength(14);
    expect(headers[0]).toBe('session_id');
    expect(headers[13]).toBe('followup_feedback');
    expect(lines).toHaveLength(2);
    expect(csv).toContain('TEST-SESSION-DEMO');
    expect(csv).toContain(',1,completed,1,');
    expect(lines[1].split(',')[6]).toBe('12');
    expect(csv).toContain('"愿意参加, 后续访谈"');
    expect(csv).toContain(',yes,');
    expect(csv).toContain('assistant');

    const empty = sessionsToCsv([]);
    expect(empty.split('\r\n')).toHaveLength(1);
  });
});

describe('参与者汇总宽表 CSV', () => {
  it('表头 46 列，包含五选二、四轮信任与卡片展示/打开/跳过字段，且不含已移除的题目列', () => {
    const csv = participantsToCsv([]);
    const rows = parseCsv(csv);
    expect(rows).toHaveLength(1);
    const headers = rows[0];
    expect(headers).toHaveLength(46);
    expect(headers[0]).toBe('session_id');
    expect(headers[45]).toBe('followup_feedback');
    [
      'q06_presentation_order',
      'q06_selected',
      'q06_selected_labels',
      'q06_submitted',
      'q06_submitted_at',
      'q08_trust',
      'q11_trust',
      'q12_trust',
      'q14_trust',
      'cards_seen',
      'cards_shown',
      'cards_opened',
      'cards_skipped',
    ].forEach((h) => expect(headers).toContain(h));
    expect(headers.some((h) => /q03|q09|q10|q13/.test(h))).toBe(false);
  });

  it('每名参与者一行，正确输出 12 道主线口径、五选二、四轮信任、卡片、后续访谈与特殊字符', () => {
    const session = makeSession({ q17Text: '你好,\n"世界"', isDemo: true });
    session.cardsSeen = ['k01', 'k05', 'k03'];
    session.cardsShown = ['k01', 'k05', 'k03'];
    session.cardsOpened = ['k01', 'k05'];
    session.cardsSkipped = ['k03'];
    session.followUp = { willing: 'yes', feedback: '愿意参加, "后续"访谈', submittedAt: '2026-11-28T02:00:00.000Z' };
    const csv = participantsToCsv([session]);
    const rows = parseCsv(csv);
    expect(rows).toHaveLength(2);
    expect(rows[1]).toHaveLength(rows[0].length);
    const cols = Object.fromEntries(rows[0].map((h, i) => [h, i]));
    const cell = (h: string) => rows[1][cols[h]];

    expect(cell('session_id')).toBe('TEST-SESSION-DEMO');
    expect(cell('participant_id')).toBe('P-TEST0001');
    expect(cell('is_demo')).toBe('1');
    expect(cell('status')).toBe('completed');
    expect(cell('completed')).toBe('1');
    expect(cell('consent')).toBe('1');
    expect(cell('duration_ms')).toBe('1440000');
    expect(cell('answered_count')).toBe('12');
    expect(cell('total_questions')).toBe('12');
    expect(cell('direction_id')).toBe('disease');
    expect(cell('direction_assigned_by_system')).toBe('0');
    expect(cell('direction_choice')).toBe('A');
    expect(cell('collaboration_mode')).toBe('assistant');
    expect(cell('initial_protocol')).toBe('B');
    expect(cell('initial_permissions')).toBe('routine');
    expect(cell('publish_choice')).toBe('C');
    expect(cell('reauth_choice')).toBe('A');
    expect(cell('final_permissions')).toBe('routine');
    expect(cell('q06_presentation_order')).toBe('basis|process|limitations|human_review|validation');
    expect(cell('q06_presentation_order')).toBe(getQ06PresentationOrder().join('|'));
    expect(cell('q06_selected')).toBe('basis|limitations');
    expect(cell('q06_selected_labels')).toBe('预测依据|出错可能');
    expect(cell('q06_submitted')).toBe('1');
    expect(cell('q06_submitted_at')).toBe(session.answers.Q06!.answeredAt);
    expect(cell('q07_publish')).toBe('C');
    expect(cell('q08_trust')).toBe('T3');
    expect(cell('q11_trust')).toBe('T3');
    expect(cell('q12_trust')).toBe('T3');
    expect(cell('q14_trust')).toBe('T3');
    expect(cell('q15_reauth')).toBe('A');
    expect(cell('q15_final_permissions')).toBe('routine');
    expect(cell('q15_permissions_modified')).toBe('0');
    expect(cell('q16_safeguards')).toBe('B|E|G');
    expect(cell('q17_letter')).toBe('你好,\n"世界"');
    expect(cell('q17_skipped')).toBe('0');
    expect(cell('cards_seen')).toBe('k01|k05|k03');
    expect(cell('cards_shown')).toBe('k01|k05|k03');
    expect(cell('cards_opened')).toBe('k01|k05');
    expect(cell('cards_skipped')).toBe('k03');
    expect(cell('followup_willing')).toBe('yes');
    expect(cell('followup_submitted_at')).toBe('2026-11-28T02:00:00.000Z');
    expect(cell('followup_feedback')).toBe('愿意参加, "后续"访谈');

    expect(csv).toContain('"你好,\n""世界"""');
    expect(csv).toContain('"愿意参加, ""后续""访谈"');
  });

  it('Q17 跳过、未填写与无记录三种状态均可区分', () => {
    const skipped = makeSession({ q17Text: null });
    const omitted = makeSession();
    delete omitted.answers.Q17;
    const rows = parseCsv(participantsToCsv([skipped, omitted]));
    const cols = Object.fromEntries(rows[0].map((h, i) => [h, i]));
    const cell = (rowIdx: number, h: string) => rows[rowIdx][cols[h]];

    expect(cell(1, 'q17_letter')).toBe('');
    expect(cell(1, 'q17_skipped')).toBe('1');
    expect(cell(1, 'answered_count')).toBe('12');
    expect(cell(2, 'q17_letter')).toBe('');
    expect(cell(2, 'q17_skipped')).toBe('');
    expect(cell(2, 'answered_count')).toBe('12');
  });

  it('未作答字段与不完整会话安全输出空字符串', () => {
    const empty = { ...makeSession(), answers: {}, branch: {} } as GameSession;
    const partial = makeSession({ isDemo: true });
    const rows = parseCsv(participantsToCsv([empty, partial]));
    expect(rows).toHaveLength(3);
    const cols = Object.fromEntries(rows[0].map((h, i) => [h, i]));
    const cell = (rowIdx: number, h: string) => rows[rowIdx][cols[h]];

    expect(cell(1, 'answered_count')).toBe('0');
    expect(cell(1, 'total_questions')).toBe('12');
    expect(cell(1, 'direction_id')).toBe('');
    expect(cell(1, 'direction_assigned_by_system')).toBe('');
    expect(cell(1, 'collaboration_mode')).toBe('assistant');
    expect(cell(1, 'initial_permissions')).toBe('');
    expect(cell(1, 'final_permissions')).toBe('');
    expect(cell(1, 'q06_presentation_order')).toBe('');
    expect(cell(1, 'q06_selected')).toBe('');
    expect(cell(1, 'q06_selected_labels')).toBe('');
    expect(cell(1, 'q06_submitted')).toBe('');
    expect(cell(1, 'q06_submitted_at')).toBe('');
    expect(cell(1, 'q08_trust')).toBe('');
    expect(cell(1, 'q14_trust')).toBe('');
    expect(cell(1, 'q15_permissions_modified')).toBe('');
    expect(cell(1, 'q17_letter')).toBe('');
    expect(cell(1, 'q17_skipped')).toBe('');
    expect(cell(1, 'cards_seen')).toBe('');
    expect(cell(1, 'cards_shown')).toBe('');
    expect(cell(1, 'cards_opened')).toBe('');
    expect(cell(1, 'cards_skipped')).toBe('');
    expect(cell(1, 'followup_willing')).toBe('');
    expect(cell(1, 'followup_feedback')).toBe('');
    expect(participantsToCsv([empty]).split('\r\n')).toHaveLength(2);
  });
});

describe('档案摘要、时长与时间戳', () => {
  it('buildArchiveSummaryText 包含协作风格标签、协作档案速览、四轮信任变化与声明', () => {
    const profile = buildArchiveProfile(makeSession());
    const tag = profile.collaborationTag;
    const text = buildArchiveSummaryText(profile);
    expect(text).toContain('CELL-01 人机科研协作档案（科普调研活动 · 虚构模拟）');
    expect(text).toContain('匿名编号：P-TEST0001');
    expect(text).toContain('任务完成状态：已完成 12/12 项调研互动');
    expect(text).toContain(`科研协作风格：${tag.label} · ${tag.tagline}`);
    expect(text).toContain('科研协作风格：稳健实践者 · 稳扎稳打，把可靠性放在前面');
    expect(text).toContain(tag.description);

    expect(text).toContain('【协作档案速览】');
    expect(text).toContain('- 研究方向：疾病研究 · 疾病机制模拟项目；协作模式：助手模式');
    expect(text).toContain('- 能力期待：预测可靠性（研究效率 1 点，预测可靠性 2 点，科学发现能力 1 点，信息透明度 1 点，易用性 1 点）');
    expect(text).toContain('- 初始协议：分级授权');
    expect(text).toContain('- 最终权限：分级授权（常规操作自主，重要调整需确认）（与初始设置一致）');
    expect(text).toContain('- 预测偏差后的授权调整：保持原有权限');
    expect(text).toContain('- 报告优先了解：预测依据、出错可能');
    expect(text).toContain('- 意外结果处理：记录为线索；报告公开发布倾向：向公众展示并说明');
    expect(text).toContain(`- 优先保障机制：${profile.safeguardLabels.join('；')}`);
    expect(profile.safeguardLabels).toHaveLength(3);

    expect(text).toContain('【四轮信任变化】');
    expect(text).toContain('- 初始信任：一般 → 信任建立：一般 → 信任受损：一般 → 信任修复：一般');
    expect(text).toContain('【给未来伙伴的信】希望未来的科研伙伴始终保持诚实与谨慎。');
    expect(text).toContain(
      '声明：科研协作风格标签仅用于趣味性总结，不属于科学人格测评，不设优劣等级；本档案仅呈现本次虚构科研模拟中的选择，不构成价值评判或知识评分，也不代表长期稳定的价值观。',
    );

    // 旧版逐题复述式摘要段落不再出现
    expect(text).not.toContain('【对虚拟细胞与 AI 的期待】');
    expect(text).not.toContain('【AI 自主权限设置倾向】');
    expect(text).not.toContain('【研究报告信息关注重点】');
    expect(text).not.toContain('研究的五个问题的首次呈现顺序');
    expect(text).not.toContain('【对 AI 科研协作的主要顾虑】');
    expect(text).not.toContain('【选择的安全保障措施】');
    expect(text).not.toContain('【四轮信任变化轨迹】');
    expect(text).not.toContain('STYLE_TAGS');
    expect(text).not.toContain('NaN');
    expect(text).not.toContain('undefined');
  });

  it('档案摘要反映权限调整、报告固定顺序与不同标签', () => {
    const tightened = buildArchiveSummaryText(buildArchiveProfile(makeSession({ protocol: 'C', q15Choice: 'B' })));
    expect(tightened).toContain('- 初始协议：范围授权');
    expect(tightened).toContain('- 最终权限：已暂停方案调整（保留：常规分析操作、提出研究假设）（与初始设置不同）');
    expect(tightened).toContain('- 预测偏差后的授权调整：收紧自主权限');

    const empty = buildArchiveSummaryText(
      buildArchiveProfile({ ...makeSession(), answers: {}, branch: {} } as GameSession),
    );
    expect(empty).toContain('已完成 0/12 项调研互动');
    expect(empty).toContain('- 研究方向：未记录；协作模式：助手模式');
    expect(empty).toContain('- 能力期待：未记录');
    expect(empty).toContain('- 初始协议：未签署');
    expect(empty).toContain('- 报告优先了解：未记录');
    expect(empty).toContain('- 优先保障机制：未记录');
    expect(empty).not.toContain('NaN');
    expect(empty).not.toContain('undefined');
  });

  it('档案摘要区分选填留言的封存、跳过与未填写三种状态', () => {
    const skipped = buildArchiveSummaryText(buildArchiveProfile(makeSession({ q17Text: null })));
    expect(skipped).toContain('已完成 12/12');
    expect(skipped).toContain('【给未来伙伴的信】已跳过（选填，未留言）');
    const session = makeSession();
    delete session.answers.Q17;
    const omitted = buildArchiveSummaryText(buildArchiveProfile(session));
    expect(omitted).toContain('【给未来伙伴的信】未填写（选填）');
  });

  it('formatDuration 处理秒、分钟与异常值', () => {
    expect(formatDuration(0)).toBe('0 秒');
    expect(formatDuration(-1000)).toBe('0 秒');
    expect(formatDuration(Number.NaN)).toBe('0 秒');
    expect(formatDuration(45000)).toBe('45 秒');
    expect(formatDuration(60000)).toBe('1 分 00 秒');
    expect(formatDuration(65000)).toBe('1 分 05 秒');
    expect(formatDuration(90000)).toBe('1 分 30 秒');
    expect(formatDuration(3661000)).toBe('61 分 01 秒');
  });

  it('exportStamp 输出 YYYYMMDD-HHmm', () => {
    expect(exportStamp(new Date(2026, 10, 27, 9, 5))).toBe('20261127-0905');
    expect(exportStamp(new Date(2026, 0, 3, 14, 30))).toBe('20260103-1430');
    expect(exportStamp()).toMatch(/^\d{8}-\d{4}$/);
  });
});
