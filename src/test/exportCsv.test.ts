import { describe, expect, it } from 'vitest';
import {
  buildArchiveSummaryText,
  csvEscape,
  exportStamp,
  formatDuration,
  responsesToCsv,
  sessionsToCsv,
} from '../services/exportCsv';
import { createResponseRecord } from '../game/recordBuilder';
import { buildArchiveProfile } from '../game/resultGenerator';
import { makeSession } from './helpers';
import type { ResponseRecord } from '../game/types';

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
      id: 'SES-1:Q13',
      questionId: 'Q13',
      dimension: 'concern',
      dimensions: ['concern', 'trust'],
      optionIds: ['D', 'B'],
      optionLabels: ['后续安排', '影响范围'],
      answerText: '',
      answerData: { viewedOrder: ['D', 'B'] },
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
    expect(lines[2]).toContain('后续安排|影响范围');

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
    expect(csv).toContain('"愿意参加, 后续访谈"');
    expect(csv).toContain(',yes,');

    const empty = sessionsToCsv([]);
    expect(empty.split('\r\n')).toHaveLength(1);
  });
});

describe('档案摘要、时长与时间戳', () => {
  it('buildArchiveSummaryText 包含关键字段与免责声明', () => {
    const profile = buildArchiveProfile(makeSession());
    const text = buildArchiveSummaryText(profile);
    expect(text).toContain('CELL-01');
    expect(text).toContain('匿名编号：P-TEST0001');
    expect(text).toContain('已完成 17/17');
    expect(text).toContain('疾病研究');
    expect(text).toContain(profile.styleTag.label);
    expect(text).toContain('趣味标签，非心理测评');
    expect(text).toContain('不构成人格分类、价值评判或知识评分');
    expect(text).toContain('→');
    expect(text).toContain('疾病机制模拟项目');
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
