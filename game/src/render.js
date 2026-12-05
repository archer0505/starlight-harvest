// Everything the player sees: the star map, the sun and its flare, the station and
// the six planets, the asteroid fields, the survey ship, the course line, the scan
// pulse, the HUD (fuel, hull, cargo, relics, score, time), the discovery log and
// the title, pause and end screens. All art is drawn with canvas shapes — no images.
import { FIELD, FONT, FONT_MONO, LAND, PALETTE, PLANETS, SHIP, STATION, SUN } from './config.js';
import { createRandom } from './random.js';
import { RESOURCE_LABEL } from './world.js';

export const SCREEN_TITLE = 0;
export const SCREEN_PLAY = 1;
export const SCREEN_PAUSED = 2;
export const SCREEN_OVER = 3;

export const TITLE_BUTTON = { x: 490, y: 468, w: 300, h: 56 };
export const OVER_BUTTON = { x: 490, y: 512, w: 300, h: 56 };

/** The route-choice card and its two option boxes (logical coordinates). */
export const ROUTE_CARD = { x: 330, y: 210, w: 620, h: 250 };
export const ROUTE_DIRECT_BOX = { x: 360, y: 306, w: 260, h: 120 };
export const ROUTE_SLINGSHOT_BOX = { x: 660, y: 306, w: 260, h: 120 };

export function routeOptionAt(x, y) {
  if (pointInRect(x, y, ROUTE_DIRECT_BOX)) return 'direct';
  if (pointInRect(x, y, ROUTE_SLINGSHOT_BOX)) return 'slingshot';
  return null;
}

/** The sector minimap panel, bottom left. */
export const MINIMAP = { x: 10, y: 536, w: 200, h: 124 };

/** The discovery log panel, right side. */
export const LOG_PANEL = { x: 1004, y: 108, w: 266 };

function pointInRect(x, y, rect) {
  return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
}

function wrapText(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (line !== '' && ctx.measureText(test).width > maxWidth) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line !== '') lines.push(line);
  return lines;
}

