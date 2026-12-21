import type { ArchiveProfile } from '../game/types';
import { TRUST_OPTIONS, UPGRADE_TOTAL_POINTS } from '../data/questions';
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

export function drawArchiveCard(profile: ArchiveProfile): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = CARD_WIDTH;
  canvas.height = CARD_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('此浏览器暂不支持生成档案图片。');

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
  ctx.fillText('ARCHIVE // CELL-01 · iGEM 虚构科研模拟', PAD_X, y);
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
    { label: '研究方向', value: profile.direction?.title ?? '未记录' },
    { label: '主线进度', value: `${profile.answeredCount}/${profile.totalQuestions}` },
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

  const drawSection = (title: string, lines: string[]): void => {
    ctx.fillStyle = 'rgba(0, 217, 255, 0.78)';
    ctx.font = `600 17px ${SANS}`;
    ctx.fillText(title, PAD_X, y);
    y += 10;
    ctx.strokeStyle = 'rgba(0, 217, 255, 0.22)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(PAD_X, y);
    ctx.lineTo(PAD_X + 44, y);
    ctx.stroke();
    y += 26;
    ctx.fillStyle = 'rgba(230, 241, 255, 0.88)';
    ctx.font = `500 21px ${SANS}`;
    for (const line of lines.flatMap((text) => wrapText(ctx, text, CONTENT_W))) {
      ctx.fillText(line, PAD_X, y);
      y += 34;
    }
    y += 22;
  };

  ctx.font = `500 21px ${SANS}`;
  const review = wrapText(ctx, profile.review, CONTENT_W - 48);
  const boxHeight = 140 + review.length * 33;
  ctx.fillStyle = 'rgba(0, 217, 255, 0.06)';
  ctx.fillRect(PAD_X, y - 30, CONTENT_W, boxHeight);
  ctx.strokeStyle = 'rgba(0, 217, 255, 0.38)';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(PAD_X + 0.5, y - 29.5, CONTENT_W - 1, boxHeight - 1);
  ctx.fillStyle = 'rgba(0, 217, 255, 0.8)';
  ctx.font = `600 16px ${SANS}`;
  ctx.fillText('REVIEW // 这次你怎样与我合作', PAD_X + 24, y);
  ctx.fillStyle = '#E6F1FF';
  ctx.font = `700 42px ${SANS}`;
  ctx.fillText('我的协作选择', PAD_X + 24, y + 56);
  ctx.fillStyle = 'rgba(230, 241, 255, 0.84)';
  ctx.font = `500 21px ${SANS}`;
  review.forEach((line, i) => ctx.fillText(line, PAD_X + 24, y + 96 + i * 33));
  y += boxHeight + 12;

  drawSection('01 · 研究方向', [
    `${profile.direction?.title ?? '未记录'}　${profile.direction?.invitation ?? ''}`,
    `共同课题　${profile.researchTopic}`,
    profile.direction?.outlook ?? '',
  ]);
  drawSection('02 · 能力期待', [`最高项　${profile.topUpgradeLabels.join('、') || '未记录'}`]);
  const barWidth = CONTENT_W - 260;
  for (const item of profile.upgradeAllocation) {
    ctx.fillStyle = '#E6F1FF';
    ctx.fillText(item.label, PAD_X, y);
    ctx.fillText(`${item.points} / ${UPGRADE_TOTAL_POINTS} 点`, PAD_X + CONTENT_W - 80, y);
    ctx.fillStyle = 'rgba(0, 217, 255, 0.13)';
    ctx.fillRect(PAD_X + 145, y - 13, barWidth, 9);
    ctx.fillStyle = '#00D9FF';
    ctx.fillRect(PAD_X + 145, y - 13, (item.points / UPGRADE_TOTAL_POINTS) * barWidth, 9);
    y += 37;
  }
  y += 15;
  drawSection('03 · 两份协议', [
    `理想能力　${profile.idealCapabilityLabel}`,
    `初次授权　${profile.initialProtocolLabel}　→　再次授权　${profile.finalProtocolLabel}（${profile.permissionChange}）`,
    profile.permissionComparison,
  ]);
  drawSection('04 · 信息关注点', [
    `研究顾虑　${profile.concernLabels.join('、') || '未记录'}`,
    `先问的问题　${profile.reportQuestion}`,
  ]);
  drawSection('05 · 两条建议（不分先后）', [profile.safeguardLabels.join('　/　') || '未记录']);
  drawSection('06 · 三次信心判断', [profile.trustTrend]);

  // Unknown responses sit outside the scale and break both adjacent segments.
  const left = PAD_X + 180;
  const right = CARD_WIDTH - PAD_X - 105;
  const rowY = (score: number) => y + (5 - score) * 40;
  ctx.font = `500 19px ${SANS}`;
  for (const option of TRUST_OPTIONS) {
    if (option.score === null) continue;
    const lineY = rowY(option.score);
    ctx.fillStyle = 'rgba(230, 241, 255, 0.7)';
    ctx.fillText(option.label, PAD_X, lineY + 6);
    ctx.fillStyle = 'rgba(230, 241, 255, 0.16)';
    ctx.fillRect(left, lineY, right - left, 1);
  }
  const points = profile.trustPoints.map((point, i) => ({
    ...point, x: left + (right - left) * i / 2, y: point.score === null ? y + 195 : rowY(point.score),
  }));
  ctx.textAlign = 'center';
  points.forEach((point, i) => {
    const previous = points[i - 1];
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#00D9FF';
    if (previous && previous.score !== null && point.score !== null) {
      ctx.beginPath();
      ctx.moveTo(previous.x, previous.y);
      ctx.lineTo(point.x, point.y);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(point.x, point.y, 7, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#00D9FF';
    if (point.score !== null) ctx.fill();
    ctx.fillText(point.trustLabel, point.x, y + 262);
    ctx.fillStyle = '#E6F1FF';
    ctx.fillText(point.label, point.x, y + 231);
  });
  ctx.textAlign = 'left';
  y += 325;
  drawSection('CELL-01 结束语', [profile.closingMessage]);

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
  ctx.fillText('本档案仅回顾这次合作中的选择。所有实验与预测均为虚构科研模拟。', PAD_X, footerY);
  ctx.fillStyle = 'rgba(0, 217, 255, 0.65)';
  ctx.font = `600 16px ${DISPLAY}`;
  ctx.fillText('CELL-01 · iGEM', PAD_X, footerY + 30);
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
  downloadBlob(`CELL-01-archive-${stamp}.png`, blob);
  return true;
}

export { CARD_WIDTH as ARCHIVE_CARD_WIDTH, CARD_HEIGHT as ARCHIVE_CARD_HEIGHT };
