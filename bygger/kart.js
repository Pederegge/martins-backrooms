// Tegner kartet sett ovenfra.
import { SIZE, STYLES, LAMP_COLOURS, FOG_COLOURS } from '../verden/bane.js';

// Tegningene brukes både på knappene og på kartet. Alle er 24 x 24.
export const ICONS = {
  flytt: 'M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3',
  visk: 'M8 20h12M4.5 15.5l9-9a2 2 0 0 1 2.8 0l3.2 3.2a2 2 0 0 1 0 2.8L12 20H8l-3.5-3.5a.7.7 0 0 1 0-1zM9 11l6 6',
  vegg: 'M3 5h18v14H3zM3 9.7h18M3 14.3h18M9 5v4.7M15 9.7v4.6M9 14.3V19',
  hemmelig: 'M3 5h4M11 5h2M17 5h4v3M21 12v2M21 18v1h-3M14 19h-2M8 19H3v-3M3 12V9M10 10a2 2 0 1 1 2.8 1.8c-.6.3-.8.7-.8 1.4M12 15.6v.1',
  vann: 'M3 8c2-2 4-2 6 0s4 2 6 0 4-2 6 0M3 13c2-2 4-2 6 0s4 2 6 0 4-2 6 0M3 18c2-2 4-2 6 0s4 2 6 0 4-2 6 0',
  start: 'M12 3l7 17-7-4-7 4z',
  lampe: 'M5 9h14v5H5zM12 5V3M12 20v-2M5.5 6L4 4.5M18.5 6L20 4.5M5.5 17L4 18.5M18.5 17l1.5 1.5',
  ild: 'M12 3c1 4 5 6 5 11a5 5 0 0 1-10 0c0-2 1-3.5 2-4.5 0 2 1 3 2 3 1.5-2 .5-6 1-9.5z',
  dypt: 'M3 6c2-2 4-2 6 0s4 2 6 0 4-2 6 0M12 10v10M8 16l4 4 4-4',
  hull: 'M12 5c5 0 9 2 9 5s-4 5-9 5-9-2-9-5 4-5 9-5zM5 13v4M12 15v5M19 13v4',
  skra: 'M5 19V5h14zM19 5L5 19',
  portal: 'M12 3c4 0 6 4 6 9s-2 9-6 9-6-4-6-9 2-9 6-9zM12 8c2 0 3 2 3 4s-1 4-3 4-2-1.5-2-3 1-2 2-2',
  monster: 'M5 21v-9a7 7 0 0 1 14 0v9l-3-2.5-2 2.5-2-2.5-2 2.5-2-2.5zM9.5 11v1M14.5 11v1M10 16h4',
  oyne: 'M3 12c3-5 6-6.5 9-6.5S18 7 21 12c-3 5-6 6.5-9 6.5S6 17 3 12zM12 9a3 3 0 1 1 0 6 3 3 0 0 1 0-6',
  base: 'M12 3l8 4.5v9L12 21l-8-4.5v-9zM12 9v6M9 12h6',
  bit: 'M8 4a4.5 4.5 0 1 1 0 9 4.5 4.5 0 0 1 0-9zM11.5 11.5L20 20M16.5 16.5l2.5-2.5',
  evne: 'M13 3L5 14h6l-1 7 8-11h-6z',
  liv: 'M12 20C5 14.5 3 11.5 3 8.5A4.5 4.5 0 0 1 12 6.5a4.5 4.5 0 0 1 9 2c0 3-2 6-9 11.5z',
  take: 'M7 17a4 4 0 0 1 0-8 5 5 0 0 1 9.6-1A4.5 4.5 0 0 1 17 17zM6 21h9M18 21h1',
  lyd: 'M4 9v6h4l5 4V5L8 9zM16.5 9a4.5 4.5 0 0 1 0 6M19 6.5a8 8 0 0 1 0 11',
  musikk: 'M9 18V5l11-2v13M9 18a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0zM20 16a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z',
};
const shapes = Object.fromEntries(Object.entries(ICONS).map(([k, d]) => [k, new Path2D(d)]));

export class Kart {
  constructor(canvas) {
    this.canvas = canvas;
    this.g = canvas.getContext('2d');
    this.preview = null;
    this.selected = null;
    this.hover = null;
  }

  resize() {
    const { width, height } = this.canvas.getBoundingClientRect();
    const sharp = devicePixelRatio || 1;
    this.canvas.width = width * sharp;
    this.canvas.height = height * sharp;
    this.sharp = sharp;
    this.cell = Math.max(8, Math.floor((Math.min(width, height) - 24) / SIZE));
    this.left = Math.round((width - this.cell * SIZE) / 2);
    this.top = Math.round((height - this.cell * SIZE) / 2);
  }

