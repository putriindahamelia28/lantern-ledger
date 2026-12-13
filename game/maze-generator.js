// Lantern Ledger — seeded maze generation, braiding, placement and BFS par.
// A maze is a grid of cells; each cell knows which of its four walls stand.
// The exit is the farthest reachable cell from the start, so par is earned.
'use strict';
var LL = window.LL || (window.LL = {});

LL.DEPTHS = [
  { name: 'The Shallow Stacks',    w: 15, h: 11, braid: 0.04, radius: 4.2, gates: 0, flasks: 2, note: 'Learn the lantern. Wrong turns burn oil.' },
  { name: 'Gallery of Wrong Turns',w: 17, h: 12, braid: 0.08, radius: 4.0, gates: 0, flasks: 2, note: 'More dead ends. Chalk them and move on.' },
  { name: 'The Sunken Index',      w: 19, h: 13, braid: 0.12, radius: 3.8, gates: 1, flasks: 2, note: 'A locked gate cuts the short way. Find its key.' },
  { name: 'The Inkwell',           w: 21, h: 14, braid: 0.16, radius: 3.6, gates: 1, flasks: 3, note: 'Loops appear: two routes, one cheaper in oil.' },
  { name: 'Stacks of the Drowned', w: 23, h: 15, braid: 0.18, radius: 3.4, gates: 1, flasks: 3, note: 'Lantern radius shrinks. Flares earn their keep.' },
  { name: 'The Misfiled Vault',    w: 25, h: 17, braid: 0.20, radius: 3.2, gates: 2, flasks: 3, note: 'Two gates. Keys hide in side branches.' },
  { name: 'Where Maps Give Up',    w: 27, h: 18, braid: 0.22, radius: 3.0, gates: 2, flasks: 4, note: 'Deep dark. Trust the survey map you inked.' },
  { name: 'The Last Ledger',       w: 29, h: 19, braid: 0.24, radius: 2.8, gates: 2, flasks: 4, note: 'The final survey. Every pace is priced.' }
];
LL.DIRS = [ { dx: 0, dy: -1, wall: 0, opp: 2 }, { dx: 1, dy: 0, wall: 1, opp: 3 },
            { dx: 0, dy: 1, wall: 2, opp: 0 }, { dx: -1, dy: 0, wall: 3, opp: 1 } ];

