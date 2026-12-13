// Main loop and input: grid steps with a short slide, held keys repeat,
// click-to-walk queues surveyed cells, and ?shot= stages screenshot frames.
'use strict';
var LL = window.LL || (window.LL = {});

LL.newRun = function (seed) {
  return { seed: seed, depth: 0, totalScore: 0, bestDepth: 0, muted: false,
           audio: null, master: null, buttons: [], hoverCell: null };
};
LL.startDepth = function (state, depth, keepMap) {
  var oldMapped = keepMap && state.mapped ? state.mapped : null;
  var oldDead = keepMap && state.deadChalk ? state.deadChalk : {};
  state.depth = depth;
  state.maze = LL.generateMaze(depth, state.seed + depth * 131);
  state.player = { x: state.maze.start.x, y: state.maze.start.y };
  state.renderX = state.player.x; state.renderY = state.player.y;
  state.facing = 1; state.phase = 'play'; state.started = false;
  state.elapsed = 0; state.moves = 0; state.backtracks = 0; state.deadEnds = 0;
  state.oilMax = LL.startingOil(state.maze); state.oil = state.oilMax;
  state.lanternRadius = state.maze.cfg.radius;
  state.flares = 2 + Math.floor(depth / 3); state.chalk = 5;
  state.keysHeld = 0; state.exitSeen = false;
  state.mapped = oldMapped || {}; state.mappedCount = Object.keys(state.mapped).length;
  state.deadChalk = oldDead; state.chalkMarks = {};
  state.visited = {}; state.visited[LL.key(0, 0)] = 1;
  state.trail = [{ x: 0, y: 0 }]; state.log = [];
  state.queue = []; state.walkPath = []; state.held = {};
  state.flareFx = 0; state.bumpFx = 0; state.moving = false; state.stepAlt = false;
  state.lastScore = null; state.stepTimer = 0;
  LL.logEvent(state, 'Depth ' + (depth + 1) + ': ' + state.maze.cfg.note);
  LL.refreshFog(state);
  return state;
};
LL.stepTo = function (state, to, silent) {
  var from = state.player;
  if (Math.abs(to.x - from.x) + Math.abs(to.y - from.y) !== 1) return false;
  if (!LL.tryOpenGate(state, from, to)) return false;
  var revisiting = !!state.visited[LL.key(to.x, to.y)];
  state.player = { x: to.x, y: to.y };
  state.facing = to.x > from.x ? 1 : to.x < from.x ? -1 : state.facing;
  state.moves++; state.started = true;
  if (revisiting) state.backtracks++;
  state.visited[LL.key(to.x, to.y)] = 1;
  state.trail.push({ x: to.x, y: to.y });
  if (state.trail.length > 900) state.trail.shift();
  LL.burnForStep(state, revisiting);
  state.stepAlt = !state.stepAlt;
  if (!silent) LL.playSound(state, 'step');
  LL.collectAt(state);
  if (LL.isDeadEnd(state.maze, to) && !state.deadChalk[LL.key(to.x, to.y)]) {
    state.deadChalk[LL.key(to.x, to.y)] = 1; state.deadEnds++;
    LL.logEvent(state, 'Dead end — chalked it. Oil −' + (LL.OIL.perPace + LL.OIL.backtrackExtra).toFixed(1) + ' to back out.');
    if (!silent) LL.playSound(state, 'deadend');
  } else if (revisiting && state.moves % 9 === 0) {
    LL.logEvent(state, 'Backtracking over your own ink. Oil burns faster here.');
  }
  LL.refreshFog(state);
  if (to.x === state.maze.exit.x && to.y === state.maze.exit.y) LL.finishDepth(state);
  else if (state.oil <= 0) {
    state.phase = 'dark'; state.walkPath = []; state.queue = [];
    LL.logEvent(state, 'The lantern died. The map remembers the way.');
    if (!silent) LL.playSound(state, 'dark');
  }
  return true;
};
LL.finishDepth = function (state) {
  state.lastScore = LL.scoreDepth(state);
  state.totalScore += state.lastScore.total;
  if (!state.bestDepth || state.elapsed < state.bestDepth) state.bestDepth = state.elapsed;
  state.phase = state.depth >= 7 ? 'win' : 'finish';
  state.walkPath = []; state.queue = [];
  LL.logEvent(state, 'Exit reached in ' + state.moves + ' moves. Depth surveyed.');
  LL.playSound(state, 'finish');
};
LL.tryMove = function (state, dirIndex) {
  if (state.phase !== 'play') return;
  var d = LL.DIRS[dirIndex], p = state.player;
  if (state.maze.cells[p.y][p.x].walls[dirIndex]) {
    state.bumpFx = 1; LL.playSound(state, 'bump');
    LL.logEvent(state, 'Stone. The lantern shows no way through there.');
    return;
  }
  LL.stepTo(state, { x: p.x + d.dx, y: p.y + d.dy });
};
LL.primaryAction = function (state) {
  if (state.phase === 'finish') LL.startDepth(state, state.depth + 1, false);
  else if (state.phase === 'win') { var s = LL.newRun(state.seed + 977); Object.assign(state, s); LL.startDepth(state, 0, false); }
  else if (state.phase === 'dark') LL.startDepth(state, state.depth, true);
  else if (state.phase === 'pause') state.phase = 'play';
};
LL.update = function (state, dt) {
  if (state.flareFx > 0) state.flareFx = Math.max(0, state.flareFx - dt * 0.65);
  if (state.bumpFx > 0) state.bumpFx = Math.max(0, state.bumpFx - dt * 5);
  // Slide the sprite toward the logical cell.
  var k = Math.min(1, dt * 14);
  state.renderX += (state.player.x - state.renderX) * k;
  state.renderY += (state.player.y - state.renderY) * k;
  state.moving = Math.abs(state.player.x - state.renderX) + Math.abs(state.player.y - state.renderY) > 0.03;
  if (state.phase !== 'play') return;
  if (state.started) {
    state.elapsed += dt;
    state.oil = Math.max(0, state.oil - LL.OIL.perSecond * dt);
    if (state.oil <= 0 && !(state.player.x === state.maze.exit.x && state.player.y === state.maze.exit.y)) {
      state.phase = 'dark'; LL.playSound(state, 'dark');
    }
  }
  state.lanternRadius = state.maze.cfg.radius * (state.oil < state.oilMax * 0.25 ? 0.78 : 1);
  state.stepTimer -= dt;
  if (state.stepTimer > 0) return;
  var fast = state.held.Shift;
  state.stepTimer = fast ? 0.065 : 0.115;
  if (state.walkPath.length) { LL.stepTo(state, state.walkPath.shift()); return; }
  var dirs = [0, 1, 2, 3].filter(function (i) { return state.held['dir' + i]; });
  if (state.queue.length) LL.tryMove(state, state.queue.shift());
  else if (dirs.length) LL.tryMove(state, dirs[dirs.length - 1]);
};

