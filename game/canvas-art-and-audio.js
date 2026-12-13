// All art is canvas primitives and all sound is Web Audio synthesis:
// indigo stone, amber lantern light, and a teal exit that cannot be missed.
'use strict';
var LL = window.LL || (window.LL = {});
LL.PALETTE = {
  ink: '#0a0e22', stone: '#3d4a7a', stoneTop: '#5a6ca8', stoneSide: '#232c52',
  floor: '#2a2340', floorLit: '#57452c', parchment: '#e8d5a8', parchmentDark: '#c9ab6d',
  amber: '#ffb347', amberHot: '#ffd98a', teal: '#2ee6c8', tealDark: '#0d7a68',
  gold: '#ffcf4d', chalk: '#f4f1e6', red: '#e4573d', cream: '#f6ecd4'
};

LL.roundRect = function (ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
};
// One maze cell: warm floor, bevelled stone walls, darker with distance.
LL.drawCell = function (ctx, state, cx, cy, px, py, size, lit) {
  var maze = state.maze, cell = maze.cells[cy][cx];
  var mapped = state.mapped[LL.key(cx, cy)];
  if (!mapped && lit <= 0) { ctx.fillStyle = '#05071a'; ctx.fillRect(px, py, size, size); return; }
  var glow = Math.max(lit, mapped ? 0.16 : 0);
  ctx.fillStyle = glow > 0.45 ? '#7d6238' : glow > 0.2 ? '#54432f' : '#38304f';
  ctx.fillRect(px, py, size, size);
  // Stone speckle so corridors feel quarried, not tiled.
  var hsh = (cx * 73 + cy * 149) % 5;
  ctx.fillStyle = 'rgba(255,220,160,' + (0.05 + glow * 0.08) + ')';
  ctx.fillRect(px + 3 + hsh * 3, py + 4 + hsh * 2, 3, 2);
  var t = Math.max(3, size * 0.16);
  ctx.fillStyle = glow > 0.4 ? '#7d92d6' : glow > 0.15 ? '#5a6ca8' : '#46538c';
  if (cell.walls[0]) ctx.fillRect(px, py, size, t);
  if (cell.walls[2]) ctx.fillRect(px, py + size - t, size, t);
  if (cell.walls[3]) ctx.fillRect(px, py, t, size);
  if (cell.walls[1]) ctx.fillRect(px + size - t, py, t, size);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  if (cell.walls[0]) ctx.fillRect(px, py + t, size, 2);
  if (cell.walls[3]) ctx.fillRect(px + t, py, 2, size);
};
LL.drawExitDoor = function (ctx, px, py, size, pulse) {
  var w = size * 0.72, h = size * 0.92, x = px + (size - w) / 2, y = py + size - h;
  var grad = ctx.createRadialGradient(px + size / 2, py + size / 2, 2, px + size / 2, py + size / 2, size * 1.5);
  grad.addColorStop(0, 'rgba(46,230,200,' + (0.5 + pulse * 0.2) + ')');
  grad.addColorStop(1, 'rgba(46,230,200,0)');
  ctx.fillStyle = grad; ctx.fillRect(px - size, py - size, size * 3, size * 3);
  ctx.fillStyle = LL.PALETTE.tealDark;
  ctx.beginPath(); ctx.moveTo(x, y + h); ctx.lineTo(x, y + w / 2);
  ctx.arc(x + w / 2, y + w / 2, w / 2, Math.PI, 0); ctx.lineTo(x + w, y + h); ctx.closePath(); ctx.fill();
  ctx.fillStyle = LL.PALETTE.teal;
  var iw = w * 0.68, ix = px + (size - iw) / 2;
  ctx.beginPath(); ctx.moveTo(ix, y + h); ctx.lineTo(ix, y + w / 2);
  ctx.arc(ix + iw / 2, y + w / 2, iw / 2, Math.PI, 0); ctx.lineTo(ix + iw, y + h); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#063f35'; ctx.beginPath();
  ctx.arc(px + size / 2 + iw * 0.24, py + size * 0.58, Math.max(2, size * 0.06), 0, 7); ctx.fill();
};
LL.drawCartographer = function (ctx, px, py, size, bob, facing) {
  var cx = px + size / 2, cy = py + size / 2 + bob;
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath(); ctx.ellipse(cx, py + size * 0.86, size * 0.3, size * 0.1, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#7a3b2e'; // coat
  LL.roundRect(ctx, cx - size * 0.2, cy - size * 0.05, size * 0.4, size * 0.42, size * 0.12); ctx.fill();
  ctx.fillStyle = '#e8b98a'; // face
  ctx.beginPath(); ctx.arc(cx, cy - size * 0.2, size * 0.17, 0, 7); ctx.fill();
  ctx.fillStyle = '#2e4a3a'; // surveyor hat
  ctx.beginPath(); ctx.ellipse(cx, cy - size * 0.32, size * 0.3, size * 0.1, 0, 0, 7); ctx.fill();
  LL.roundRect(ctx, cx - size * 0.17, cy - size * 0.52, size * 0.34, size * 0.22, 3); ctx.fill();
  var lx = cx + facing * size * 0.34, ly = cy + size * 0.12; // lantern
  var grad = ctx.createRadialGradient(lx, ly, 1, lx, ly, size * 0.75);
  grad.addColorStop(0, 'rgba(255,217,138,0.95)'); grad.addColorStop(1, 'rgba(255,179,71,0)');
  ctx.fillStyle = grad; ctx.beginPath(); ctx.arc(lx, ly, size * 0.75, 0, 7); ctx.fill();
  ctx.fillStyle = '#3a2c14'; LL.roundRect(ctx, lx - size * 0.1, ly - size * 0.14, size * 0.2, size * 0.28, 3); ctx.fill();
  ctx.fillStyle = LL.PALETTE.amberHot;
  ctx.beginPath(); ctx.arc(lx, ly, size * 0.07, 0, 7); ctx.fill();
};
LL.drawKeyIcon = function (ctx, cx, cy, r) {
  ctx.strokeStyle = LL.PALETTE.gold; ctx.lineWidth = Math.max(2, r * 0.32);
  ctx.beginPath(); ctx.arc(cx - r * 0.45, cy, r * 0.5, 0, 7); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + r * 1.1, cy);
  ctx.moveTo(cx + r * 0.8, cy); ctx.lineTo(cx + r * 0.8, cy + r * 0.55);
  ctx.moveTo(cx + r * 1.1, cy); ctx.lineTo(cx + r * 1.1, cy + r * 0.7); ctx.stroke();
};
LL.drawFlaskIcon = function (ctx, cx, cy, r) {
  ctx.fillStyle = '#8a5a1e';
  LL.roundRect(ctx, cx - r * 0.55, cy - r * 0.4, r * 1.1, r * 1.25, r * 0.4); ctx.fill();
  ctx.fillStyle = LL.PALETTE.amber;
  LL.roundRect(ctx, cx - r * 0.4, cy - r * 0.05, r * 0.8, r * 0.72, r * 0.3); ctx.fill();
  ctx.fillStyle = '#5a3c12'; ctx.fillRect(cx - r * 0.22, cy - r * 0.85, r * 0.44, r * 0.5);
};

