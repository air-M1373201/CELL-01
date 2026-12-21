import type { ArchiveProfile } from '../game/types';
import { downloadBlob } from './exportCsv';

const CARD_WIDTH = 1080;
const CARD_HEIGHT = 2220;
const PAD_X = 80;
const CONTENT_W = CARD_WIDTH - PAD_X * 2;

const SANS = '"Noto Sans SC", "PingFang SC", "Microsoft YaHei", "Hiragino Sans GB", sans-serif';
const DISPLAY = 'Orbitron, "Noto Sans SC", "Microsoft YaHei", sans-serif';

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const out: string[] = [];
  for (const para of String(text ?? '').split(/\r?\n/)) {
    if (!para.trim()) {
      out.push('');
      continue;
    }
    let line = '';
    for (const ch of Array.from(para)) {
      const test = line + ch;
      if (ctx.measureText(test).width > maxWidth && line) {
        out.push(line);
        line = ch;
      } else {
        line = test;
      }
    }
    if (line) out.push(line);
  }
  return out;
}

function drawCorner(ctx: CanvasRenderingContext2D, x: number, y: number, dx: number, dy: number): void {
  ctx.beginPath();
  ctx.moveTo(x + dx * 34, y);
  ctx.lineTo(x, y);
  ctx.lineTo(x, y + dy * 34);
  ctx.stroke();
}

function truncate(text: string, max: number): string {
  const chars = Array.from(text);
  return chars.length > max ? `${chars.slice(0, max).join('')}…` : text;
}

