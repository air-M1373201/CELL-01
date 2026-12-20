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

  // 风格标签
  const tagH = 138;
  ctx.fillStyle = 'rgba(0, 217, 255, 0.06)';
  ctx.fillRect(PAD_X, y, CONTENT_W, tagH);
  ctx.strokeStyle = 'rgba(0, 217, 255, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(PAD_X + 0.5, y + 0.5, CONTENT_W - 1, tagH - 1);
  ctx.fillStyle = 'rgba(0, 217, 255, 0.8)';
  ctx.font = `600 17px ${SANS}`;
  ctx.fillText('协作风格标签 · 趣味标签，非心理测评，不代表优劣', PAD_X + 26, y + 36);
  ctx.fillStyle = '#E6F1FF';
  ctx.font = `700 32px ${SANS}`;
  ctx.fillText(profile.styleTag.label, PAD_X + 26, y + 78);
  ctx.fillStyle = 'rgba(230, 241, 255, 0.65)';
  ctx.font = `400 19px ${SANS}`;
  ctx.fillText(truncate(profile.styleTag.description, 40), PAD_X + 26, y + 112);
  y += tagH + 48;

  const drawSection = (title: string, lines: string[], lineHeight = 35, size = 21): void => {
    ctx.fillStyle = 'rgba(0, 217, 255, 0.78)';
    ctx.font = `600 18px ${SANS}`;
    ctx.fillText(title, PAD_X, y);
    y += 14;
    ctx.strokeStyle = 'rgba(0, 217, 255, 0.22)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(PAD_X, y);
    ctx.lineTo(PAD_X + 44, y);
    ctx.stroke();
    y += 28;
    ctx.fillStyle = 'rgba(230, 241, 255, 0.88)';
    ctx.font = `500 ${size}px ${SANS}`;
    for (const line of lines) {
      ctx.fillText(line, PAD_X, y);
      y += lineHeight;
    }
    y += 20;
  };

  ctx.font = `500 21px ${SANS}`;

  // 研究方向与协作
  const dirLines = [
    `研究方向：${profile.direction?.title ?? '未记录'}${profile.directionAssignedBySystem ? '（由系统随机分配）' : ''}`,
    `协作模式：${profile.collaborationModeLabel}`,
    `意外结果处理：${profile.incidentChoiceLabel}　·　报告展示：${profile.publishChoiceLabel}`,
  ];
  drawSection('01 · 研究方向与协作模式', dirLines.flatMap((l) => wrapText(ctx, l, CONTENT_W)));

  // 协议与权限
  const permLines = [
    `初始协议：${profile.initialProtocolLabel}`,
    `最终权限：${profile.finalPermissions ? profile.finalPermissionSummary : '未记录'}${
      profile.permissionChanged ? '（相对初始已调整）' : '（与初始一致）'
    }`,
  ];
  drawSection('02 · 协作协议与自主权限', permLines.flatMap((l) => wrapText(ctx, l, CONTENT_W)));

  // 升级点
  const upgradeLine = profile.upgradeAllocation.map((u) => `${u.label} ${u.points} 点`).join(' · ');
  const upgradeLines = [
    `升级点分配（共 6 点）：${upgradeLine || '未记录'}`,
    `投入最多：${profile.topUpgradeLabels.join('、') || '未记录'}`,
  ];
  drawSection('03 · 系统升级计划', upgradeLines.flatMap((l) => wrapText(ctx, l, CONTENT_W)));

  // 查阅与调查
  const inspectLine =
    profile.inspectedOrder.length > 0
      ? `报告查阅顺序：${profile.inspectedOrder.map((i) => i.label).join(' → ')}`
      : '报告查阅：未展开任何条目，直接进入下一环节';
  const invLine =
    profile.investigationOrder.length > 0
      ? `问题调查顺序：${profile.investigationOrder.map((l) => l.split('：')[0]).join(' → ')}`
      : `问题调查：最先查阅「${profile.firstInvestigationFocus}」`;
  const safeLine = `优先保障机制：${profile.safeguardLabels.join(' / ') || '未记录'}`;
  drawSection(
    '04 · 信息查阅与问题调查',
    [inspectLine, invLine, safeLine].flatMap((l) => wrapText(ctx, l, CONTENT_W)),
  );

  // 信任变化
  const trustLine = profile.trustPoints.map((p) => `${p.label}：${p.optionId ? p.trustLabel : '未记录'}`).join(' → ');
  drawSection('05 · 信任变化（六个阶段）', wrapText(ctx, trustLine, CONTENT_W));

  // 给未来的一封信
  const letterLines = profile.letterSkipped
    ? ['（你选择了跳过这封选填信件）']
    : wrapText(ctx, `“${truncate(profile.letterText, 120)}”`, CONTENT_W).slice(0, 3);
  drawSection('06 · 给未来科研伙伴的一封信', letterLines);

  // 结束语
  drawSection('07 · CELL-01 结束语', wrapText(ctx, profile.closingMessage, CONTENT_W).slice(0, 5));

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
