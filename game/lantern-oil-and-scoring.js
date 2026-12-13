// The ledger itself: oil is the price of every pace, backtracking costs
// extra, and the score at the exit settles time, moves and oil together.
'use strict';
var LL = window.LL || (window.LL = {});

LL.OIL = { start: 100, perPace: 0.55, backtrackExtra: 0.85, perSecond: 0.22, flask: 22 };
LL.startingOil = function (maze) {
  // Sized from par: a clean run finishes with oil to spare, a run that
  // re-walks every corridor in the dark does not.
  return Math.round(Math.max(55, maze.par * 1.02));
};
LL.burnForStep = function (state, revisiting) {
  var cost = LL.OIL.perPace + (revisiting ? LL.OIL.backtrackExtra : 0);
  state.oil = Math.max(0, state.oil - cost);
  return cost;
};
LL.formatTime = function (seconds) {
  var m = Math.floor(seconds / 60), s = seconds - m * 60;
  return (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s.toFixed(1);
};
LL.scoreDepth = function (state) {
  var par = state.maze.par;
  var paceRatio = par / Math.max(1, state.moves);
  var timeBonus = Math.max(0, 600 - state.elapsed * 2);
  var oilBonus = Math.round(state.oil * 6);
  var exploreBonus = LL.exploredPct(state) * 2;
  var total = Math.round(1000 * Math.min(1.25, paceRatio) + timeBonus + oilBonus + exploreBonus);
  return { total: total, paceRatio: paceRatio, timeBonus: Math.round(timeBonus),
           oilBonus: oilBonus, exploreBonus: exploreBonus };
};
LL.gradeForRun = function (totalScore, depthsDone) {
  if (depthsDone < 8) return '—';
  if (totalScore >= 11500) return 'S';
  if (totalScore >= 9500) return 'A';
  if (totalScore >= 7500) return 'B';
  return 'C';
};
LL.logEvent = function (state, text) {
  state.log.unshift(text);
  if (state.log.length > 3) state.log.pop();
};
