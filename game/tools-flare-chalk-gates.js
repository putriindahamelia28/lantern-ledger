// Tools that change the route: flare (see further), chalk (mark a branch),
// gate keys (open the short way) and click-to-walk over surveyed cells.
'use strict';
var LL = window.LL || (window.LL = {});

LL.useFlare = function (state) {
  if (state.flares <= 0 || state.phase !== 'play') return false;
  state.flares--;
  state.flareFx = 1;
  var added = LL.flareReveal(state, 7);
  LL.logEvent(state, 'Flare lit ' + added + ' new cells on the map.');
  LL.playSound(state, 'flare');
  return true;
};
LL.useChalk = function (state, at) {
  if (state.chalk <= 0 || state.phase !== 'play') return false;
  var k = LL.key(at.x, at.y);
  if (state.chalkMarks[k]) return false;
  state.chalkMarks[k] = 1; state.chalk--;
  LL.logEvent(state, 'Chalk arrow down. ' + state.chalk + ' sticks left.');
  LL.playSound(state, 'chalk');
  return true;
};
// Click-to-walk only trusts cells already inked on the survey map, and a
// shut gate blocks the path until its key turns — same prices per pace.
LL.planWalk = function (state, target) {
  if (!state.mapped[LL.key(target.x, target.y)]) return null;
  var blocked = { __gatesShut: true };
  var path = LL.bfsPath(state.maze, state.player, target, blocked);
  return path && path.length > 1 ? path.slice(1) : null;
};
LL.tryOpenGate = function (state, from, to) {
  var gate = LL.gateBetween(state.maze, from, to);
  if (!gate || gate.open) return true;
  if (state.keysHeld > 0) {
    state.keysHeld--; gate.open = true;
    LL.logEvent(state, 'Key turns — the locked gate grinds open.');
    LL.playSound(state, 'gate');
    return true;
  }
  LL.logEvent(state, 'Locked gate. Its key hides in a side branch.');
  LL.playSound(state, 'bump');
  state.bumpFx = 1;
  return false;
};
LL.collectAt = function (state) {
  var p = state.player, maze = state.maze;
  maze.keys.forEach(function (k) {
    if (!k.taken && k.x === p.x && k.y === p.y) {
      k.taken = true; state.keysHeld++;
      LL.logEvent(state, 'Gate key found — the short way can open.');
      LL.playSound(state, 'key');
    }
  });
  maze.flasks.forEach(function (f) {
    if (!f.taken && f.x === p.x && f.y === p.y) {
      f.taken = true; state.oil += LL.OIL.flask;
      LL.logEvent(state, 'Oil flask: +' + LL.OIL.flask + ' oil. The dead end paid.');
      LL.playSound(state, 'flask');
    }
  });
};
LL.isDeadEnd = function (maze, p) {
  if (p.x === maze.start.x && p.y === maze.start.y) return false;
  if (p.x === maze.exit.x && p.y === maze.exit.y) return false;
  return maze.cells[p.y][p.x].walls.filter(function (w) { return !w; }).length === 1;
};