// --- Deterministic staging for screenshots (real renders, set-up state). ---
LL.walkSolution = function (state, fraction, detours) {
  var sol = state.maze.solution, upto = Math.max(2, Math.floor(sol.length * fraction));
  for (var i = 1; i < upto; i++) {
    if (!LL.stepTo(state, sol[i], true)) break;
    if (detours && (i === Math.floor(upto / 3) || i === Math.floor(upto * 2 / 3))) {
      // A real wrong turn: walk to the nearest unvisited dead end and back.
      var here = { x: state.player.x, y: state.player.y }, best = null;
      for (var y = 0; y < state.maze.h; y++) for (var x = 0; x < state.maze.w; x++) {
        if (!LL.isDeadEnd(state.maze, { x: x, y: y }) || state.visited[LL.key(x, y)]) continue;
        var path = LL.bfsPath(state.maze, here, { x: x, y: y }, null);
        if (path && path.length > 2 && path.length <= 6 && (!best || path.length < best.length)) best = path;
      }
      if (best) {
        for (var j = 1; j < best.length; j++) LL.stepTo(state, best[j], true);
        for (var k = best.length - 2; k >= 0; k--) LL.stepTo(state, best[k], true);
      }
    }
  }
  state.renderX = state.player.x; state.renderY = state.player.y;
};
LL.stageShot = function (state, shot) {
  if (shot === 'cover') {
    LL.startDepth(state, 2, false); state.keysHeld = 1;
    LL.walkSolution(state, 0.88, true);
    state.elapsed = 107.2; state.oil = Math.round(state.oilMax * 0.58);
    state.exitSeen = true;
    state.log = ['Dead end — chalked it. Oil −1.4 to back out.',
                 'Key turned — the locked gate ground open.',
                 'Exit door in lantern light. Almost surveyed.'];
  } else if (shot === 'flare') {
    LL.startDepth(state, 2, false); LL.walkSolution(state, 0.42, true);
    state.elapsed = 74.6; state.oil = Math.round(state.oilMax * 0.71);
    state.flares = 1; state.flareFx = 0.95;
    var added = LL.flareReveal(state, 7);
    state.log = ['Flare lit ' + added + ' new cells on the map.',
                 'Locked gate ahead — its key hides sideways.',
                 'Backtracking over your own ink burns oil.'];
  } else if (shot === 'finish') {
    LL.startDepth(state, 2, false); state.keysHeld = 1;
    state.totalScore = 2140;
    LL.walkSolution(state, 1.0, true);
    state.elapsed = 132.4; state.oil = Math.round(state.oilMax * 0.44);
    for (var y = 0; y < state.maze.h; y++) for (var x = 0; x < state.maze.w; x++)
      if (!state.mapped[LL.key(x, y)]) { state.mapped[LL.key(x, y)] = 1; state.mappedCount++; }
    state.exitSeen = true;
    state.lastScore = LL.scoreDepth(state);
    state.totalScore = 2140 + state.lastScore.total;
    state.phase = 'finish';
    state.log = ['Exit reached. Depth surveyed.', 'Map inked 100% — every corridor known.'];
  } else if (shot === 'deep') {
    LL.startDepth(state, 6, false); state.keysHeld = 2;
    LL.walkSolution(state, 0.8, true);
    state.elapsed = 286.8; state.oil = Math.round(state.oilMax * 0.16);
    state.log = ['Oil low — the lantern radius is shrinking.',
                 'Two gates down here. Keys first, pride later.',
                 'Dead end — chalked it.'];
    LL.flareReveal(state, 6);
  }
  LL.refreshFog(state);
  state.renderX = state.player.x; state.renderY = state.player.y;
};

