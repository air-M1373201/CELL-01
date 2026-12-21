import { describe, expect, it } from 'vitest';
import type { GameSession, ResponseRecord } from '../game/types';
import { generateDemoData } from '../services/demoData';
import {
  copyText, csvEscape, exportStamp, formatDuration, participantsToCsv, responsesToCsv, sessionsToCsv,
} from '../services/exportCsv';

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

function records(csv: string) {
  const [headers, ...rows] = parseCsv(csv);
  expect(new Set(headers).size).toBe(headers.length);
  return rows.map(row => {
    expect(row).toHaveLength(headers.length);
    return Object.fromEntries(headers.map((key, i) => [key, row[i]]));
  });
}

const { sessions, responses } = generateDemoData(Date.parse('2026-05-06T10:00Z'));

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

describe('研究人员导出', () => {
  it('复制功能不可用时清理临时文本框', async () => {
    const before = document.querySelectorAll('textarea').length;
    await expect(copyText('测试内容')).resolves.toBe(false);
    expect(document.querySelectorAll('textarea')).toHaveLength(before);
  });

  it('作答明细包含版本、原始选项、随机呈现顺序和无法判断项', () => {
    const rows = records(responsesToCsv(responses));
    expect(rows).toHaveLength(responses.length);
    const r = responses.find(r => r.questionId === 'Q08')!;
    expect(rows.find(row => row.response_id === r.id)).toMatchObject({
      schema_version: '2', session_id: r.sessionId, is_demo: '1',
      option_ids: r.optionIds.join('|'), option_labels: r.optionLabels.join('|'),
      presentation_order: (r.answerData.presentationOrder as string[]).join('|'),
    });
    expect(rows.find(row => row.option_ids === 'T6')).toMatchObject({ trust_score: '', confidence_unknown: '1' });
    expect(rows.find(row => row.option_ids === 'T1')).toMatchObject({ trust_score: '1', confidence_unknown: '0' });
  });

  it('会话表保持各题答案原文，含首问信息的实际回答顺序', () => {
    const rows = records(sessionsToCsv(sessions));
    expect(rows).toHaveLength(sessions.length);
    expect(rows[0]).toMatchObject({ schema_version: '2', is_demo: '1', answered_count: '11', consent: '1' });
    expect(JSON.parse(rows[0].answers)).toEqual(sessions[0].answers);
    expect(JSON.parse(rows[1].presentation_orders)).toEqual({
      ...sessions[1].optionOrders, Q05: sessions[1].answers.Q05!.answerData.presentationOrder,
    });
    expect(JSON.parse(rows[1].option_ids).Q05).toEqual(sessions[1].answers.Q05!.optionIds);
    expect(JSON.parse(rows[1].option_labels).Q04).toEqual(sessions[1].answers.Q04!.optionLabels);
    expect(rows[5].confidence_unknown.split('|')).toContain('Q06-1');
    expect(rows.at(-1)).toMatchObject({ consent: '0', answered_count: '0', status: 'declined' });
  });

  it('参与者汇总逐会话输出，区分跳过、未提交和未完成', () => {
    const rows = records(participantsToCsv(sessions));
    const first = sessions[0];
    expect(rows).toHaveLength(sessions.length);
    expect(rows[0]).toMatchObject({
      schema_version: '2', is_demo: '1', answered_count: '11', total_questions: '8', total_answer_items: '11',
      q03_1_ideal: first.branch.idealProtocol, q03_2_initial: first.branch.initialProtocol, q07_authorization: first.branch.reauthChoice,
      q04_concerns: 'G', q05_first_question: 'A', q05_report_order: 'A|B|C|D', q06_1_trust: 'T1', q06_1_score: '1',
      q08_safeguards: 'A|D', q09_letter: first.answers.Q09!.answerText, q09_skipped: '0',
      followup_feedback: first.followUp!.feedback, followup_willing: first.followUp!.willing,
    });
    expect(rows[1]).toMatchObject({ q09_letter: '', q09_skipped: '1' });
    expect(rows[2]).toMatchObject({ q09_letter: '', q09_skipped: '' });
    expect(rows[5]).toMatchObject({ q06_1_trust: 'T6', q06_1_score: '' });
    expect(rows[24]).toMatchObject({ duration_ms: '', completed: '0', q06_1_trust: '', q07_authorization: '', answered_count: '6' });
    expect(JSON.parse(rows[1].q02_allocation)).toEqual(sessions[1].answers.Q02!.answerData.allocation);
    expect(rows[1].q02_top_areas.split('|')).toEqual(sessions[1].answers.Q02!.answerData.topAreas);
  });

  it('旧题本缺省版本按 v1 导出，旧版 0 分和原文完整保留，不套用新版题号', () => {
    const legacy: ResponseRecord = {
      ...responses[0], schemaVersion: undefined, questionId: 'Q08', optionIds: ['T1'], optionLabels: ['旧版评分'],
      answerData: { trustScore: 0 }, trustScore: 0, isDemo: false,
    };
    const session: GameSession = {
      ...sessions[0], isDemo: false, schemaVersion: 1, answers: {
        Q08: { ...sessions[0].answers.Q08!, optionIds: legacy.optionIds, optionLabels: legacy.optionLabels, answerData: legacy.answerData },
      },
    };
    expect(records(responsesToCsv([legacy]))[0]).toMatchObject({
      schema_version: '1', is_demo: '0', option_labels: '旧版评分', trust_score: '0',
    });
    for (const csv of [sessionsToCsv([session]), participantsToCsv([session])]) {
      const data = records(csv)[0];
      expect(data.schema_version).toBe('1');
      expect(JSON.parse(data.answers)).toEqual(session.answers);
    }
    expect(records(participantsToCsv([session]))[0]).toMatchObject({ q08_safeguards: '', q06_1_trust: '' });
  });

  it('多行留言保留引号、逗号和空格，导出文本不触发表格公式', () => {
    const answerText = '第一行,"引号"\n第二行 ';
    const row = records(responsesToCsv([{ ...responses[0], answerText }]))[0];
    expect(row.answer_text).toBe(answerText);
    expect(csvEscape(' =1+1')).toBe("' =1+1");
    expect(csvEscape(-2)).toBe('-2');
    const s = structuredClone(sessions[0]);
    s.followUp!.feedback = '=1+1';
    expect(records(sessionsToCsv([s]))[0].followup_feedback).toBe("'=1+1");
  });

  it('导出访谈联系方式与同意时间，并防止公式注入', () => {
    const s = structuredClone(sessions[0]);
    const contactAt = '2026-05-06T10:30:00.000Z';
    s.followUp!.contact = 'helper@example.invalid';
    s.followUp!.contactAt = contactAt;
    const sessionRow = records(sessionsToCsv([s]))[0];
    expect(sessionRow).toMatchObject({
      followup_willing: s.followUp!.willing, followup_contact: 'helper@example.invalid',
      followup_contact_at: contactAt,
    });
    const participantRow = records(participantsToCsv([s]))[0];
    expect(participantRow).toMatchObject({
      followup_contact: 'helper@example.invalid', followup_contact_at: contactAt, interview_contact_at: contactAt,
    });
    expect(records(sessionsToCsv([sessions[0]]))[0]).toMatchObject({ followup_contact: '', followup_contact_at: '' });
    expect(records(participantsToCsv([sessions[0]]))[0]).toMatchObject({ followup_contact: '', interview_contact_at: '' });

    const injected = structuredClone(sessions[0]);
    injected.followUp!.contact = '=HYPERLINK("https://example.invalid")';
    expect(records(sessionsToCsv([injected]))[0].followup_contact).toBe("'=HYPERLINK(\"https://example.invalid\")");
    expect(csvEscape('+123')).toBe("'+123");
    expect(csvEscape('@SUM(A1)')).toBe("'@SUM(A1)");
  });
});

describe('时长与时间戳', () => {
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
