// HUD, parchment survey panel, event log and finish panels. Every mechanic
// carries a label in the frame: timer, moves/par, oil, compass, map, tools.
'use strict';
var LL = window.LL || (window.LL = {});
LL.LAYOUT = { mazeX: 24, mazeY: 84, mazeW: 796, mazeH: 636, panelX: 844, panelW: 412 };

LL.cellSize = function (state) {
  return Math.floor(Math.min(LL.LAYOUT.mazeW / state.maze.w, LL.LAYOUT.mazeH / state.maze.h));
};
LL.mazeOrigin = function (state) {
  var s = LL.cellSize(state);
  return { x: LL.LAYOUT.mazeX + (LL.LAYOUT.mazeW - s * state.maze.w) / 2,
           y: LL.LAYOUT.mazeY + (LL.LAYOUT.mazeH - s * state.maze.h) / 2, s: s };
};
LL.chip = function (ctx, x, y, label, value, color) {
  ctx.font = '700 11px Georgia, serif'; ctx.fillStyle = '#9fb0e8';
  ctx.fillText(label, x, y);
  ctx.font = '700 24px Georgia, serif'; ctx.fillStyle = color || LL.PALETTE.cream;
  ctx.fillText(value, x, y + 27);
  return Math.max(ctx.measureText(value).width, ctx.measureText(label).width) + 26;
};
LL.drawTopBar = function (ctx, state) {
  ctx.fillStyle = '#0d1230'; ctx.fillRect(0, 0, 1280, 68);
  ctx.fillStyle = LL.PALETTE.amber; ctx.fillRect(0, 66, 1280, 2);
  ctx.font = '700 21px Georgia, serif'; ctx.fillStyle = LL.PALETTE.amberHot;
  ctx.fillText('🏮 LANTERN LEDGER', 24, 30);
  ctx.font = 'italic 14px Georgia, serif'; ctx.fillStyle = '#c7d2f5';
  ctx.fillText('Depth ' + (state.depth + 1) + ' of 8 — ' + state.maze.cfg.name + ' · seed ' + state.seed, 24, 54);
  var compass = LL.compassToExit(state);
  var x = 430;
  x += LL.chip(ctx, x, 20, '⏱ TIMER', LL.formatTime(state.elapsed));
  x += LL.chip(ctx, x, 20, '👣 MOVES / PAR', state.moves + ' / ' + state.maze.par);
  var oilLow = state.oil < state.oilMax * 0.25;
  x += LL.chip(ctx, x, 20, '🛢 OIL', String(Math.ceil(state.oil)), oilLow ? '#ff7a5c' : LL.PALETTE.amberHot);
  // Oil bar under its number.
  ctx.fillStyle = '#2a2340'; LL.roundRect(ctx, x - 86, 52, 62, 8, 4); ctx.fill();
  ctx.fillStyle = oilLow ? LL.PALETTE.red : LL.PALETTE.amber;
  LL.roundRect(ctx, x - 86, 52, 62 * Math.max(0, Math.min(1, state.oil / state.oilMax)), 8, 4); ctx.fill();
  x += LL.chip(ctx, x, 20, '🧭 EXIT', compass.arrow + ' ' + compass.paces + (compass.paces === 1 ? ' pace' : ' paces'), LL.PALETTE.teal);
  LL.chip(ctx, x, 20, '★ SCORE', String(state.totalScore));
};
LL.drawMaze = function (ctx, state, now) {
  var o = LL.mazeOrigin(state), s = o.s, maze = state.maze;
  ctx.fillStyle = '#05071a'; LL.roundRect(ctx, 16, 76, 812, 652, 12); ctx.fill();
  ctx.strokeStyle = '#2c3768'; ctx.lineWidth = 2; LL.roundRect(ctx, 16, 76, 812, 652, 12); ctx.stroke();
  var revealAll = state.phase === 'finish' || state.phase === 'win';
  for (var y = 0; y < maze.h; y++) for (var x = 0; x < maze.w; x++) {
    var lit = revealAll ? 0.85 : (state.lit[LL.key(x, y)] || 0);
    LL.drawCell(ctx, state, x, y, o.x + x * s, o.y + y * s, s, lit);
  }
  // Ink trail of the route walked so far.
  if (state.trail.length > 1) {
    ctx.strokeStyle = 'rgba(255,217,138,0.75)'; ctx.lineWidth = Math.max(2, s * 0.09);
    ctx.lineJoin = 'round'; ctx.beginPath();
    state.trail.forEach(function (p, i) {
      var cx = o.x + (p.x + 0.5) * s, cy = o.y + (p.y + 0.5) * s;
      if (i === 0) ctx.moveTo(cx, cy); else ctx.lineTo(cx, cy);
    });
    ctx.stroke();
  }
  // Chalk X on dead ends + manual chalk arrows.
  ctx.strokeStyle = LL.PALETTE.red; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
  Object.keys(state.deadChalk).forEach(function (k) {
    var p = k.split(',').map(Number), cx = o.x + (p[0] + 0.5) * s, cy = o.y + (p[1] + 0.5) * s, r = s * 0.22;
    ctx.beginPath(); ctx.moveTo(cx - r, cy - r); ctx.lineTo(cx + r, cy + r);
    ctx.moveTo(cx + r, cy - r); ctx.lineTo(cx - r, cy + r); ctx.stroke();
  });
  ctx.strokeStyle = LL.PALETTE.chalk;
  Object.keys(state.chalkMarks).forEach(function (k) {
    var p = k.split(',').map(Number), cx = o.x + (p[0] + 0.5) * s, cy = o.y + (p[1] + 0.5) * s;
    ctx.beginPath(); ctx.moveTo(cx - s * 0.22, cy); ctx.lineTo(cx + s * 0.22, cy);
    ctx.lineTo(cx + s * 0.08, cy - s * 0.14); ctx.moveTo(cx + s * 0.22, cy);
    ctx.lineTo(cx + s * 0.08, cy + s * 0.14); ctx.stroke();
  });
  // Gates across corridors.
  maze.gates.forEach(function (g) {
    var ax = o.x + (g.ax + 0.5) * s, ay = o.y + (g.ay + 0.5) * s;
    var bx = o.x + (g.bx + 0.5) * s, by = o.y + (g.by + 0.5) * s;
    var mx = (ax + bx) / 2, my = (ay + by) / 2, vert = g.ax === g.bx;
    ctx.fillStyle = g.open ? 'rgba(90,108,168,0.35)' : '#6e5410';
    if (vert) ctx.fillRect(mx - s / 2, my - 4, s, 8); else ctx.fillRect(mx - 4, my - s / 2, 8, s);
    if (!g.open) {
      ctx.fillStyle = LL.PALETTE.gold; ctx.beginPath(); ctx.arc(mx, my, Math.max(5, s * 0.16), 0, 7); ctx.fill();
      ctx.fillStyle = '#3a2c14'; ctx.beginPath(); ctx.arc(mx, my, 2.5, 0, 7); ctx.fill();
      LL.labelTag(ctx, mx, my - s * 0.55, 'LOCKED GATE', '#3a2c14', LL.PALETTE.gold);
    }
  });
  maze.keys.forEach(function (k) {
    if (k.taken || (!revealAll && !(state.lit[LL.key(k.x, k.y)] > 0.1))) return;
    var cx = o.x + (k.x + 0.5) * s, cy = o.y + (k.y + 0.5) * s;
    LL.drawKeyIcon(ctx, cx, cy, s * 0.3);
    LL.labelTag(ctx, cx, cy - s * 0.62, 'GATE KEY', '#3a2c14', LL.PALETTE.gold);
  });
  maze.flasks.forEach(function (f) {
    if (f.taken || (!revealAll && !(state.lit[LL.key(f.x, f.y)] > 0.1))) return;
    var cx = o.x + (f.x + 0.5) * s, cy = o.y + (f.y + 0.5) * s;
    LL.drawFlaskIcon(ctx, cx, cy, s * 0.3);
    LL.labelTag(ctx, cx, cy - s * 0.66, 'OIL +' + LL.OIL.flask, '#3a2c14', LL.PALETTE.amberHot);
  });
  var exitLit = revealAll || state.lit[LL.key(maze.exit.x, maze.exit.y)] > 0.08;
  if (exitLit) {
    LL.drawExitDoor(ctx, o.x + maze.exit.x * s, o.y + maze.exit.y * s, s, 0.5 + 0.5 * Math.sin(now / 300));
    LL.labelTag(ctx, o.x + (maze.exit.x + 0.5) * s, o.y + maze.exit.y * s - 8, 'EXIT', '#063f35', LL.PALETTE.teal);
  }
  // Lantern glow + flare ring over the fog.
  var px = o.x + (state.renderX + 0.5) * s, py = o.y + (state.renderY + 0.5) * s;
  var flicker = 1 + Math.sin(now / 90) * 0.02 + Math.sin(now / 37) * 0.012;
  var glowR = s * state.lanternRadius * 1.15 * flicker;
  var grad = ctx.createRadialGradient(px, py, s * 0.4, px, py, glowR);
  grad.addColorStop(0, 'rgba(255,200,110,0.30)'); grad.addColorStop(0.7, 'rgba(255,170,70,0.10)');
  grad.addColorStop(1, 'rgba(255,170,70,0)');
  ctx.fillStyle = grad; ctx.fillRect(o.x - 20, o.y - 20, maze.w * s + 40, maze.h * s + 40);
  if (state.flareFx > 0) {
    ctx.strokeStyle = 'rgba(255,240,200,' + state.flareFx * 0.9 + ')'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(px, py, s * 7 * (1.05 - state.flareFx), 0, 7); ctx.stroke();
    ctx.fillStyle = 'rgba(255,230,180,' + state.flareFx * 0.22 + ')';
    ctx.beginPath(); ctx.arc(px, py, s * 7 * (1.05 - state.flareFx), 0, 7); ctx.fill();
  }
  if (state.hoverCell && state.phase === 'play') {
    ctx.strokeStyle = 'rgba(246,236,212,0.8)'; ctx.lineWidth = 2;
    ctx.strokeRect(o.x + state.hoverCell.x * s + 2, o.y + state.hoverCell.y * s + 2, s - 4, s - 4);
  }
  var bob = state.moving ? Math.abs(Math.sin(now / 70)) * -3 : Math.sin(now / 600) * 1.2;
  LL.drawCartographer(ctx, o.x + state.renderX * s, o.y + state.renderY * s, s, bob, state.facing);
  LL.labelTag(ctx, px, py - s * 0.78, 'YOU', '#241a3a', LL.PALETTE.cream);
};
LL.labelTag = function (ctx, cx, cy, text, bg, fg) {
  ctx.font = '700 11px Georgia, serif';
  var w = ctx.measureText(text).width + 12;
  ctx.fillStyle = bg; LL.roundRect(ctx, cx - w / 2, cy - 10, w, 18, 5); ctx.fill();
  ctx.fillStyle = fg; ctx.textAlign = 'center'; ctx.fillText(text, cx, cy + 3); ctx.textAlign = 'left';
};
LL.drawSurveyPanel = function (ctx, state) {
  var X = LL.LAYOUT.panelX, W = LL.LAYOUT.panelW;
  var grad = ctx.createLinearGradient(X, 76, X, 728);
  grad.addColorStop(0, '#efdcb2'); grad.addColorStop(1, '#dec491');
  ctx.fillStyle = grad; LL.roundRect(ctx, X, 76, W, 652, 12); ctx.fill();
  ctx.strokeStyle = '#a8843f'; ctx.lineWidth = 2; LL.roundRect(ctx, X, 76, W, 652, 12); ctx.stroke();
  ctx.fillStyle = '#4a3410'; ctx.font = '700 22px Georgia, serif';
  ctx.fillText('🗺 SURVEY MAP', X + 20, 108);
  ctx.font = '700 17px Georgia, serif'; ctx.fillStyle = '#7a5410';
  ctx.fillText('EXPLORED ' + LL.exploredPct(state) + '%', X + 252, 108);
  ctx.font = 'italic 13px Georgia, serif'; ctx.fillStyle = '#6b5322';
  ctx.fillText('The map inks itself in as your lantern passes.', X + 20, 130);
  // Minimap: only surveyed cells are inked; the rest is blank parchment.
  var maze = state.maze, mw = W - 40, mh = 300;
  var cs = Math.min(mw / maze.w, mh / maze.h);
  var ox = X + 20 + (mw - cs * maze.w) / 2, oy = 142 + (mh - cs * maze.h) / 2;
  ctx.fillStyle = '#e2cb96'; ctx.fillRect(ox - 6, oy - 6, cs * maze.w + 12, cs * maze.h + 12);
  for (var y = 0; y < maze.h; y++) for (var x = 0; x < maze.w; x++) {
    if (!state.mapped[LL.key(x, y)]) continue;
    ctx.fillStyle = '#f7ecd0'; ctx.fillRect(ox + x * cs, oy + y * cs, cs, cs);
    ctx.fillStyle = '#7a5a28';
    var cell = maze.cells[y][x], t = Math.max(1.4, cs * 0.2);
    if (cell.walls[0]) ctx.fillRect(ox + x * cs, oy + y * cs, cs, t);
    if (cell.walls[2]) ctx.fillRect(ox + x * cs, oy + (y + 1) * cs - t, cs, t);
    if (cell.walls[3]) ctx.fillRect(ox + x * cs, oy + y * cs, t, cs);
    if (cell.walls[1]) ctx.fillRect(ox + (x + 1) * cs - t, oy + y * cs, t, cs);
  }
  ctx.strokeStyle = 'rgba(160,90,30,0.8)'; ctx.lineWidth = 1.6; ctx.beginPath();
  state.trail.forEach(function (p, i) {
    var cx = ox + (p.x + 0.5) * cs, cy = oy + (p.y + 0.5) * cs;
    if (i === 0) ctx.moveTo(cx, cy); else ctx.lineTo(cx, cy);
  }); ctx.stroke();
  ctx.fillStyle = LL.PALETTE.red; ctx.font = '700 13px Georgia, serif';
  Object.keys(state.deadChalk).forEach(function (k) {
    var p = k.split(',').map(Number);
    ctx.fillText('✕', ox + p[0] * cs + cs * 0.22, oy + (p[1] + 0.8) * cs);
  });
  if (state.exitSeen) {
    ctx.fillStyle = LL.PALETTE.tealDark; ctx.font = '700 17px Georgia, serif';
    ctx.fillText('★', ox + maze.exit.x * cs, oy + (maze.exit.y + 0.9) * cs);
    ctx.font = '700 11px Georgia, serif'; ctx.fillText('EXIT', ox + maze.exit.x * cs + 15, oy + (maze.exit.y + 0.85) * cs);
  }
  maze.keys.forEach(function (k) {
    if (!k.taken && state.mapped[LL.key(k.x, k.y)])
      LL.drawKeyIcon(ctx, ox + (k.x + 0.5) * cs, oy + (k.y + 0.5) * cs, cs * 0.32);
  });
  ctx.fillStyle = '#b03a2a'; ctx.beginPath();
  ctx.arc(ox + (state.player.x + 0.5) * cs, oy + (state.player.y + 0.5) * cs, Math.max(4, cs * 0.34), 0, 7); ctx.fill();
  ctx.strokeStyle = '#fff6dd'; ctx.lineWidth = 2; ctx.stroke();
  ctx.font = '13px Georgia, serif'; ctx.fillStyle = '#6b5322';
  ctx.fillText('● you    ★ exit    ✕ dead end    🗝 gate key    ─ your ink trail', X + 20, 450);
  // Tools + run ledger under the map.
  var ty = 482;
  ctx.fillStyle = '#4a3410'; ctx.font = '700 16px Georgia, serif';
  ctx.fillText('TOOLS', X + 20, ty);
  ctx.font = '15px Georgia, serif'; ctx.fillStyle = '#5a4218';
  ctx.fillText('✦ Flares ' + state.flares + '   (Space)', X + 20, ty + 24);
  ctx.fillText('✎ Chalk ' + state.chalk + '   (C)', X + 170, ty + 24);
  ctx.fillText('🗝 Keys ' + state.keysHeld, X + 300, ty + 24);
  ctx.font = 'italic 13.5px Georgia, serif';
  ctx.fillText(state.maze.cfg.note, X + 20, ty + 50);
  ctx.fillStyle = '#4a3410'; ctx.font = '700 16px Georgia, serif';
  ctx.fillText('LEDGER', X + 20, ty + 82);
  ctx.font = '14.5px Georgia, serif'; ctx.fillStyle = '#5a4218';
  ctx.fillText('Dead ends chalked: ' + state.deadEnds + '    Backtracks: ' + state.backtracks, X + 20, ty + 106);
  ctx.fillText('Depth score so far: ' + state.totalScore + '    Best depth: ' + (state.bestDepth ? LL.formatTime(state.bestDepth) : '—'), X + 20, ty + 128);
  ctx.fillStyle = '#4a3410'; ctx.font = '700 16px Georgia, serif';
  ctx.fillText('SURVEY LOG', X + 20, ty + 160);
  ctx.font = 'italic 14px Georgia, serif'; ctx.fillStyle = '#6b5322';
  state.log.forEach(function (line, i) { ctx.fillText('“' + line + '”', X + 20, ty + 184 + i * 22); });
};
LL.drawBottomBar = function (ctx, state) {
  ctx.fillStyle = '#0d1230'; ctx.fillRect(0, 736, 1280, 64);
  ctx.fillStyle = LL.PALETTE.amber; ctx.fillRect(0, 736, 1280, 2);
  ctx.font = '15px Georgia, serif'; ctx.fillStyle = '#c7d2f5';
  ctx.fillText('WASD / arrows move · click a surveyed cell to walk · Space flare · C chalk · P pause · R restart · M mute' + (state.muted ? ' (muted)' : ''), 24, 762);
  ctx.font = 'italic 13px Georgia, serif'; ctx.fillStyle = '#8fa0d8';
  ctx.fillText('Every wrong turn burns oil. Reach the teal EXIT before the lantern dies — then survey the next depth.', 24, 785);
  state.buttons = [];
  var defs = [ ['flare', '✦ Flare'], ['chalk', '✎ Chalk'], ['pause', state.phase === 'pause' ? '▶ Resume' : '⏸ Pause'], ['restart', '↺ Restart'] ];
  defs.forEach(function (d, i) {
    var bx = 872 + i * 100, by = 748;
    ctx.fillStyle = '#232c52'; LL.roundRect(ctx, bx, by, 92, 38, 8); ctx.fill();
    ctx.strokeStyle = '#5a6ca8'; ctx.lineWidth = 1.5; LL.roundRect(ctx, bx, by, 92, 38, 8); ctx.stroke();
    ctx.fillStyle = LL.PALETTE.cream; ctx.font = '700 14px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText(d[1], bx + 46, by + 24); ctx.textAlign = 'left';
    state.buttons.push({ id: d[0], x: bx, y: by, w: 92, h: 38 });
  });
};
LL.drawPanel = function (ctx, state) {
  if (state.phase === 'play') return;
  ctx.fillStyle = 'rgba(5,7,26,0.55)'; ctx.fillRect(16, 76, 812, 652);
  var w = 520, h = 380, x = 422 - w / 2, y = 402 - h / 2;
  var grad = ctx.createLinearGradient(x, y, x, y + h);
  grad.addColorStop(0, '#f2e2ba'); grad.addColorStop(1, '#e0c48d');
  ctx.fillStyle = grad; LL.roundRect(ctx, x, y, w, h, 16); ctx.fill();
  ctx.strokeStyle = '#a8843f'; ctx.lineWidth = 3; LL.roundRect(ctx, x, y, w, h, 16); ctx.stroke();
  ctx.textAlign = 'center'; ctx.fillStyle = '#4a3410';
  var title, lines = [], button = null;
  if (state.phase === 'finish' || state.phase === 'win') {
    var sc = state.lastScore;
    title = state.phase === 'win' ? '🏆 THE WHOLE LEDGER, SURVEYED' : 'DEPTH ' + (state.depth + 1) + ' SURVEYED ✓';
    lines = [
      'Time ' + LL.formatTime(state.elapsed) + '   ·   Moves ' + state.moves + ' / par ' + state.maze.par,
      'Explored ' + LL.exploredPct(state) + '%   ·   Dead ends ' + state.deadEnds + '   ·   Oil left ' + Math.ceil(state.oil),
      'Pace ×' + sc.paceRatio.toFixed(2) + '  +  time ' + sc.timeBonus + '  +  oil ' + sc.oilBonus + '  +  map ' + sc.exploreBonus,
      'Depth score ' + sc.total + '      Run total ' + state.totalScore
    ];
    if (state.phase === 'win') lines.push('Final grade: ' + LL.gradeForRun(state.totalScore, 8) + ' — every depth inked in.');
    else lines.push('Next: ' + LL.DEPTHS[state.depth + 1].name + ' — ' + LL.DEPTHS[state.depth + 1].note);
    button = state.phase === 'win' ? '↺ Play again (new seed)' : '▶ Next depth (Enter)';
  } else if (state.phase === 'dark') {
    title = '🕯 THE LANTERN DIED';
    lines = ['Oil spent at ' + state.moves + ' moves, ' + LL.exploredPct(state) + '% surveyed.',
             'Your map stays inked. Retry this depth with a full lantern —',
             'the chalked dead ends are still marked.'];
    button = '↺ Retry depth (Enter)';
  } else {
    title = '⏸ SURVEY PAUSED';
    lines = ['Timer and oil are frozen.', 'WASD move · Space flare · C chalk · click surveyed cells to walk.'];
    button = '▶ Resume (P)';
  }
  ctx.font = '700 30px Georgia, serif'; ctx.fillText(title, 422, y + 62);
  ctx.save(); ctx.translate(x + w - 92, y + 74); ctx.rotate(-0.22);
  ctx.strokeStyle = LL.PALETTE.tealDark; ctx.lineWidth = 3;
  LL.roundRect(ctx, -62, -24, 124, 48, 8); ctx.stroke();
  ctx.fillStyle = LL.PALETTE.tealDark; ctx.font = '700 19px Georgia, serif';
  ctx.fillText(state.phase === 'dark' ? 'UNLIT' : 'SURVEYED', 0, 7); ctx.restore();
  ctx.font = '17px Georgia, serif'; ctx.fillStyle = '#5a4218';
  lines.forEach(function (line, i) { ctx.fillText(line, 422, y + 128 + i * 34); });
  var bx = 422 - 150, by = y + h - 78;
  ctx.fillStyle = '#0d7a68'; LL.roundRect(ctx, bx, by, 300, 50, 10); ctx.fill();
  ctx.fillStyle = '#eafffa'; ctx.font = '700 19px Georgia, serif';
  ctx.fillText(button, 422, by + 32); ctx.textAlign = 'left';
  state.buttons.push({ id: 'primary', x: bx, y: by, w: 300, h: 50 });
};
LL.renderGame = function (ctx, state, now) {
  ctx.fillStyle = '#070a18'; ctx.fillRect(0, 0, 1280, 800);
  LL.drawMaze(ctx, state, now);
  LL.drawSurveyPanel(ctx, state);
  LL.drawTopBar(ctx, state);
  LL.drawBottomBar(ctx, state);
  LL.drawPanel(ctx, state);
};