  // Fra musa til ruter. Svaret kan ha desimaler, så vi vet hvor i ruta den er.
  where(event) {
    const box = this.canvas.getBoundingClientRect();
    return { x: (event.clientX - box.left - this.left) / this.cell, y: (event.clientY - box.top - this.top) / this.cell };
  }

  icon(name, x, y, size, colour, turn = 0) {
    const { g } = this;
    g.save();
    g.translate(x, y);
    g.rotate(turn);
    g.scale(size / 24, size / 24);
    g.translate(-12, -12);
    g.lineCap = g.lineJoin = 'round';
    g.strokeStyle = '#1b190f';
    g.lineWidth = 5.5;
    g.stroke(shapes[name]);
    g.strokeStyle = colour;
    g.lineWidth = 2.4;
    g.stroke(shapes[name]);
    g.restore();
  }

  draw(bane) {
    const { g, cell } = this;
    g.setTransform(this.sharp, 0, 0, this.sharp, 0, 0);
    g.clearRect(0, 0, this.canvas.width, this.canvas.height);
    g.translate(this.left, this.top);
    const all = cell * SIZE;
    g.fillStyle = '#211f14';
    g.fillRect(0, 0, all, all);

    for (let y = 0; y < SIZE; y++) {
      for (let x = 0; x < SIZE; x++) {
        const style = bane.floorAt(x, y);
        if (!style) continue;
        const paint = (colour) => {
          g.fillStyle = colour;
          g.beginPath();
          this.square(g, x, y, bane.cornerAt(x, y));
          g.fill();
        };
        paint(STYLES[style].colour);
        paint('rgba(20, 16, 4, .5)');
        if (bane.waterAt(x, y)) paint(bane.waterAt(x, y) === 2 ? 'rgba(16, 58, 120, .9)' : 'rgba(45, 130, 170, .75)');
        if (bane.holeAt(x, y)) paint('#000');
      }
    }

    // Lyset, bare inne i rommene.
    g.save();
    g.beginPath();
    bane.floor.forEach((f, i) => { if (f) this.square(g, i % SIZE, Math.floor(i / SIZE), bane.corner[i]); });
    g.clip();
    g.globalCompositeOperation = 'lighter';
    const strength = 0.75 - 0.4 * bane.settings.darkness;
    for (const t of bane.things) {
      const css = t.type === 'ild' ? '#ff7a1e' : t.type === 'portal' || (t.type === 'lampe' && t.mode !== 'odelagt') ? LAMP_COLOURS[t.colour].css : null;
      if (!css) continue;
      const [x, y, r] = [(t.x + 0.5) * cell, (t.y + 0.5) * cell, cell * (t.type === 'ild' ? 2.6 : 3.2)];
      const glow = g.createRadialGradient(x, y, 0, x, y, r);
      glow.addColorStop(0, css);
      glow.addColorStop(1, 'transparent');
      g.globalAlpha = strength * (t.mode === 'flimrer' ? 0.6 : 1);
      g.fillStyle = glow;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    g.restore();

    g.strokeStyle = 'rgba(255, 246, 200, .075)';
    g.lineWidth = 1;
    g.beginPath();
    for (let i = 0; i <= SIZE; i++) {
      g.moveTo(i * cell + 0.5, 0);
      g.lineTo(i * cell + 0.5, all);
      g.moveTo(0, i * cell + 0.5);
      g.lineTo(all, i * cell + 0.5);
    }
    g.stroke();

    for (let y = 0; y <= SIZE; y++) {
      for (let x = 0; x <= SIZE; x++) {
        // Bak en skråvegg er det ingenting å tegne.
        if (bane.openAt(x, y, 'west') || bane.openAt(x - 1, y, 'east')) this.wall(bane.edge(true, x, y), x, y, x, y + 1);
        if (bane.openAt(x, y, 'north') || bane.openAt(x, y - 1, 'south')) this.wall(bane.edge(false, x, y), x, y, x + 1, y);
        const corner = bane.cornerAt(x, y);
        if (corner) this.wall(3, x, y + (corner % 2), x + 1, y + 1 - (corner % 2));
      }
    }
    for (const t of bane.things) this.thing(bane, t);
    if (this.selected) {
      g.strokeStyle = '#fff';
      g.lineWidth = 2;
      g.beginPath();
      g.roundRect(this.selected.x * cell - 1, this.selected.y * cell - 1, cell + 2, cell + 2, 5);
      g.stroke();
    }
    this.drawPreview();
  }

  // En hel rute, eller en trekant hvis hjørnet er skåret bort.
  square(g, x, y, corner) {
    const points = [[0, 0], [1, 0], [1, 1], [0, 1]].filter((_, i) => i !== corner - 1);
    points.forEach(([a, b], i) => g[i ? 'lineTo' : 'moveTo']((x + a) * this.cell, (y + b) * this.cell));
    g.closePath();
  }

  wall(type, x1, y1, x2, y2) {
    if (!type) return;
    const { g, cell } = this;
    g.lineCap = 'round';
    g.setLineDash(type === 2 ? [cell * 0.16, cell * 0.24] : []);
    g.strokeStyle = type === 2 ? '#ff9bd2' : '#fff6d2';
    g.lineWidth = type === 3 ? 2.5 : Math.max(3, cell * 0.17);
    g.beginPath();
    g.moveTo(x1 * cell, y1 * cell);
    g.lineTo(x2 * cell, y2 * cell);
    g.stroke();
    g.setLineDash([]);
  }

  thing(bane, t) {
    const { g, cell } = this;
    const faded = !bane.floorAt(t.x, t.y);
    g.globalAlpha = faded ? 0.3 : 1;
    const x = (t.x + 0.5) * cell;
    const y = (t.y + 0.5) * cell;
    const colour = {
      start: '#8dff9d', ild: '#ffa24a', lyd: '#ffffff', musikk: '#ffd9f4', monster: '#ff5544', oyne: '#ffc04a', base: '#5dff9a', bit: '#5dff9a', evne: '#6cc4ff', liv: '#ff5566', portal: LAMP_COLOURS[t.colour]?.css,
      lampe: t.type === 'lampe' ? (t.mode === 'odelagt' ? '#8a8672' : LAMP_COLOURS[t.colour].css) : '',
      take: FOG_COLOURS[bane.settings.fogColour].css,
    }[t.type];
    this.icon(t.type, x, y, cell * 0.86, colour, t.type === 'start' ? t.turn * (Math.PI / 2) : 0);
    if (t.mode === 'flimrer') {
      g.fillStyle = '#1b190f';
      g.beginPath();
      g.arc(x + cell * 0.34, y - cell * 0.32, cell * 0.2, 0, 7);
      g.fill();
      g.strokeStyle = colour;
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo(x + cell * 0.38, y - cell * 0.46);
      g.lineTo(x + cell * 0.28, y - cell * 0.3);
      g.lineTo(x + cell * 0.4, y - cell * 0.32);
      g.lineTo(x + cell * 0.31, y - cell * 0.17);
      g.stroke();
    }
    g.globalAlpha = 1;
  }

  // Viser hva som kommer til å skje, før museknappen slippes.
  drawPreview() {
    const { g, cell, preview: p } = this;
    if (!p) return;
    if (p.kind === 'area') {
      g.fillStyle = p.colour;
      g.globalAlpha = 0.55;
      g.fillRect(p.x * cell, p.y * cell, p.w * cell, p.h * cell);
      g.globalAlpha = 1;
      g.strokeStyle = '#fff';
      g.lineWidth = 2;
      g.strokeRect(p.x * cell, p.y * cell, p.w * cell, p.h * cell);
      if (p.w > 1 || p.h > 1) {
        const text = `${p.w * 2} × ${p.h * 2} meter`;
        g.font = '600 15px ui-rounded, system-ui, sans-serif';
        const width = g.measureText(text).width + 16;
        const x = Math.min(p.x * cell, SIZE * cell - width);
        const y = p.y * cell > 32 ? p.y * cell - 30 : (p.y + p.h) * cell + 6;
        g.fillStyle = '#1b190f';
        g.beginPath();
        g.roundRect(x, y, width, 24, 7);
        g.fill();
        g.fillStyle = '#fff';
        g.fillText(text, x + 8, y + 17);
      }
    }
    if (p.kind === 'line') for (const e of p.edges) this.wall(p.type, e.x, e.y, e.x + (e.vertical ? 0 : 1), e.y + (e.vertical ? 1 : 0));
    if (p.kind === 'corner') {
      g.fillStyle = '#fff';
      g.globalAlpha = 0.6;
      const [a, b] = [[0, 0], [1, 0], [1, 1], [0, 1]][p.corner - 1];
      g.beginPath();
      g.moveTo((p.x + a) * cell, (p.y + b) * cell);
      g.lineTo((p.x + 1 - a) * cell, (p.y + b) * cell);
      g.lineTo((p.x + a) * cell, (p.y + 1 - b) * cell);
      g.fill();
      g.globalAlpha = 1;
    }
    if (p.kind === 'dot') {
      g.fillStyle = '#fff';
      g.beginPath();
      g.arc(p.x * cell, p.y * cell, 5, 0, 7);
      g.fill();
    }
    if (p.kind === 'icon') {
      g.globalAlpha = 0.6;
      this.icon(p.name, (p.x + 0.5) * cell, (p.y + 0.5) * cell, cell * 0.86, '#fff');
      g.globalAlpha = 1;
    }
  }
}