LL.makeRng = function (seed) {
  var s = (seed >>> 0) || 1;
  return function () {
    s ^= s << 13; s ^= s >>> 17; s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
};
LL.key = function (x, y) { return x + ',' + y; };

LL.generateMaze = function (depthIndex, seed) {
  var cfg = LL.DEPTHS[depthIndex], W = cfg.w, H = cfg.h;
  var rng = LL.makeRng(seed * 2654435761 + depthIndex * 97 + 11);
  var cells = [], x, y, i;
  for (y = 0; y < H; y++) { cells.push([]); for (x = 0; x < W; x++)
    cells[y].push({ x: x, y: y, walls: [true, true, true, true], seen: false }); }
  // Growing-tree carve: a mix of newest-cell and random-cell picks keeps
  // corridors winding without the long straight runs of pure backtracking.
  var stack = [cells[0][0]]; cells[0][0].seen = true;
  while (stack.length) {
    var pick = rng() < 0.72 ? stack.length - 1 : (rng() * stack.length) | 0;
    var cur = stack[pick], opts = [];
    for (i = 0; i < 4; i++) {
      var d = LL.DIRS[i], nx = cur.x + d.dx, ny = cur.y + d.dy;
      if (nx >= 0 && ny >= 0 && nx < W && ny < H && !cells[ny][nx].seen) opts.push(i);
    }
    if (!opts.length) { stack.splice(pick, 1); continue; }
    var di = opts[(rng() * opts.length) | 0], dd = LL.DIRS[di];
    var nxt = cells[cur.y + dd.dy][cur.x + dd.dx];
    cur.walls[dd.wall] = false; nxt.walls[dd.opp] = false; nxt.seen = true;
    stack.push(nxt);
  }
  // Braiding: knock out extra walls at dead ends so later depths loop.
  var deadEnds = [];
  for (y = 0; y < H; y++) for (x = 0; x < W; x++) {
    var open = cells[y][x].walls.filter(function (w) { return !w; }).length;
    if (open === 1 && !(x === 0 && y === 0)) deadEnds.push(cells[y][x]);
  }
  deadEnds.forEach(function (c) {
    if (rng() > cfg.braid * 3) return;
    var closed = [];
    for (var j = 0; j < 4; j++) {
      var d2 = LL.DIRS[j], ax = c.x + d2.dx, ay = c.y + d2.dy;
      if (c.walls[d2.wall] && ax >= 0 && ay >= 0 && ax < W && ay < H) closed.push(j);
    }
    if (!closed.length) return;
    var k = closed[(rng() * closed.length) | 0], dk = LL.DIRS[k];
    c.walls[dk.wall] = false; cells[c.y + dk.dy][c.x + dk.dx].walls[dk.opp] = false;
  });
  var maze = { w: W, h: H, cells: cells, cfg: cfg, seed: seed,
               start: { x: 0, y: 0 }, gates: [], keys: [], flasks: [] };
  var dist = LL.bfsDistances(maze, maze.start, null);
  var far = maze.start, farD = -1;
  for (y = 0; y < H; y++) for (x = 0; x < W; x++)
    if (dist[y][x] > farD) { farD = dist[y][x]; far = { x: x, y: y }; }
  maze.exit = far; maze.par = farD;
  maze.solution = LL.bfsPath(maze, maze.start, maze.exit, null);
  LL.placeGatesKeysFlasks(maze, rng, dist);
  return maze;
};

// Gates sit ON the solution path (a locked shortcut door across a corridor);
// each key waits in a side branch reachable without passing its own gate.
LL.placeGatesKeysFlasks = function (maze, rng, distFromStart) {
  var cfg = maze.cfg, sol = maze.solution, used = {};
  used[LL.key(maze.start.x, maze.start.y)] = 1;
  used[LL.key(maze.exit.x, maze.exit.y)] = 1;
  var onSol = {}; sol.forEach(function (p) { onSol[LL.key(p.x, p.y)] = 1; });
  for (var g = 0; g < cfg.gates; g++) {
    var at = Math.floor(sol.length * (g === 0 ? 0.55 : 0.8));
    var a = sol[at], b = sol[at + 1];
    if (!a || !b) continue;
    var gate = { ax: a.x, ay: a.y, bx: b.x, by: b.y, open: false, id: g };
    maze.gates.push(gate);
    // Key: farthest off-solution cell reachable with this gate still shut.
    var blocked = {}; blocked[LL.edgeKey(a, b)] = 1;
    var reach = LL.bfsDistances(maze, maze.start, blocked);
    var best = null, bestScore = -1;
    for (var y = 0; y < maze.h; y++) for (var x = 0; x < maze.w; x++) {
      var k = LL.key(x, y);
      if (used[k] || onSol[k] || reach[y][x] < 0) continue;
      var score = reach[y][x] + rng() * 6;
      if (score > bestScore) { bestScore = score; best = { x: x, y: y }; }
    }
    if (best) { maze.keys.push({ x: best.x, y: best.y, gate: g, taken: false }); used[LL.key(best.x, best.y)] = 1; }
    else maze.gates.pop();
  }
  // Oil flasks reward checking a dead end now and then.
  var deads = [];
  for (var yy = 0; yy < maze.h; yy++) for (var xx = 0; xx < maze.w; xx++) {
    var open = maze.cells[yy][xx].walls.filter(function (w) { return !w; }).length;
    if (open === 1 && !used[LL.key(xx, yy)]) deads.push({ x: xx, y: yy, d: distFromStart[yy][xx] });
  }
  deads.sort(function (p, q) { return q.d - p.d; });
  for (var f = 0; f < Math.min(cfg.flasks, deads.length); f++) {
    var spot = deads[Math.floor(f * deads.length / Math.max(1, cfg.flasks))];
    if (spot && !used[LL.key(spot.x, spot.y)]) {
      maze.flasks.push({ x: spot.x, y: spot.y, taken: false });
      used[LL.key(spot.x, spot.y)] = 1;
    }
  }
};
LL.edgeKey = function (a, b) {
  var ka = LL.key(a.x, a.y), kb = LL.key(b.x, b.y);
  return ka < kb ? ka + '|' + kb : kb + '|' + ka;
};
LL.gateBetween = function (maze, a, b) {
  for (var i = 0; i < maze.gates.length; i++) {
    var g = maze.gates[i];
    if ((g.ax === a.x && g.ay === a.y && g.bx === b.x && g.by === b.y) ||
        (g.bx === a.x && g.by === a.y && g.ax === b.x && g.ay === b.y)) return g;
  }
  return null;
};
LL.neighbours = function (maze, p, blockedEdges) {
  var out = [], cell = maze.cells[p.y][p.x];
  for (var i = 0; i < 4; i++) {
    if (cell.walls[i]) continue;
    var d = LL.DIRS[i], q = { x: p.x + d.dx, y: p.y + d.dy };
    if (blockedEdges && blockedEdges[LL.edgeKey(p, q)]) continue;
    var gate = LL.gateBetween(maze, p, q);
    if (gate && !gate.open && blockedEdges && blockedEdges.__gatesShut) continue;
    out.push(q);
  }
  return out;
};
LL.bfsDistances = function (maze, from, blockedEdges) {
  var dist = [], y;
  for (y = 0; y < maze.h; y++) dist.push(new Array(maze.w).fill(-1));
  var queue = [from]; dist[from.y][from.x] = 0;
  while (queue.length) {
    var cur = queue.shift();
    LL.neighbours(maze, cur, blockedEdges).forEach(function (q) {
      if (dist[q.y][q.x] < 0) { dist[q.y][q.x] = dist[cur.y][cur.x] + 1; queue.push(q); }
    });
  }
  return dist;
};
LL.bfsPath = function (maze, from, to, blockedEdges) {
  var prev = {}, seen = {}, queue = [from];
  seen[LL.key(from.x, from.y)] = 1;
  while (queue.length) {
    var cur = queue.shift();
    if (cur.x === to.x && cur.y === to.y) break;
    LL.neighbours(maze, cur, blockedEdges).forEach(function (q) {
      var k = LL.key(q.x, q.y);
      if (!seen[k]) { seen[k] = 1; prev[k] = cur; queue.push(q); }
    });
  }
  if (!seen[LL.key(to.x, to.y)]) return null;
  var path = [to], at = to;
  while (!(at.x === from.x && at.y === from.y)) { at = prev[LL.key(at.x, at.y)]; path.unshift(at); }
  return path;
};