// --- Synthesised sound: short envelopes, no assets, mute with M. ---
LL.ensureAudio = function (state) {
  if (state.audio || state.muted) return state.audio;
  try {
    var AC = window.AudioContext || window.webkitAudioContext;
    if (AC) { state.audio = new AC(); state.master = state.audio.createGain();
      state.master.gain.value = 0.5; state.master.connect(state.audio.destination); }
  } catch (e) { state.audio = null; }
  return state.audio;
};
LL.tone = function (state, freq, dur, type, vol, slideTo) {
  var ac = LL.ensureAudio(state); if (!ac || state.muted) return;
  if (ac.state === 'suspended') ac.resume();
  var osc = ac.createOscillator(), gain = ac.createGain(), t = ac.currentTime;
  osc.type = type || 'sine'; osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  gain.gain.setValueAtTime(vol || 0.15, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain); gain.connect(state.master); osc.start(t); osc.stop(t + dur + 0.02);
};
LL.playSound = function (state, name) {
  if (state.muted) return;
  if (name === 'step') LL.tone(state, state.stepAlt ? 210 : 180, 0.07, 'triangle', 0.05);
  else if (name === 'bump') LL.tone(state, 82, 0.16, 'square', 0.08, 55);
  else if (name === 'deadend') { LL.tone(state, 146, 0.3, 'sine', 0.14, 98); }
  else if (name === 'key') { LL.tone(state, 1318, 0.18, 'sine', 0.12); setTimeout(function(){LL.tone(state,1760,0.22,'sine',0.1);},70); }
  else if (name === 'gate') LL.tone(state, 196, 0.45, 'sawtooth', 0.05, 392);
  else if (name === 'flask') LL.tone(state, 660, 0.2, 'sine', 0.1, 990);
  else if (name === 'flare') LL.tone(state, 440, 0.5, 'sine', 0.1, 1320);
  else if (name === 'chalk') LL.tone(state, 880, 0.06, 'square', 0.04);
  else if (name === 'finish') [523, 659, 784, 1046].forEach(function (f, i) {
    setTimeout(function () { LL.tone(state, f, 0.5, 'triangle', 0.14); }, i * 110); });
  else if (name === 'dark') LL.tone(state, 392, 0.8, 'sine', 0.14, 98);
};
