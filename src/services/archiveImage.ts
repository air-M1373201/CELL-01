import { SCIENTIST_DIMENSIONS, getScientist } from '../data/scientists';
import type { ArchiveProfile } from '../game/types';
import { downloadBlob } from './exportCsv';

const CARD_WIDTH = 1080;
const CARD_HEIGHT = 1680;
const PAD_X = 80;
const CONTENT_W = CARD_WIDTH - PAD_X * 2;

const SANS = '"Noto Sans SC", "PingFang SC", "Microsoft YaHei", "Hiragino Sans GB", sans-serif';
const DISPLAY = 'Orbitron, "Noto Sans SC", "Microsoft YaHei", sans-serif';
const CYAN = '#00D9FF';
const AMBER = '#FFB454';
const FROST = '#E6F1FF';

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

function drawCover(ctx: CanvasRenderingContext2D, image: HTMLImageElement, x: number, y: number, w: number, h: number, focus: string): void {
  const iw = image.naturalWidth || image.width;
  const ih = image.naturalHeight || image.height;
  if (!iw || !ih) return;
  const [fxRaw, fyRaw] = focus.split(' ').map((part) => parseFloat(part) / 100);
  const fx = Number.isFinite(fxRaw) ? fxRaw : 0.5;
  const fy = Number.isFinite(fyRaw) ? fyRaw : 0.2;
  const scale = Math.max(w / iw, h / ih);
  const sw = Math.min(iw, w / scale);
  const sh = Math.min(ih, h / scale);
  const sx = Math.max(0, Math.min(iw - sw, iw * fx - sw / 2));
  const sy = Math.max(0, Math.min(ih - sh, ih * fy - sh / 2));
  ctx.drawImage(image, sx, sy, sw, sh, x, y, w, h);
}

function formatCompletedAt(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '未记录';
  return date.toLocaleString('zh-CN', {
    year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
  });
}

