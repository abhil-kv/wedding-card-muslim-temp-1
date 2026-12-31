/* The card face: paper is painted once, then each line is drawn with its own reveal. */
import info from '../config.js';
import { canvas, speckle, reseed } from './textures.js';
import { formatDate } from '../format.js';

export const TEXT_END = 13.5;
const clamp = (v) => Math.max(0, Math.min(1, v));
const ease = (v) => 1 - (1 - v) ** 3;
const back = (v) => 1 + 2.4 * (v - 1) ** 3 + 1.4 * (v - 1) ** 2;

export const fontsReady = () => Promise.all([
  document.fonts.load('40px Amiri', 'بسم'), document.fonts.load('40px "Great Vibes"'),
  document.fonts.load('16px Cinzel'), document.fonts.load('700 16px Cinzel'),
]);

export function makeCardFace(w, h, res) {
  const c = canvas(Math.round(w * res), Math.round(h * res)), g = c.getContext('2d');
  const paper = canvas(c.width, c.height), p = paper.getContext('2d');
  p.scale(res, res);
  const bg = p.createRadialGradient(w / 2, h * 0.3, 20, w / 2, h * 0.45, h * 0.75);
  bg.addColorStop(0, '#fdf5e4'); bg.addColorStop(1, '#efdfc0');
  p.fillStyle = bg; p.fillRect(0, 0, w, h);
  reseed(5);
  speckle(p, w, h, (w * h) / 22, ['rgba(150,115,70,.13)', 'rgba(255,255,255,.3)']);
  p.strokeStyle = '#b08d45'; p.lineWidth = 1.2; p.strokeRect(9, 9, w - 18, h - 18);
  p.strokeStyle = 'rgba(111,133,101,.55)'; p.strokeRect(13, 13, w - 26, h - 26);

  const fs = Math.max(11, Math.min(17, w * 0.032)), maxW = w * 0.84;
  const sage = '#38422e', rose = '#6e2529', gold = '#654806';
  const items = [
    { k: 'wipe', at: 0.2, t: 'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ', size: fs * 2, fam: 'Amiri', col: '#2f4526', gap: 0.1 },
    { k: 'up', at: 1.8, t: '“And We created you in pairs”', size: fs * 0.95, b: 1, col: rose },
    { k: 'up', at: 1.9, t: 'Surah An-Naba 78:8', size: fs * 0.75, col: rose, gap: 0.45 },
    { k: 'type', at: 2.4, t: 'With immense joy and gratitude,', size: fs, col: sage, gap: 0.3 },
    { k: 'up', at: 3.6, t: info.brideParents, size: fs * 1.08, b: 1, col: sage, gap: 0.3 },
    { k: 'type', at: 4.2, t: 'request the honour of your presence at the wedding ceremony of their beloved daughter', size: fs, col: rose, step: 0.022 },
    { k: 'zoom', at: 6.3, t: info.bride, size: fs * 2.7, fam: '"Great Vibes"', col: gold },
    { k: 'up', at: 7, t: 'with', size: fs, col: sage },
    { k: 'zoom', at: 7.4, t: info.groom, size: fs * 2.7, fam: '"Great Vibes"', col: gold },
    { k: 'type', at: 8.3, t: `Son of ${info.groomParents}`, size: fs * 1.05, b: 1, col: sage, gap: 0.7 },
    { k: 'up', at: 9.8, t: 'In sha Allah', size: fs, col: sage, gap: 0.3 },
    { k: 'up', at: 10.3, t: formatDate(info.date), size: fs * 1.08, b: 1, col: rose, gap: 0.3 },
    { k: 'up', at: 10.8, t: `Ceremony: ${info.ceremony}`, size: fs, col: sage },
    { k: 'up', at: 11.2, t: `Barat arrival: ${info.barat}`, size: fs, col: sage },
    { k: 'up', at: 11.6, t: `Dinner: ${info.dinner}`, size: fs, col: sage, gap: 0.6 },
    { k: 'pin', at: 12.1, t: '', size: fs * 1.8, col: rose },
    { k: 'up', at: 12.2, t: info.venue, size: fs, b: 1, col: rose, venue: 1 },
    { k: 'up', at: 12.3, t: info.city, size: fs, b: 1, col: rose, venue: 1 },
  ];

  const font = (i) => `${i.b ? 700 : 400} ${i.size}px ${i.fam || 'Cinzel'}, serif`;
  const rows = [];
  let y = 0;
  for (const it of items) {
    g.font = font(it);
    const lines = [''];
    for (const word of it.t.split(' ')) {
      const next = lines.at(-1) ? `${lines.at(-1)} ${word}` : word;
      if (g.measureText(next).width > maxW && lines.at(-1)) lines.push(word); else lines[lines.length - 1] = next;
    }
    let chars = 0;
    for (const text of lines) {
      const lh = it.size * (it.fam === '"Great Vibes"' ? 1.3 : it.fam === 'Amiri' ? 1.7 : 1.45);
      rows.push({ ...it, text, y: y + lh / 2, lh, first: chars });
      chars += text.replace(/ /g, '').length;
      y += lh;
    }
    y += (it.gap || 0.1) * fs;
  }
  /* fit between the top drape and the flower garden */
  const top = w * 0.12, room = h - top - w * 0.72, squeeze = Math.min(1, room / y);
  const offset = top + Math.max(0, (room - y * squeeze) / 2);
  rows.forEach((r) => { r.y = offset + r.y * squeeze; r.size *= Math.max(squeeze, 0.86); });

  const venueRows = rows.filter((r) => r.venue);
  const venueBox = { y: venueRows[0].y - venueRows[0].lh * 2, h: venueRows.at(-1).y - venueRows[0].y + venueRows[0].lh * 3 };

  function draw(t) {
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.drawImage(paper, 0, 0);
    g.setTransform(res, 0, 0, res, 0, 0);
    g.textBaseline = 'middle'; g.textAlign = 'center';
    for (const r of rows) {
      const age = t - r.at;
      if (age <= 0) continue;
      g.save();
      g.font = font(r); g.fillStyle = r.col;
      g.strokeStyle = r.col; g.lineWidth = r.b || r.fam ? 0 : 0.35;
      const write = (text, x, y) => { g.fillText(text, x, y); if (!r.b && !r.fam) g.strokeText(text, x, y); };
      if (r.k === 'wipe') {
        const q = clamp(age / 1.6);
        g.beginPath(); g.rect(w * (1 - q), r.y - r.lh, w * q, r.lh * 2); g.clip();
        g.direction = 'rtl'; g.fillText(r.text, w / 2, r.y);
      } else if (r.k === 'up') {
        const q = ease(clamp(age / 0.8));
        g.globalAlpha = q; write(r.text, w / 2, r.y + (1 - q) * r.size * 1.6);
      } else if (r.k === 'zoom') {
        const q = clamp(age / 1.1), s = 0.25 + 0.75 * back(q);
        g.globalAlpha = clamp(q * 2); g.translate(w / 2, r.y); g.scale(s, s);
        g.shadowColor = 'rgba(255,245,200,.9)'; g.shadowBlur = 10 * res * (1 - q) + 1;
        g.fillText(r.text, 0, 0);
      } else if (r.k === 'pin') {
        const s = r.size / 24;
        g.globalAlpha = clamp(age / 0.5); g.translate(w / 2 - 12 * s, r.y - 12 * s); g.scale(s, s);
        g.fill(new Path2D('M12 2a7 7 0 0 0-7 7c0 5 7 13 7 13s7-8 7-13a7 7 0 0 0-7-7Zm0 9.500a2.500 2.500 0 1 1 0-5 2.500 2.500 0 0 1 0 5Z'), 'evenodd');
      } else {
        g.textAlign = 'left';
        let x = w / 2 - g.measureText(r.text).width / 2, n = r.first;
        for (let i = 0; i < r.text.length; i++) {
          if (r.text[i] === ' ') continue;
          const q = clamp((t - r.at - n++ * (r.step || 0.035)) / 0.3);
          g.globalAlpha = q; write(r.text[i], x + g.measureText(r.text.slice(0, i)).width - (1 - q) * r.size * 0.5, r.y);
        }
      }
      g.restore();
    }
  }
  draw(0);
  return { canvas: c, draw, venueBox };
}