LL.boot = function () {
  var params = new URLSearchParams(window.location.search);
  var seed = parseInt(params.get('seed') || '1207', 10) || 1207;
  var state = LL.newRun(seed);
  LL.startDepth(state, 0, false);
  if (params.get('shot')) LL.stageShot(state, params.get('shot'));
  window.__lanternLedger = state;
  var canvas = document.getElementById('game'), ctx = canvas.getContext('2d');
  function fit() {
    var scale = Math.min(window.innerWidth / 1280, window.innerHeight / 800);
    canvas.style.width = Math.floor(1280 * scale) + 'px';
    canvas.style.height = Math.floor(800 * scale) + 'px';
  }
  window.addEventListener('resize', fit); fit();
  var KEYMAP = { ArrowUp: 0, KeyW: 0, ArrowRight: 1, KeyD: 1, ArrowDown: 2, KeyS: 2, ArrowLeft: 3, KeyA: 3 };
  window.addEventListener('keydown', function (ev) {
    LL.ensureAudio(state);
    if (ev.code in KEYMAP) {
      ev.preventDefault();
      if (!state.held['dir' + KEYMAP[ev.code]]) { state.queue.push(KEYMAP[ev.code]); state.stepTimer = 0; }
      state.held['dir' + KEYMAP[ev.code]] = true;
    } else if (ev.code === 'ShiftLeft' || ev.code === 'ShiftRight') state.held.Shift = true;
    else if (ev.code === 'Space') { ev.preventDefault(); LL.useFlare(state); }
    else if (ev.code === 'KeyC') LL.useChalk(state, state.player);
    else if (ev.code === 'KeyP' || ev.code === 'Escape') {
      if (state.phase === 'play') state.phase = 'pause';
      else if (state.phase === 'pause') state.phase = 'play';
    } else if (ev.code === 'KeyR') LL.startDepth(state, state.depth, false);
    else if (ev.code === 'KeyM') state.muted = !state.muted;
    else if (ev.code === 'Enter') LL.primaryAction(state);
  });
  window.addEventListener('keyup', function (ev) {
    if (ev.code in KEYMAP) state.held['dir' + KEYMAP[ev.code]] = false;
    if (ev.code === 'ShiftLeft' || ev.code === 'ShiftRight') state.held.Shift = false;
  });
  function canvasPos(ev) {
    var r = canvas.getBoundingClientRect();
    return { x: (ev.clientX - r.left) * 1280 / r.width, y: (ev.clientY - r.top) * 800 / r.height };
  }
  canvas.addEventListener('pointermove', function (ev) {
    var p = canvasPos(ev), o = LL.mazeOrigin(state);
    var cx = Math.floor((p.x - o.x) / o.s), cy = Math.floor((p.y - o.y) / o.s);
    state.hoverCell = (cx >= 0 && cy >= 0 && cx < state.maze.w && cy < state.maze.h) ? { x: cx, y: cy } : null;
  });
  canvas.addEventListener('pointerdown', function (ev) {
    LL.ensureAudio(state);
    var p = canvasPos(ev);
    for (var i = 0; i < state.buttons.length; i++) {
      var b = state.buttons[i];
      if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) {
        if (b.id === 'flare') LL.useFlare(state);
        else if (b.id === 'chalk') LL.useChalk(state, state.player);
        else if (b.id === 'pause') state.phase = state.phase === 'pause' ? 'play' : 'pause';
        else if (b.id === 'restart') LL.startDepth(state, state.depth, false);
        else if (b.id === 'primary') LL.primaryAction(state);
        return;
      }
    }
    var o = LL.mazeOrigin(state);
    var cx = Math.floor((p.x - o.x) / o.s), cy = Math.floor((p.y - o.y) / o.s);
    if (cx >= 0 && cy >= 0 && cx < state.maze.w && cy < state.maze.h && state.phase === 'play') {
      var path = LL.planWalk(state, { x: cx, y: cy });
      if (path) { state.walkPath = path; state.stepTimer = 0;
        LL.logEvent(state, 'Walking your own ink: ' + path.length + ' paces.'); }
      else LL.logEvent(state, 'Unsurveyed dark — walk nearer or burn a flare.');
    }
  });
  document.addEventListener('visibilitychange', function () {
    if (document.hidden && state.phase === 'play' && state.started) state.phase = 'pause';
  });
  var last = performance.now();
  function frame(now) {
    var dt = Math.min(0.05, (now - last) / 1000); last = now;
    LL.update(state, dt);
    LL.renderGame(ctx, state, now);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
};
if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', LL.boot);
  else LL.boot();
}
