// Fog-of-war: the lantern lights a radius, walls dim what hides behind them,
// and every cell ever lit is inked onto the parchment survey map for good.
'use strict';
var LL = window.LL || (window.LL = {});

// Line of sight by sampling the segment between cell centres: crossing a
// standing wall dims the cell instead of hiding it outright, so corridor
// mouths glow before you commit to them.
LL.litAmount = function (maze, from, to, radius) {
  var dx = to.x - from.x, dy = to.y - from.y;
  var dist = Math.sqrt(dx * dx + dy * dy);
  if (dist > radius + 0.6) return 0;
  var base = Math.max(0, 1 - dist / (radius + 0.6));
  if (dist < 0.01) return 1;
  var steps = Math.ceil(dist * 4), crossed = 0, px = from.x, py = from.y;
  for (var i = 1; i <= steps; i++) {
    var cx = Math.round(from.x + dx * i / steps);
    var cy = Math.round(from.y + dy * i / steps);
    if (cx === px && cy === py) continue;
    if (Math.abs(cx - px) + Math.abs(cy - py) === 1) {
      var dir = cx > px ? 1 : cx < px ? 3 : cy > py ? 2 : 0;
      if (maze.cells[py][px].walls[dir]) crossed++;
    }
    px = cx; py = cy;
  }
  return base * Math.pow(0.42, crossed);
};

LL.refreshFog = function (state) {
  var maze = state.maze, r = state.lanternRadius;
  state.lit = {};
  var x0 = Math.max(0, Math.floor(state.player.x - r - 1));
  var x1 = Math.min(maze.w - 1, Math.ceil(state.player.x + r + 1));
  var y0 = Math.max(0, Math.floor(state.player.y - r - 1));
  var y1 = Math.min(maze.h - 1, Math.ceil(state.player.y + r + 1));
  for (var y = y0; y <= y1; y++) for (var x = x0; x <= x1; x++) {
    var amt = LL.litAmount(maze, state.player, { x: x, y: y }, r);
    if (amt > 0.04) {
      state.lit[LL.key(x, y)] = amt;
      if (!state.mapped[LL.key(x, y)]) {
        state.mapped[LL.key(x, y)] = 1;
        state.mappedCount++;
      }
    }
  }
  if (state.lit[LL.key(maze.exit.x, maze.exit.y)] > 0.12 && !state.exitSeen) {
    state.exitSeen = true;
    LL.logEvent(state, 'Exit door sighted — starred on your map.');
  }
};
LL.exploredPct = function (state) {
  return Math.round(100 * state.mappedCount / (state.maze.w * state.maze.h));
};
// A flare floods a wide circle straight onto the map: stock traded for route.
LL.flareReveal = function (state, radius) {
  var maze = state.maze, added = 0;
  for (var y = 0; y < maze.h; y++) for (var x = 0; x < maze.w; x++) {
    var dx = x - state.player.x, dy = y - state.player.y;
    if (dx * dx + dy * dy <= radius * radius && !state.mapped[LL.key(x, y)]) {
      state.mapped[LL.key(x, y)] = 1; state.mappedCount++; added++;
    }
  }
  if (!state.exitSeen && state.mapped[LL.key(maze.exit.x, maze.exit.y)]) state.exitSeen = true;
  return added;
};
LL.compassToExit = function (state) {
  var maze = state.maze;
  var blocked = { __gatesShut: true };
  var path = LL.bfsPath(maze, state.player, maze.exit, blocked) ||
             LL.bfsPath(maze, state.player, maze.exit, null);
  var paces = path ? path.length - 1 : Math.abs(maze.exit.x - state.player.x) + Math.abs(maze.exit.y - state.player.y);
  var dx = maze.exit.x - state.player.x, dy = maze.exit.y - state.player.y;
  var arrows = ['→', '↘', '↓', '↙', '←', '↖', '↑', '↗'];
  var idx = ((Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) % 8) + 8) % 8;
  return { arrow: arrows[idx], paces: paces };
};