export function createRenderer(canvas, seed) {
  const ctx = canvas.getContext('2d');
  canvas.width = FIELD.width;
  canvas.height = FIELD.height;

  // The starfield and nebulae never move, so they are painted once to an offscreen
  // canvas and blitted each frame.
  const backdrop = document.createElement('canvas');
  backdrop.width = FIELD.width;
  backdrop.height = FIELD.height;
  const bctx = backdrop.getContext('2d');
  const random = createRandom(seed + 999);
  bctx.fillStyle = PALETTE.backdrop;
  bctx.fillRect(0, 0, FIELD.width, FIELD.height);
  const nebulae = [
    { x: 220, y: 120, r: 260, colour: 'rgba(64, 84, 160, 0.20)' },
    { x: 1050, y: 620, r: 300, colour: 'rgba(120, 60, 140, 0.16)' },
    { x: 620, y: 330, r: 200, colour: 'rgba(40, 110, 130, 0.14)' },
  ];
  for (const nebula of nebulae) {
    const gradient = bctx.createRadialGradient(nebula.x, nebula.y, 0, nebula.x, nebula.y, nebula.r);
    gradient.addColorStop(0, nebula.colour);
    gradient.addColorStop(1, 'rgba(0, 0, 0, 0)');
    bctx.fillStyle = gradient;
    bctx.fillRect(nebula.x - nebula.r, nebula.y - nebula.r, nebula.r * 2, nebula.r * 2);
  }
  for (let index = 0; index < 260; index += 1) {
    const x = random() * FIELD.width;
    const y = random() * FIELD.height;
    const size = random() < 0.08 ? 2.4 : random() < 0.3 ? 1.6 : 1;
    bctx.fillStyle = random() < 0.15 ? '#ffd9a0' : random() < 0.3 ? '#a8c8ff' : '#ffffff';
    bctx.globalAlpha = 0.35 + random() * 0.65;
    bctx.fillRect(x, y, size, size);
  }
  bctx.globalAlpha = 1;

  // Fixed surface marks per planet, so each world reads as a place.
  const spots = PLANETS.map((planet, index) => {
    const spotRandom = createRandom(seed + 41 + index * 7);
    const list = [];
    for (let i = 0; i < 5; i += 1) {
      list.push({ dx: (spotRandom() - 0.5) * planet.radius * 1.1, dy: (spotRandom() - 0.5) * planet.radius * 1.1, r: 3 + spotRandom() * planet.radius * 0.22 });
    }
    return list;
  });

  function drawPanel(x, y, w, h) {
    ctx.fillStyle = PALETTE.panel;
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 8);
    ctx.fill();
    ctx.stroke();
  }

  function drawBar(x, y, w, h, fraction, colour, label, text) {
    ctx.fillStyle = '#10182c';
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 4);
    ctx.fill();
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.roundRect(x, y, Math.max(4, w * Math.max(0, Math.min(1, fraction))), h, 4);
    ctx.fill();
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 13px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x + 6, y + h / 2 + 0.5);
    ctx.textAlign = 'right';
    ctx.fillText(text, x + w - 6, y + h / 2 + 0.5);
  }

  function drawPlanet(planet, index, elapsed) {
    const isHero = planet.radius >= 60;
    // Atmosphere glow: the hero giant carries a halo so it reads from across the map.
    if (isHero) {
      const halo = ctx.createRadialGradient(planet.x, planet.y, planet.radius * 0.7, planet.x, planet.y, planet.radius * 1.6);
      halo.addColorStop(0, 'rgba(127, 194, 168, 0.28)');
      halo.addColorStop(1, 'rgba(127, 194, 168, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(planet.x, planet.y, planet.radius * 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
    // The ring's far half passes behind the disc.
    if (planet.kind === 'ringed') {
      ctx.strokeStyle = 'rgba(210, 225, 200, 0.55)';
      ctx.lineWidth = isHero ? 7 : 4;
      ctx.beginPath();
      ctx.ellipse(planet.x, planet.y, planet.radius * 1.7, planet.radius * 0.42, -0.35, Math.PI, Math.PI * 2);
      ctx.stroke();
    }
    const gradient = ctx.createRadialGradient(
      planet.x - planet.radius * 0.35, planet.y - planet.radius * 0.35, planet.radius * 0.1,
      planet.x, planet.y, planet.radius,
    );
    gradient.addColorStop(0, planet.colour);
    gradient.addColorStop(1, planet.dark);
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(planet.x, planet.y, planet.radius, 0, Math.PI * 2);
    ctx.fill();
    // Surface detail, clipped to the disc so nothing spills past the limb.
    ctx.save();
    ctx.beginPath();
    ctx.arc(planet.x, planet.y, planet.radius, 0, Math.PI * 2);
    ctx.clip();
    if (planet.kind === 'ringed') {
      // Gas-giant bands: wide horizontal stripes, lighter and darker by turns.
      for (let band = -4; band <= 4; band += 1) {
        ctx.fillStyle = band % 2 === 0 ? 'rgba(255, 240, 200, 0.16)' : 'rgba(20, 50, 40, 0.18)';
        ctx.fillRect(planet.x - planet.radius, planet.y + band * planet.radius * 0.22 - planet.radius * 0.11, planet.radius * 2, planet.radius * 0.22);
      }
      ctx.fillStyle = 'rgba(255, 220, 160, 0.35)';
      ctx.beginPath();
      ctx.ellipse(planet.x + planet.radius * 0.3, planet.y + planet.radius * 0.25, planet.radius * 0.28, planet.radius * 0.12, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (planet.kind === 'desert') {
      ctx.strokeStyle = 'rgba(90, 55, 20, 0.4)';
      ctx.lineWidth = 3;
      for (let dune = 0; dune < 3; dune += 1) {
        ctx.beginPath();
        ctx.arc(planet.x - planet.radius * 0.4, planet.y + planet.radius * (0.5 - dune * 0.35), planet.radius * (0.7 + dune * 0.2), Math.PI * 1.15, Math.PI * 1.85);
        ctx.stroke();
      }
    } else if (planet.kind === 'ice') {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
      ctx.beginPath();
      ctx.ellipse(planet.x, planet.y - planet.radius * 0.72, planet.radius * 0.8, planet.radius * 0.28, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(120, 170, 200, 0.7)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(planet.x - planet.radius * 0.6, planet.y + planet.radius * 0.1);
      ctx.lineTo(planet.x, planet.y + planet.radius * 0.35);
      ctx.lineTo(planet.x + planet.radius * 0.55, planet.y + planet.radius * 0.05);
      ctx.stroke();
    } else if (planet.kind === 'ocean') {
      ctx.strokeStyle = 'rgba(220, 240, 255, 0.5)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(planet.x - planet.radius * 0.2, planet.y - planet.radius * 0.1, planet.radius * 0.45, 0.3, 2.4);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(planet.x + planet.radius * 0.3, planet.y + planet.radius * 0.3, planet.radius * 0.3, 2.6, 5.2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.beginPath();
      ctx.ellipse(planet.x - planet.radius * 0.35, planet.y - planet.radius * 0.45, planet.radius * 0.4, planet.radius * 0.12, -0.3, 0, Math.PI * 2);
      ctx.fill();
    } else if (planet.kind === 'volcanic') {
      ctx.strokeStyle = 'rgba(255, 150, 60, 0.85)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(planet.x - planet.radius * 0.7, planet.y - planet.radius * 0.2);
      ctx.lineTo(planet.x - planet.radius * 0.2, planet.y + planet.radius * 0.1);
      ctx.lineTo(planet.x + planet.radius * 0.3, planet.y - planet.radius * 0.3);
      ctx.lineTo(planet.x + planet.radius * 0.7, planet.y + planet.radius * 0.2);
      ctx.stroke();
      ctx.fillStyle = '#ffd76a';
      ctx.beginPath();
      ctx.arc(planet.x - 8, planet.y + 4, 3.5 + Math.sin(elapsed * 3) * 1.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(planet.x + 10, planet.y - 8, 2.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (planet.kind === 'crystal') {
      ctx.fillStyle = 'rgba(240, 220, 255, 0.5)';
      for (const [fx, fy, fs] of [[-0.35, -0.3, 0.34], [0.3, -0.35, 0.28], [0.05, 0.3, 0.3], [0.45, 0.15, 0.2]]) {
        ctx.beginPath();
        ctx.moveTo(planet.x + fx * planet.radius, planet.y + (fy - fs) * planet.radius);
        ctx.lineTo(planet.x + (fx + fs * 0.7) * planet.radius, planet.y + fy * planet.radius);
        ctx.lineTo(planet.x + fx * planet.radius, planet.y + (fy + fs) * planet.radius);
        ctx.lineTo(planet.x + (fx - fs * 0.7) * planet.radius, planet.y + fy * planet.radius);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.beginPath();
      ctx.arc(planet.x - planet.radius * 0.3, planet.y - planet.radius * 0.4, 1.8, 0, Math.PI * 2);
      ctx.arc(planet.x + planet.radius * 0.4, planet.y + planet.radius * 0.2, 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
    for (const spot of spots[index]) {
      ctx.beginPath();
      ctx.arc(planet.x + spot.dx, planet.y + spot.dy, spot.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    // The ring's near half passes in front of the disc.
    if (planet.kind === 'ringed') {
      ctx.strokeStyle = 'rgba(225, 235, 215, 0.8)';
      ctx.lineWidth = isHero ? 7 : 4;
      ctx.beginPath();
      ctx.ellipse(planet.x, planet.y, planet.radius * 1.7, planet.radius * 0.42, -0.35, 0, Math.PI);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(225, 235, 215, 0.4)';
      ctx.lineWidth = isHero ? 3 : 2;
      ctx.beginPath();
      ctx.ellipse(planet.x, planet.y, planet.radius * 1.45, planet.radius * 0.34, -0.35, 0, Math.PI);
      ctx.stroke();
    }
    // Label: name, and what a scan found — or UNCHARTED until scanned.
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.font = `bold ${isHero ? 17 : 15}px ${FONT}`;
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(planet.name, planet.x, planet.y - planet.radius - 22);
    ctx.font = `12px ${FONT}`;
    if (planet.collected) {
      ctx.fillStyle = PALETTE.muted;
      ctx.fillText('CACHE EMPTIED', planet.x, planet.y - planet.radius - 7);
    } else if (planet.revealed) {
      ctx.fillStyle = planet.relic ? PALETTE.relic : PALETTE.gold;
      ctx.fillText(planet.relic ? `★ RELIC + ${planet.amount} ${RESOURCE_LABEL[planet.resource]}` : `${planet.amount} ${RESOURCE_LABEL[planet.resource]}`, planet.x, planet.y - planet.radius - 7);
    } else {
      ctx.fillStyle = PALETTE.muted;
      ctx.fillText('UNCHARTED', planet.x, planet.y - planet.radius - 7);
    }
    if (planet.relic && !planet.collected) {
      ctx.fillStyle = PALETTE.relic;
      ctx.font = 'bold 16px sans-serif';
      ctx.fillText('★', planet.x + planet.radius + 12, planet.y - planet.radius + 4);
    }
  }

  function drawStation(elapsed) {
    const blink = 0.5 + 0.5 * Math.sin(elapsed * 2.4);
    ctx.strokeStyle = '#9fb4dd';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(STATION.x, STATION.y, STATION.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#22304f';
    ctx.beginPath();
    ctx.arc(STATION.x, STATION.y, STATION.radius - 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#c8d6f2';
    ctx.lineWidth = 2;
    for (let i = 0; i < 4; i += 1) {
      const a = (i * Math.PI) / 2 + Math.PI / 4;
      ctx.beginPath();
      ctx.moveTo(STATION.x + Math.cos(a) * (STATION.radius - 2), STATION.y + Math.sin(a) * (STATION.radius - 2));
      ctx.lineTo(STATION.x + Math.cos(a) * (STATION.radius + 12), STATION.y + Math.sin(a) * (STATION.radius + 12));
      ctx.stroke();
    }
    ctx.fillStyle = `rgba(255, 215, 106, ${0.4 + blink * 0.6})`;
    ctx.beginPath();
    ctx.arc(STATION.x, STATION.y, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.font = `bold 15px ${FONT}`;
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(STATION.name, STATION.x, STATION.y - STATION.radius - 22);
    ctx.font = `12px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('HOME · DOCK TO REFUEL', STATION.x, STATION.y - STATION.radius - 7);
  }

  function drawSun(phase, elapsed) {
    const gradient = ctx.createRadialGradient(SUN.x, SUN.y, 0, SUN.x, SUN.y, SUN.radius * 2.2);
    gradient.addColorStop(0, 'rgba(255, 190, 90, 0.9)');
    gradient.addColorStop(0.5, 'rgba(255, 140, 60, 0.35)');
    gradient.addColorStop(1, 'rgba(255, 120, 40, 0)');
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(SUN.x, SUN.y, SUN.radius * 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffcf7a';
    ctx.beginPath();
    ctx.arc(SUN.x, SUN.y, SUN.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff3cf';
    ctx.beginPath();
    ctx.arc(SUN.x - 8, SUN.y - 8, SUN.radius * 0.55, 0, Math.PI * 2);
    ctx.fill();
    if (phase === 'warning' || phase === 'flare') {
      const pulse = 0.45 + 0.35 * Math.sin(elapsed * 6);
      ctx.strokeStyle = phase === 'flare' ? `rgba(255, 90, 40, ${pulse + 0.3})` : `rgba(255, 180, 60, ${pulse})`;
      ctx.lineWidth = 3;
      ctx.setLineDash([10, 8]);
      ctx.beginPath();
      ctx.arc(SUN.x, SUN.y, SUN.flareRadius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.textAlign = 'center';
      ctx.font = 'bold 15px sans-serif';
      ctx.fillStyle = phase === 'flare' ? '#ff7a4d' : '#ffcf7a';
      ctx.fillText(phase === 'flare' ? 'SOLAR FLARE — KEEP CLEAR' : 'SOLAR FLARE WARNING', SUN.x - 40, SUN.y + SUN.flareRadius + 18);
    }
  }

  function drawShip(state) {
    const ship = state.ship;
    if (ship.invulnerable > 0 && Math.floor(state.elapsed * 10) % 2 === 0) return;
    ctx.save();
    ctx.translate(ship.x, ship.y);
    ctx.rotate(ship.angle);
    if (ship.thrusting) {
      // The flame flickers with elapsed time, never with Math.random, so the
      // same seed and the same frame always paint the same flame.
      const flicker = 12 + 5 * Math.sin(state.elapsed * 37) + 3 * Math.sin(state.elapsed * 61);
      ctx.fillStyle = '#ff9a3c';
      ctx.beginPath();
      ctx.moveTo(-12, 5);
      ctx.lineTo(-12 - flicker, 0);
      ctx.lineTo(-12, -5);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffe08a';
      ctx.beginPath();
      ctx.moveTo(-12, 3);
      ctx.lineTo(-12 - flicker * 0.55, 0);
      ctx.lineTo(-12, -3);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#dfe8f5';
    ctx.beginPath();
    ctx.moveTo(18, 0);
    ctx.lineTo(-8, -9);
    ctx.lineTo(-14, -4);
    ctx.lineTo(-14, 4);
    ctx.lineTo(-8, 9);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#4fc3f7';
    ctx.beginPath();
    ctx.moveTo(14, 0);
    ctx.lineTo(-6, -7);
    ctx.lineTo(-11, 0);
    ctx.lineTo(-6, 7);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#12304a';
    ctx.beginPath();
    ctx.arc(6, 0, 3.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawHud(state, screen) {
    // Top bar: title, objective, score and time.
    drawPanel(10, 8, 1260, 44);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 17px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('STARLIGHT HARVEST', 24, 31);
    ctx.font = `14px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    const objective = state.relics >= 3 ? 'ALL RELICS FOUND — RETURN TO HELIX STATION' : `MISSION: RECOVER 3 STAR RELICS  ·  ${state.relics}/3 FOUND`;
    ctx.fillText(objective, 250, 31);
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 15px ${FONT}`;
    const minutes = Math.floor(state.elapsed / 60);
    const seconds = Math.floor(state.elapsed % 60);
    ctx.fillText(`DAY ${state.days}    SCORE ${state.score}    TIME ${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`, 1256, 31);

    // Resource bar: fuel, hull, cargo, relics.
    drawPanel(10, 58, 1260, 40);
    drawBar(24, 68, 210, 20, state.ship.fuel / SHIP.fuelMax, state.ship.fuel < 30 ? PALETTE.danger : PALETTE.fuel, 'FUEL', `${Math.ceil(state.ship.fuel)}`);
    drawBar(250, 68, 210, 20, state.ship.hull / SHIP.hullMax, state.ship.hull < 30 ? PALETTE.danger : PALETTE.hull, 'HULL', `${Math.ceil(state.ship.hull)}`);
    ctx.textAlign = 'left';
    ctx.font = `bold 15px ${FONT}`;
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(`He-3  ${state.cargo.helium}`, 492, 79);
    ctx.fillText(`CRYSTAL  ${state.cargo.crystal}`, 600, 79);
    ctx.fillText(`DATA  ${state.cargo.data}`, 736, 79);
    const relicPips = '◆'.repeat(state.relics) + '◇'.repeat(3 - state.relics);
    ctx.fillStyle = PALETTE.relic;
    ctx.fillText(`RELICS  ${relicPips}`, 860, 79);

    // Controls hint, along the bottom where it never covers the cargo figures.
    if (screen === SCREEN_PLAY) {
      ctx.textAlign = 'center';
      ctx.font = `12px ${FONT}`;
      ctx.fillStyle = PALETTE.muted;
      ctx.fillText('WASD / ARROWS thrust  ·  E land / dock  ·  SPACE scan  ·  click a planet to plot a route  ·  P pause', 640, 712);
    }

    // Discovery log, right side: a real journal — each entry is a sentence,
    // wrapped to the panel, newest at the bottom.
    ctx.font = `12.5px ${FONT}`;
    const logLines = [];
    for (const entry of state.log) {
      const wrapped = wrapText(ctx, entry.text, LOG_PANEL.w - 28).slice(0, 3);
      logLines.push({ time: entry.time, lines: wrapped });
    }
    const logH = 40 + logLines.reduce((sum, entry) => sum + 13 + entry.lines.length * 16, 0) + 8;
    drawPanel(LOG_PANEL.x, LOG_PANEL.y, LOG_PANEL.w, logH);
    ctx.textAlign = 'left';
    ctx.font = `bold 14px ${FONT}`;
    ctx.fillStyle = PALETTE.gold;
    ctx.fillText('DISCOVERY LOG', LOG_PANEL.x + 14, LOG_PANEL.y + 22);
    let logY = LOG_PANEL.y + 40;
    for (const entry of logLines) {
      ctx.font = `bold 11px ${FONT_MONO}`;
      ctx.fillStyle = PALETTE.gold;
      ctx.fillText(entry.time, LOG_PANEL.x + 14, logY);
      logY += 13;
      ctx.font = `12.5px ${FONT}`;
      ctx.fillStyle = PALETTE.text;
      for (const line of entry.lines) {
        ctx.fillText(line, LOG_PANEL.x + 14, logY);
        logY += 16;
      }
      logY += 4;
    }

    // Sector minimap, bottom left: planets, the station, the ship and the course.
    drawPanel(MINIMAP.x, MINIMAP.y, MINIMAP.w, MINIMAP.h);
    ctx.textAlign = 'left';
    ctx.font = `bold 12px ${FONT}`;
    ctx.fillStyle = PALETTE.gold;
    ctx.fillText('SECTOR MAP', MINIMAP.x + 12, MINIMAP.y + 18);
    {
      const mapX = MINIMAP.x + 8;
      const mapY = MINIMAP.y + 26;
      const mapW = MINIMAP.w - 16;
      const mapH = MINIMAP.h - 34;
      const scale = Math.min(mapW / FIELD.width, mapH / FIELD.height);
      const offX = mapX + (mapW - FIELD.width * scale) / 2;
      const offY = mapY + (mapH - FIELD.height * scale) / 2;
      const mx = (x) => offX + x * scale;
      const my = (y) => offY + y * scale;
      ctx.fillStyle = '#0a1226';
      ctx.fillRect(mapX, mapY, mapW, mapH);
      ctx.fillStyle = '#ffcf7a';
      ctx.beginPath();
      ctx.arc(mx(SUN.x), my(SUN.y), 3.5, 0, Math.PI * 2);
      ctx.fill();
      for (const planet of state.planets) {
        ctx.fillStyle = planet.collected ? PALETTE.muted : planet.colour;
        ctx.beginPath();
        ctx.arc(mx(planet.x), my(planet.y), planet.relic && !planet.collected ? 4 : 3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#eef2fb';
      ctx.fillRect(mx(STATION.x) - 3, my(STATION.y) - 3, 6, 6);
      if (state.course !== null) {
        ctx.strokeStyle = PALETTE.course;
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.moveTo(mx(state.ship.x), my(state.ship.y));
        if (state.course.waypoint) ctx.lineTo(mx(state.course.waypoint.x), my(state.course.waypoint.y));
        ctx.lineTo(mx(state.course.x), my(state.course.y));
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.save();
      ctx.translate(mx(state.ship.x), my(state.ship.y));
      ctx.rotate(state.ship.angle);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(6, 0);
      ctx.lineTo(-4, -3.5);
      ctx.lineTo(-4, 3.5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Contextual hint: what E does right here, right now.
    if (screen === SCREEN_PLAY && state.status === 'playing') {
      const ship = state.ship;
      const speed = Math.hypot(ship.vx, ship.vy);
      let hint = '';
      if (Math.hypot(ship.x - STATION.x, ship.y - STATION.y) < 58 + STATION.radius && speed < 80) {
        hint = state.relics >= 3 ? 'Press E to dock — all relics aboard, mission complete' : 'Press E to dock at HELIX STATION — refuel and repair';
      } else {
        for (const planet of state.planets) {
          if (Math.hypot(ship.x - planet.x, ship.y - planet.y) < planet.radius + LAND.margin) {
            hint = speed < 80
              ? (planet.collected ? `${planet.name} cache emptied — fly on` : `Press E to land on ${planet.name}`)
              : `Too fast to land on ${planet.name} — slow down`;
            break;
          }
        }
      }
      if (hint !== '') {
        ctx.textAlign = 'center';
        ctx.font = 'bold 15px sans-serif';
        ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
        const w = ctx.measureText(hint).width + 36;
        ctx.fillRect(640 - w / 2, 668, w, 30);
        ctx.fillStyle = PALETTE.gold;
        ctx.fillText(hint, 640, 688);
      }
    }

    // Pickup banner, low on the screen so it never covers a planet's label.
    if (state.bannerTimer > 0) {
      ctx.textAlign = 'center';
      ctx.font = `bold 26px ${FONT}`;
      ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
      const w = ctx.measureText(state.banner).width + 48;
      ctx.fillRect(640 - w / 2, 614, w, 44);
      ctx.fillStyle = PALETTE.relic;
      ctx.fillText(state.banner, 640, 645);
    }
  }

  function drawCourse(state) {
    const course = state.course;
    if (course === null) return;
    ctx.strokeStyle = PALETTE.course;
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 8]);
    ctx.beginPath();
    ctx.moveTo(state.ship.x, state.ship.y);
    if (course.waypoint) ctx.lineTo(course.waypoint.x, course.waypoint.y);
    ctx.lineTo(course.x, course.y);
    ctx.stroke();
    ctx.setLineDash([]);
    if (course.waypoint) {
      ctx.fillStyle = PALETTE.course;
      ctx.beginPath();
      ctx.arc(course.waypoint.x, course.waypoint.y, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = PALETTE.course;
    ctx.beginPath();
    ctx.arc(course.x, course.y, 6, 0, Math.PI * 2);
    ctx.fill();
    // The label sits well above the target world, clear of its name and status.
    let labelY = course.y - 14;
    for (const planet of state.planets) {
      if (planet.name === course.name) labelY = planet.y - planet.radius - 44;
    }
    if (course.name === STATION.name) labelY = STATION.y - STATION.radius - 44;
    ctx.font = `bold 13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.course;
    ctx.fillText(`COURSE: ${course.name}${course.mode === 'slingshot' ? ' · SLINGSHOT' : ''}`, course.x, labelY);
  }

  function drawRouteCard(state) {
    const route = state.route;
    if (route === null) return;
    ctx.fillStyle = 'rgba(4, 8, 20, 0.45)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    drawPanel(ROUTE_CARD.x, ROUTE_CARD.y, ROUTE_CARD.w, ROUTE_CARD.h);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText(`PLOT COURSE — ${route.planet}`, 640, ROUTE_CARD.y + 38);
    ctx.font = `14px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(`Distance ${route.distance} units · choose how to fly there`, 640, ROUTE_CARD.y + 64);
    const affordable = (option) => state.ship.fuel >= option.fuel;
    for (const [box, mode, title, detail] of [
      [ROUTE_DIRECT_BOX, 'direct', 'DIRECT BURN', 'Straight through the dark'],
      [ROUTE_SLINGSHOT_BOX, 'slingshot', 'SLINGSHOT', 'Swing wide around the belt'],
    ]) {
      const option = route[mode];
      const canPay = affordable(option);
      ctx.fillStyle = canPay ? 'rgba(38, 52, 88, 0.9)' : 'rgba(38, 52, 88, 0.45)';
      ctx.strokeStyle = canPay ? PALETTE.gold : PALETTE.panelEdge;
      ctx.lineWidth = canPay ? 2 : 1;
      ctx.beginPath();
      ctx.roundRect(box.x, box.y, box.w, box.h, 8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = canPay ? PALETTE.gold : PALETTE.muted;
      ctx.font = 'bold 18px sans-serif';
      ctx.fillText(title, box.x + box.w / 2, box.y + 30);
      ctx.fillStyle = canPay ? PALETTE.text : PALETTE.muted;
      ctx.font = `bold 16px ${FONT}`;
      ctx.fillText(`${option.fuel} FUEL  ·  ${option.days} DAY${option.days > 1 ? 'S' : ''}`, box.x + box.w / 2, box.y + 60);
      ctx.font = `13px ${FONT}`;
      ctx.fillStyle = PALETTE.muted;
      ctx.fillText(detail, box.x + box.w / 2, box.y + 86);
      ctx.fillText(canPay ? (mode === 'direct' ? 'Press 1 or click' : 'Press 2 or click') : 'NOT ENOUGH FUEL', box.x + box.w / 2, box.y + 106);
    }
    ctx.font = `13px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('Click elsewhere or press Esc to cancel — the ship holds position while you decide.', 640, ROUTE_CARD.y + ROUTE_CARD.h - 14);
  }

  function drawScanPulse(state) {
    if (state.scanPulse <= 0) return;
    const progress = 1 - state.scanPulse / 1.2;
    ctx.strokeStyle = `rgba(143, 208, 255, ${0.8 * (1 - progress)})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(state.scanX, state.scanY, 20 + progress * 300, 0, Math.PI * 2);
    ctx.stroke();
  }

  function drawOverlay(title, lines, button, buttonLabel) {
    ctx.fillStyle = 'rgba(4, 8, 20, 0.72)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    drawPanel(330, 120, 620, 430);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 44px sans-serif';
    ctx.fillText(title, 640, 190);
    ctx.font = `16px ${FONT}`;
    lines.forEach((line, index) => {
      ctx.fillStyle = index === 0 ? PALETTE.text : PALETTE.muted;
      ctx.fillText(line, 640, 240 + index * 28);
    });
    if (button !== null) {
      ctx.fillStyle = PALETTE.gold;
      ctx.beginPath();
      ctx.roundRect(button.x, button.y, button.w, button.h, 10);
      ctx.fill();
      ctx.fillStyle = '#1a1405';
      ctx.font = 'bold 20px sans-serif';
      ctx.textBaseline = 'middle';
      ctx.fillText(buttonLabel, button.x + button.w / 2, button.y + button.h / 2 + 1);
      ctx.textBaseline = 'alphabetic';
    }
  }

  function draw(state, screen, flarePhase, best) {
    ctx.drawImage(backdrop, 0, 0);
    drawSun(flarePhase, state.elapsed);
    // Asteroid field outlines, so the danger reads before you fly into it.
    ctx.strokeStyle = 'rgba(160, 170, 190, 0.25)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 10]);
    const fields = {};
    for (const rock of state.asteroids) {
      fields[`${rock.fieldX},${rock.fieldY}`] = rock.fieldRadius;
    }
    for (const key of Object.keys(fields)) {
      const [x, y] = key.split(',').map(Number);
      ctx.beginPath();
      ctx.arc(x, y, fields[key], 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `12px ${FONT}`;
    ctx.textAlign = 'center';
    for (const key of Object.keys(fields)) {
      const [x, y] = key.split(',').map(Number);
      ctx.fillText('ASTEROID FIELD', x, y - fields[key] - 6);
    }
    for (const rock of state.asteroids) {
      ctx.save();
      ctx.translate(rock.x, rock.y);
      ctx.rotate(rock.angle);
      ctx.fillStyle = '#8d97a8';
      ctx.beginPath();
      rock.verts.forEach((mult, index) => {
        const a = (index / rock.verts.length) * Math.PI * 2;
        const r = rock.radius * mult;
        if (index === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      });
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
      ctx.beginPath();
      ctx.arc(-rock.radius * 0.25, -rock.radius * 0.2, rock.radius * 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    drawStation(state.elapsed);
    state.planets.forEach((planet, index) => drawPlanet(planet, index, state.elapsed));
    drawCourse(state);
    drawShip(state);
    drawScanPulse(state);
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY || screen === SCREEN_PAUSED || screen === SCREEN_OVER) {
      drawHud(state, screen);
    }
    if (state.route !== null && screen === SCREEN_PLAY) drawRouteCard(state);
    if (screen === SCREEN_TITLE) {
      drawOverlay('STARLIGHT HARVEST', [
        'Pilot the survey ship SV MERIDIAN across a six-planet star map.',
        'Land on planets, harvest Helium-3, crystals and data cores,',
        'and recover the 3 Star Relics — then fly home to HELIX STATION.',
        '',
        'WASD / Arrow keys — thrust      E — land / dock',
        'SPACE — scan for resources      Click a planet — pick a route',
        'Direct burn is fast and thirsty; a slingshot sips fuel but costs days.',
        'Fuel runs out and the mission ends. Asteroids and solar flares hurt.',
      ], TITLE_BUTTON, 'LAUNCH MISSION');
    } else if (screen === SCREEN_PAUSED) {
      drawOverlay('PAUSED', ['The survey ship holds position.', 'Press P or click to keep flying.'], null, '');
    } else if (screen === SCREEN_OVER) {
      if (state.status === 'won') {
        drawOverlay('MISSION COMPLETE', [
          `All 3 Star Relics are home aboard the SV MERIDIAN.`,
          `Score ${state.score}   ·   Relics 3/3   ·   Cargo: He-3 ${state.cargo.helium}, Crystal ${state.cargo.crystal}, Data ${state.cargo.data}`,
          `Mission time ${String(Math.floor(state.elapsed / 60)).padStart(2, '0')}:${String(Math.floor(state.elapsed % 60)).padStart(2, '0')}   ·   ${state.days} days out`,
          '',
          'The Meridian drift charts a new route home — and the',
          'discovery log is already legend back at HELIX STATION.',
        ], OVER_BUTTON, 'FLY AGAIN');
      } else {
        drawOverlay('MISSION FAILED', [
          state.loseReason === 'fuel' ? 'The tanks ran dry and the ship drifts dark.' : 'The hull gave out under the pounding.',
          `Score ${state.score}   ·   Relics ${state.relics}/3   ·   Cargo: He-3 ${state.cargo.helium}, Crystal ${state.cargo.crystal}, Data ${state.cargo.data}`,
          '',
          'Every planet keeps its cache. The next surveyor starts',
          'from HELIX STATION — wiser, and with full tanks.',
        ], OVER_BUTTON, 'FLY AGAIN');
      }
    }
  }

  return { draw, pointInRect };
}