export function drawArchiveCard(profile: ArchiveProfile): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = CARD_WIDTH;
  canvas.height = CARD_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  // 背景
  const bg = ctx.createLinearGradient(0, 0, CARD_WIDTH, CARD_HEIGHT);
  bg.addColorStop(0, '#061120');
  bg.addColorStop(0.5, '#0A1A30');
  bg.addColorStop(1, '#050B16');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);

  const glow = ctx.createRadialGradient(CARD_WIDTH / 2, 120, 20, CARD_WIDTH / 2, 120, 640);
  glow.addColorStop(0, 'rgba(0, 217, 255, 0.22)');
  glow.addColorStop(1, 'rgba(0, 217, 255, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, CARD_WIDTH, 760);

  // 网格
  ctx.strokeStyle = 'rgba(0, 217, 255, 0.06)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= CARD_WIDTH; x += 54) {
    ctx.beginPath();
    ctx.moveTo(x + 0.5, 0);
    ctx.lineTo(x + 0.5, CARD_HEIGHT);
    ctx.stroke();
  }
  for (let y = 0; y <= CARD_HEIGHT; y += 54) {
    ctx.beginPath();
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(CARD_WIDTH, y + 0.5);
    ctx.stroke();
  }

  // 外框与角标
  ctx.strokeStyle = 'rgba(0, 217, 255, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(34.5, 34.5, CARD_WIDTH - 69, CARD_HEIGHT - 69);
  ctx.strokeStyle = 'rgba(0, 217, 255, 0.85)';
  ctx.lineWidth = 3;
  drawCorner(ctx, 34, 34, 1, 1);
  drawCorner(ctx, CARD_WIDTH - 34, 34, -1, 1);
  drawCorner(ctx, 34, CARD_HEIGHT - 34, 1, -1);
  drawCorner(ctx, CARD_WIDTH - 34, CARD_HEIGHT - 34, -1, -1);

  ctx.textBaseline = 'alphabetic';
  let y = 112;

  // 页眉
  ctx.fillStyle = 'rgba(0, 217, 255, 0.82)';
  ctx.font = `600 20px ${DISPLAY}`;
  ctx.fillText('ARCHIVE // CELL-01 · iGEM 科普调研', PAD_X, y);
  y += 84;

  ctx.shadowColor = 'rgba(0, 217, 255, 0.7)';
  ctx.shadowBlur = 28;
  ctx.fillStyle = '#E6F1FF';
  ctx.font = `700 74px ${DISPLAY}`;
  ctx.fillText('CELL-01', PAD_X, y);
  ctx.shadowBlur = 0;
  ctx.shadowColor = 'transparent';
  const brandWidth = ctx.measureText('CELL-01').width;
  ctx.fillStyle = 'rgba(0, 217, 255, 0.85)';
  ctx.font = `600 22px ${SANS}`;
  ctx.fillText('人机科研协作档案', PAD_X + brandWidth + 28, y - 32);
  ctx.fillStyle = 'rgba(230, 241, 255, 0.45)';
  ctx.font = `500 16px ${DISPLAY}`;
  ctx.fillText('HUMAN–AI RESEARCH COLLABORATION ARCHIVE', PAD_X + brandWidth + 28, y - 6);

  y += 26;
  ctx.strokeStyle = 'rgba(0, 217, 255, 0.4)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(PAD_X, y);
  ctx.lineTo(CARD_WIDTH - PAD_X, y);
  ctx.stroke();
  y += 46;

  // 基础信息
  const completedDate = (() => {
    const d = new Date(profile.completedAt);
    if (Number.isNaN(d.getTime())) return '未记录';
    return d.toLocaleString('zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
  })();
  const info = [
    { label: '匿名编号', value: profile.participantId },
    { label: '任务完成状态', value: `已完成 ${profile.answeredCount}/${profile.totalQuestions} 项互动` },
    { label: '完成时间', value: completedDate },
  ];
  const colW = CONTENT_W / 3;
  info.forEach((item, i) => {
    const x = PAD_X + colW * i;
    ctx.fillStyle = 'rgba(230, 241, 255, 0.45)';
    ctx.font = `500 17px ${SANS}`;
    ctx.fillText(item.label, x, y);
    ctx.fillStyle = '#E6F1FF';
    ctx.font = `600 24px ${SANS}`;
    ctx.fillText(item.value, x, y + 36);
  });
  y += 82;

  const drawSection = (title: string, lines: string[], lineHeight = 34, size = 21, maxLines = 6): void => {
    ctx.fillStyle = 'rgba(0, 217, 255, 0.78)';
    ctx.font = `600 18px ${SANS}`;
    ctx.fillText(title, PAD_X, y);
    y += 12;
    ctx.strokeStyle = 'rgba(0, 217, 255, 0.22)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(PAD_X, y);
    ctx.lineTo(PAD_X + 44, y);
    ctx.stroke();
    y += 24;
    ctx.fillStyle = 'rgba(230, 241, 255, 0.88)';
    ctx.font = `500 ${size}px ${SANS}`;
    for (const line of lines.slice(0, maxLines)) {
      ctx.fillText(line, PAD_X, y);
      y += lineHeight;
    }
    y += 16;
  };

  ctx.font = `500 21px ${SANS}`;

  // 01 研究方向
  const dirText = `研究方向：${profile.direction?.title ?? '未记录'}${
    profile.directionAssignedBySystem ? '（由系统随机分配）' : ''
  } · 协作模式：${profile.collaborationModeLabel}`;
  drawSection('01 · 研究方向', wrapText(ctx, dirText, CONTENT_W), 34, 21, 3);

  // 02 对虚拟细胞与 AI 的期待
  drawSection(
    '02 · 对虚拟细胞与 AI 的期待',
    profile.expectationPoints.flatMap((p) => wrapText(ctx, `${p.label}：${p.value}`, CONTENT_W)),
    34,
    21,
    4,
  );

  // 03 AI 自主权限设置倾向
  const permLines = profile.permissionPoints.flatMap((p, i) => {
    const suffix =
      i === 1 && profile.finalPermissions ? (profile.permissionChanged ? '（相对初始已调整）' : '（与初始一致）') : '';
    return wrapText(ctx, `${p.label}：${p.value}${suffix}`, CONTENT_W);
  });
  drawSection('03 · AI 自主权限设置倾向', permLines, 34, 21, 5);

  // 04 研究报告信息关注重点
  const focusLine =
    profile.reportFocus.length > 0
      ? `优先了解的两项：${profile.reportFocus.map((r) => r.question).join('；')}`
      : '优先了解的两项：未记录';
  const orderLine =
    profile.reportPresentationOrder.length > 0
      ? `五个问题的首次呈现顺序：${profile.reportPresentationOrder.join(' → ')}`
      : '五个问题的首次呈现顺序：未作答';
  drawSection(
    '04 · 研究报告信息关注重点',
    [focusLine, orderLine].flatMap((l) => wrapText(ctx, l, CONTENT_W)),
    34,
    21,
    4,
  );

  // 05 四轮信任变化轨迹
  const trustLine = profile.trustPoints
    .map((p) => `${p.shortLabel}：${p.optionId ? p.trustLabel : '未记录'}`)
    .join(' → ');
  drawSection('05 · 四轮信任变化轨迹', wrapText(ctx, trustLine, CONTENT_W), 34, 21, 3);

  // 06 对 AI 科研协作的主要顾虑
  drawSection(
    '06 · 对 AI 科研协作的主要顾虑',
    profile.concernPoints.flatMap((p) => wrapText(ctx, `${p.label}：${p.value}`, CONTENT_W)),
    34,
    21,
    4,
  );

  // 07 选择的安全保障措施
  drawSection(
    '07 · 选择的安全保障措施',
    wrapText(ctx, profile.safeguardLabels.join(' / ') || '未记录', CONTENT_W),
    34,
    21,
    2,
  );

  // 08 给未来的一封信
  const letterLines = profile.letterText
    ? wrapText(ctx, `“${truncate(profile.letterText, 110)}”`, CONTENT_W).slice(0, 2)
    : [profile.letterSkipped ? '（你选择了跳过这封选填信件）' : '（尚未填写，欢迎在协作档案页留下选填信件）'];
  drawSection('08 · 给未来科研伙伴的一封信', letterLines, 34, 21, 2);

  // 结束语
  drawSection('CELL-01 结束语', wrapText(ctx, truncate(profile.closingMessage, 190), CONTENT_W).slice(0, 3), 34, 21, 3);

  // 页脚
  const footerY = CARD_HEIGHT - 96;
  ctx.strokeStyle = 'rgba(0, 217, 255, 0.3)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(PAD_X, footerY - 30);
  ctx.lineTo(CARD_WIDTH - PAD_X, footerY - 30);
  ctx.stroke();
  ctx.fillStyle = 'rgba(230, 241, 255, 0.5)';
  ctx.font = `400 17px ${SANS}`;
  ctx.fillText('本档案仅呈现本次虚构科幻科研模拟中的选择与变化，不构成人格分类、价值评判或知识评分。', PAD_X, footerY);
  ctx.fillStyle = 'rgba(0, 217, 255, 0.65)';
  ctx.font = `600 16px ${DISPLAY}`;
  ctx.fillText(`CELL-01 · ${profile.sessionId}`, PAD_X, footerY + 30);
  ctx.textAlign = 'right';
  ctx.fillText('SIMULATED · NOT A REAL EXPERIMENT', CARD_WIDTH - PAD_X, footerY + 30);
  ctx.textAlign = 'left';

  return canvas;
}

export async function downloadArchiveImage(profile: ArchiveProfile, stamp: string): Promise<boolean> {
  const canvas = drawArchiveCard(profile);
  const blob = await new Promise<Blob | null>((resolve) => {
    try {
      canvas.toBlob((b) => resolve(b), 'image/png');
    } catch {
      resolve(null);
    }
  });
  if (!blob) return false;
  downloadBlob(`CELL-01-archive-${profile.participantId}-${stamp}.png`, blob);
  return true;
}

export { CARD_WIDTH as ARCHIVE_CARD_WIDTH, CARD_HEIGHT as ARCHIVE_CARD_HEIGHT };