export function drawArchiveCard(profile: ArchiveProfile, portrait: HTMLImageElement | null = null): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = CARD_WIDTH;
  canvas.height = CARD_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('此浏览器暂不支持生成结果图片。');

  const match = profile.scientistMatch;
  const scientist = getScientist(match.scientistId);

  // Background
  const bg = ctx.createLinearGradient(0, 0, CARD_WIDTH, CARD_HEIGHT);
  bg.addColorStop(0, '#061120');
  bg.addColorStop(0.5, '#0A1A30');
  bg.addColorStop(1, '#050B16');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);

  const glow = ctx.createRadialGradient(CARD_WIDTH * 0.34, 360, 30, CARD_WIDTH * 0.34, 360, 620);
  glow.addColorStop(0, 'rgba(0, 217, 255, 0.20)');
  glow.addColorStop(1, 'rgba(0, 217, 255, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, CARD_WIDTH, 900);

  ctx.strokeStyle = 'rgba(0, 217, 255, 0.055)';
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
  ctx.textAlign = 'left';

  // Header
  ctx.fillStyle = 'rgba(0, 217, 255, 0.82)';
  ctx.font = `600 19px ${DISPLAY}`;
  ctx.fillText('RESEARCH STYLE // CELL-01 · 科研风格结果', PAD_X, 112);
  ctx.strokeStyle = 'rgba(0, 217, 255, 0.4)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(PAD_X, 140);
  ctx.lineTo(CARD_WIDTH - PAD_X, 140);
  ctx.stroke();

  // Portrait (4:5 frame)
  const px = PAD_X;
  const py = 184;
  const pw = 350;
  const ph = 438;
  ctx.fillStyle = '#071226';
  ctx.fillRect(px, py, pw, ph);
  if (portrait) drawCover(ctx, portrait, px, py, pw, ph, scientist.portrait.position);
  else {
    ctx.fillStyle = 'rgba(0, 217, 255, 0.12)';
    ctx.fillRect(px, py, pw, ph);
    ctx.fillStyle = FROST;
    ctx.font = `700 120px ${SANS}`;
    ctx.textAlign = 'center';
    ctx.fillText(Array.from(scientist.name)[0], px + pw / 2, py + ph / 2 + 30);
    ctx.textAlign = 'left';
  }
  const shade = ctx.createLinearGradient(0, py + ph * 0.55, 0, py + ph);
  shade.addColorStop(0, 'rgba(5, 11, 22, 0)');
  shade.addColorStop(1, 'rgba(5, 11, 22, 0.72)');
  ctx.fillStyle = shade;
  ctx.fillRect(px, py, pw, ph);
  ctx.strokeStyle = 'rgba(0, 217, 255, 0.55)';
  ctx.lineWidth = 2;
  ctx.strokeRect(px + 0.5, py + 0.5, pw - 1, ph - 1);
  ctx.strokeStyle = 'rgba(0, 217, 255, 0.95)';
  ctx.lineWidth = 3;
  drawCorner(ctx, px, py, 1, 1);
  drawCorner(ctx, px + pw, py + ph, -1, -1);

  // Portrait credit
  ctx.fillStyle = 'rgba(230, 241, 255, 0.48)';
  ctx.font = `400 15px ${SANS}`;
  const creditLines = [
    ...wrapText(ctx, `肖像：${scientist.portrait.author} · ${scientist.portrait.license}`, pw),
    ...wrapText(ctx, `${scientist.portrait.sourceLabel}（${scientist.portrait.note}）`, pw),
  ].slice(0, 4);
  creditLines.forEach((line, i) => ctx.fillText(line, px, py + ph + 30 + i * 23));

  // Identity
  const ix = 476;
  const iw = CARD_WIDTH - PAD_X - ix;
  ctx.fillStyle = 'rgba(0, 217, 255, 0.72)';
  ctx.font = `600 16px ${DISPLAY}`;
  ctx.fillText('MATCHED SCIENTIST // 你的科研风格', ix, 218);

  ctx.shadowColor = 'rgba(0, 217, 255, 0.55)';
  ctx.shadowBlur = 22;
  ctx.fillStyle = FROST;
  ctx.font = `700 72px ${SANS}`;
  ctx.fillText(match.name, ix, 302);
  ctx.shadowBlur = 0;
  ctx.shadowColor = 'transparent';
  const nameWidth = ctx.measureText(match.name).width;
  ctx.fillStyle = 'rgba(230, 241, 255, 0.62)';
  ctx.font = `500 23px ${SANS}`;
  ctx.fillText(match.title, ix + nameWidth + 16, 298);

  ctx.fillStyle = 'rgba(230, 241, 255, 0.45)';
  ctx.font = `500 19px ${SANS}`;
  ctx.fillText('科研风格', ix, 372);
  const labelWidth = ctx.measureText('科研风格').width;
  ctx.fillStyle = CYAN;
  ctx.font = `700 31px ${SANS}`;
  ctx.fillText(match.styleTag, ix + labelWidth + 18, 372);

  ctx.strokeStyle = 'rgba(0, 217, 255, 0.24)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(ix, 404);
  ctx.lineTo(ix + iw, 404);
  ctx.stroke();

  ctx.fillStyle = 'rgba(230, 241, 255, 0.86)';
  ctx.font = `500 20px ${SANS}`;
  const descLines = wrapText(ctx, match.description, iw);
  let descY = 446;
  for (const line of descLines) {
    ctx.fillText(line, ix, descY);
    descY += 35;
  }
  ctx.fillStyle = 'rgba(230, 241, 255, 0.48)';
  ctx.font = `400 15px ${SANS}`;
  ctx.fillText('匹配结果仅为趣味性反馈，不属于科学人格测评。', ix, descY + 8);

  // Divider between identity and charts
  const dividerY = 742;
  ctx.strokeStyle = 'rgba(0, 217, 255, 0.18)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(PAD_X, dividerY);
  ctx.lineTo(CARD_WIDTH - PAD_X, dividerY);
  ctx.stroke();

  // 01 Radar: user's own normalized scores, labels only
  ctx.fillStyle = 'rgba(0, 217, 255, 0.82)';
  ctx.font = `600 18px ${SANS}`;
  ctx.fillText('01 // 六维作答蛛网图', PAD_X, 792);

  const cx = 280;
  const cy = 1000;
  const radius = 132;
  const radarPoints = SCIENTIST_DIMENSIONS.map((dim, i) => {
    const angle = -Math.PI / 2 + (Math.PI * 2 * i) / 6;
    const value = match.dimensions.find((item) => item.id === dim.id)?.score ?? 0;
    const r = Math.max(0, Math.min(1, value)) * radius;
    return {
      dim, angle,
      x: cx + Math.cos(angle) * r,
      y: cy + Math.sin(angle) * r,
      ax: cx + Math.cos(angle) * radius,
      ay: cy + Math.sin(angle) * radius,
    };
  });
  for (let ring = 1; ring <= 4; ring += 1) {
    ctx.beginPath();
    for (let i = 0; i < 6; i += 1) {
      const angle = -Math.PI / 2 + (Math.PI * 2 * i) / 6;
      const x = cx + Math.cos(angle) * radius * (ring / 4);
      const y = cy + Math.sin(angle) * radius * (ring / 4);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.strokeStyle = `rgba(0, 217, 255, ${ring === 4 ? 0.28 : 0.14})`;
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  for (const point of radarPoints) {
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(point.ax, point.ay);
    ctx.strokeStyle = 'rgba(0, 217, 255, 0.16)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  ctx.beginPath();
  radarPoints.forEach((point, i) => {
    if (i === 0) ctx.moveTo(point.x, point.y);
    else ctx.lineTo(point.x, point.y);
  });
  ctx.closePath();
  ctx.fillStyle = 'rgba(0, 217, 255, 0.22)';
  ctx.fill();
  ctx.strokeStyle = CYAN;
  ctx.lineWidth = 3;
  ctx.stroke();
  for (const point of radarPoints) {
    ctx.beginPath();
    ctx.arc(point.x, point.y, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = CYAN;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(point.x, point.y, 4.5, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(5, 11, 22, 0.85)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  ctx.font = `500 17px ${SANS}`;
  ctx.fillStyle = 'rgba(230, 241, 255, 0.84)';
  radarPoints.forEach((point, i) => {
    const labelRadius = radius + 34;
    const lx = cx + Math.cos(point.angle) * labelRadius;
    const ly = cy + Math.sin(point.angle) * labelRadius;
    ctx.textAlign = i === 0 || i === 3 ? 'center' : i < 3 ? 'left' : 'right';
    const dy = i === 0 ? -4 : i === 3 ? 12 : 5;
    ctx.fillText(point.dim.label, lx, ly + dy);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(230, 241, 255, 0.42)';
  ctx.font = `400 14px ${SANS}`;
  ctx.fillText('按本次作答归一化绘制，不显示具体分数', cx, 1212);
  ctx.textAlign = 'left';

  // 02 Trust trajectory: three confidence points + a separate authorization node
  const tx = 520;
  ctx.fillStyle = 'rgba(0, 217, 255, 0.82)';
  ctx.font = `600 18px ${SANS}`;
  ctx.fillText('02 // 信任变化轨迹', tx, 792);
  ctx.fillStyle = 'rgba(230, 241, 255, 0.42)';
  ctx.font = `400 13.5px ${SANS}`;
  ctx.textAlign = 'right';
  ctx.fillText('前三点：信心 1–5 · 右侧：再次授权', CARD_WIDTH - PAD_X, 792);
  ctx.textAlign = 'left';

  const plotTop = 858;
  const plotBottom = 1048;
  const plotLeft = 552;
  const plotRight = 824;
  const authBoxX = 892;
  const authBoxW = CARD_WIDTH - PAD_X - authBoxX;
  const authX = authBoxX + authBoxW / 2;
  const rowY = (score: number) => plotTop + ((5 - score) * (plotBottom - plotTop)) / 4;
  ctx.font = `500 15px ${SANS}`;
  for (let score = 5; score >= 1; score -= 1) {
    const lineY = rowY(score);
    ctx.fillStyle = 'rgba(230, 241, 255, 0.16)';
    ctx.fillRect(plotLeft, lineY, plotRight - plotLeft, 1);
    ctx.fillStyle = 'rgba(230, 241, 255, 0.55)';
    ctx.textAlign = 'right';
    ctx.fillText(String(score), plotLeft - 14, lineY + 5);
    ctx.textAlign = 'left';
  }
  // Separate amber track for the fourth node so it never reads as a confidence score.
  ctx.fillStyle = 'rgba(255, 180, 84, 0.035)';
  ctx.fillRect(authBoxX, plotTop - 14, authBoxW, plotBottom - plotTop + 28);
  ctx.strokeStyle = 'rgba(255, 180, 84, 0.24)';
  ctx.lineWidth = 1;
  ctx.strokeRect(authBoxX + 0.5, plotTop - 13.5, authBoxW - 1, plotBottom - plotTop + 27);
  for (let ly = plotTop; ly <= plotBottom + 2; ly += 9) {
    ctx.beginPath();
    ctx.moveTo(authX, ly);
    ctx.lineTo(authX, ly + 4);
    ctx.strokeStyle = 'rgba(255, 180, 84, 0.16)';
    ctx.stroke();
  }

  const nodes = profile.trustPoints.map((point, i) => ({
    ...point,
    x: plotLeft + ((plotRight - plotLeft) * i) / 2,
    y: point.score === null ? plotBottom + 18 : rowY(point.score),
  }));
  ctx.textAlign = 'center';
  nodes.forEach((point, i) => {
    const previous = nodes[i - 1];
    if (previous && previous.score !== null && point.score !== null) {
      ctx.beginPath();
      ctx.moveTo(previous.x, previous.y);
      ctx.lineTo(point.x, point.y);
      ctx.strokeStyle = CYAN;
      ctx.lineWidth = 3;
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(point.x, point.y, 7, 0, Math.PI * 2);
    ctx.strokeStyle = CYAN;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    if (point.score !== null) {
      ctx.beginPath();
      ctx.arc(point.x, point.y, 7, 0, Math.PI * 2);
      ctx.fillStyle = CYAN;
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(230, 241, 255, 0.5)';
    ctx.font = `400 14px ${SANS}`;
    ctx.fillText(point.label, point.x, 1084);
    ctx.fillStyle = FROST;
    ctx.font = `500 14px ${SANS}`;
    ctx.fillText(point.trustLabel, point.x, 1112);
  });

  const authY = (plotTop + plotBottom) / 2;
  ctx.beginPath();
  ctx.moveTo(authX, authY - 10);
  ctx.lineTo(authX + 10, authY);
  ctx.lineTo(authX, authY + 10);
  ctx.lineTo(authX - 10, authY);
  ctx.closePath();
  ctx.fillStyle = 'rgba(255, 180, 84, 0.18)';
  ctx.fill();
  ctx.strokeStyle = AMBER;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(authX, authY, 2.6, 0, Math.PI * 2);
  ctx.fillStyle = AMBER;
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 180, 84, 0.85)';
  ctx.font = `400 14px ${SANS}`;
  ctx.fillText('再次授权', authX, 1084);
  ctx.fillStyle = FROST;
  ctx.font = `500 14px ${SANS}`;
  ctx.fillText(profile.finalProtocolLabel, authX, 1112);
  ctx.textAlign = 'left';

  // Summary lines
  ctx.fillStyle = FROST;
  ctx.font = `600 22px ${SANS}`;
  ctx.fillText(profile.trustTrend, PAD_X, 1250);
  ctx.fillStyle = 'rgba(230, 241, 255, 0.55)';
  ctx.font = `400 17px ${SANS}`;
  const authNote = `再次授权：${profile.initialProtocolLabel} → ${profile.finalProtocolLabel}（${profile.permissionChange}）。前三个节点是三次信心判断；最右侧节点是随后重新签署的授权范围，单独标记，不按信心刻度绘制。`;
  wrapText(ctx, authNote, CONTENT_W).slice(0, 2).forEach((line, i) => ctx.fillText(line, PAD_X, 1292 + i * 27));

  // Meta
  ctx.strokeStyle = 'rgba(0, 217, 255, 0.18)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(PAD_X, 1372);
  ctx.lineTo(CARD_WIDTH - PAD_X, 1372);
  ctx.stroke();
  ctx.fillStyle = 'rgba(230, 241, 255, 0.55)';
  ctx.font = `500 16px ${SANS}`;
  ctx.fillText(`研究方向　${profile.direction?.title ?? '未记录'}`, PAD_X, 1408);
  ctx.textAlign = 'right';
  ctx.fillText(`任务编号　${profile.participantId}`, CARD_WIDTH - PAD_X, 1408);
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(230, 241, 255, 0.45)';
  ctx.font = `400 15px ${SANS}`;
  ctx.fillText(`共同课题　${profile.researchTopic}　·　完成于 ${formatCompletedAt(profile.completedAt)}`, PAD_X, 1438);

  // Closing signature
  ctx.fillStyle = 'rgba(230, 241, 255, 0.78)';
  ctx.font = `500 20px ${SANS}`;
  ctx.fillText('这次研究到这里。下次，我们带着新的问题再见。 —— CELL-01', PAD_X, 1494);

  // Footer
  const footerY = CARD_HEIGHT - 92;
  ctx.strokeStyle = 'rgba(0, 217, 255, 0.3)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(PAD_X, footerY - 34);
  ctx.lineTo(CARD_WIDTH - PAD_X, footerY - 34);
  ctx.stroke();
  ctx.fillStyle = 'rgba(230, 241, 255, 0.5)';
  ctx.font = `400 16px ${SANS}`;
  ctx.fillText('匹配结果仅为趣味性反馈，不属于科学人格测评。本次体验中的实验、预测与事件均为虚构科研模拟。', PAD_X, footerY);
  ctx.fillStyle = 'rgba(0, 217, 255, 0.65)';
  ctx.font = `600 16px ${DISPLAY}`;
  ctx.fillText('CELL-01 · iGEM', PAD_X, footerY + 30);
  ctx.textAlign = 'right';
  ctx.fillText('SIMULATED · NOT A REAL EXPERIMENT', CARD_WIDTH - PAD_X, footerY + 30);
  ctx.textAlign = 'left';

  return canvas;
}

function loadPortraitImage(file: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (typeof Image === 'undefined') {
      resolve(null);
      return;
    }
    const image = new Image();
    let settled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const finish = (value: HTMLImageElement | null) => {
      if (settled) return;
      settled = true;
      if (timer !== undefined) clearTimeout(timer);
      resolve(value);
    };
    image.onload = () => finish(image);
    image.onerror = () => finish(null);
    image.src = `${import.meta.env.BASE_URL}assets/scientists/${file}`;
    timer = setTimeout(() => finish(null), 2500);
  });
}

export async function downloadArchiveImage(profile: ArchiveProfile, stamp: string): Promise<boolean> {
  const scientist = getScientist(profile.scientistMatch.scientistId);
  const portrait = await loadPortraitImage(scientist.portrait.file);
  const canvas = drawArchiveCard(profile, portrait);
  const blob = await new Promise<Blob | null>((resolve) => {
    try {
      canvas.toBlob((b) => resolve(b), 'image/png');
    } catch {
      resolve(null);
    }
  });
  if (!blob) return false;
  downloadBlob(`CELL-01-research-style-${stamp}.png`, blob);
  return true;
}

export { CARD_WIDTH as ARCHIVE_CARD_WIDTH, CARD_HEIGHT as ARCHIVE_CARD_HEIGHT };
