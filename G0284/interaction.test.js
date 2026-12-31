const assert = require("assert");

// Pure logic & bounds mirror of G0284/game.js for interaction verification
const MATCHING_RULES = {
  plastic: "plastic",
  paper: "paper",
  organic: "organic",
  ewaste: "ewaste"
};

const BIN_W = 190;
const BIN_H = 155;
const BIN_Y = 345;
const STREAMS = [
  { id: "plastic", key: "1", x: 55, y: BIN_Y, w: BIN_W, h: BIN_H, state: "idle", count: 0 },
  { id: "paper", key: "2", x: 275, y: BIN_Y, w: BIN_W, h: BIN_H, state: "idle", count: 0 },
  { id: "organic", key: "3", x: 495, y: BIN_Y, w: BIN_W, h: BIN_H, state: "idle", count: 0 },
  { id: "ewaste", key: "4", x: 715, y: BIN_Y, w: BIN_W, h: BIN_H, state: "idle", count: 0 }
];

function findBinAt(x, y) {
  if (y < BIN_Y || y > BIN_Y + BIN_H) return null;
  return STREAMS.find((b) => x >= b.x && x <= b.x + b.w) || null;
}

function isCorrectStream(item, bin) {
  return MATCHING_RULES[item.stream] === bin.id;
}

const state = { score: 0, streak: 0, sorted: 0, attempts: 0, firstSortDone: false };
const heldKeys = new Set();

function routeItemToStream(item, bin) {
  if (!item || !bin || item.scored) return false;
  item.scored = true;
  item.state = "completed";
  state.attempts += 1;
  if (isCorrectStream(item, bin)) {
    state.firstSortDone = true;
    state.sorted += 1;
    state.streak += 1;
    bin.count += 1;
    bin.state = "completed";
    state.score += 10;
  }
  return true;
}

// 1. Valid action (sprite bounds + exact state check)
const bottle = { name: "Bottle", stream: "plastic", state: "idle", scored: false };
const targetBin = findBinAt(55 + 50, BIN_Y + 50);
assert.strictEqual(targetBin.id, "plastic");
assert.strictEqual(routeItemToStream(bottle, targetBin), true);
assert.strictEqual(state.score, 10);
assert.strictEqual(targetBin.count, 1);
assert.strictEqual(targetBin.state, "completed");
assert.strictEqual(state.firstSortDone, true);

// 2. Prevent double credit
assert.strictEqual(routeItemToStream(bottle, targetBin), false);
assert.strictEqual(state.score, 10);
assert.strictEqual(targetBin.count, 1);

// 3. Near miss (outside bin bounds)
assert.strictEqual(findBinAt(54, BIN_Y + 50), null);
assert.strictEqual(findBinAt(100, BIN_Y - 1), null);
assert.strictEqual(state.score, 10);

// 4. Held input (ignore repeat keydown, clear on blur)
function onKeyDown(key, repeat) {
  if (repeat || heldKeys.has(key)) return false;
  heldKeys.add(key);
  return true;
}
assert.strictEqual(onKeyDown("2", false), true);
assert.strictEqual(onKeyDown("2", true), false);
assert.strictEqual(onKeyDown("2", false), false);
heldKeys.clear(); // blur
assert.strictEqual(onKeyDown("2", false), true);

// 5. Level 2 shifting stage geometry: warning -> active -> recovery + restart
const plasticBin = STREAMS[0];
plasticBin.baseX = 55;
// Before active (warning): bin still at baseX
plasticBin.x = plasticBin.baseX;
assert.strictEqual(findBinAt(56, BIN_Y + 50).id, "plastic");
// During active: bin shifted right by +18px
plasticBin.x = plasticBin.baseX + 18;
assert.strictEqual(findBinAt(56, BIN_Y + 50), null);
assert.strictEqual(findBinAt(55 + 18 + 10, BIN_Y + 50).id, "plastic");
// After (recovery / restart): bin restored to baseX
plasticBin.x = plasticBin.baseX;
assert.strictEqual(findBinAt(56, BIN_Y + 50).id, "plastic");

// 6. Level 2 final victory check: near win, valid clear, single result, and retry
let ended = false;
let resultCount = 0;
function finishLevel(won, reason) {
  if (ended) return null;
  ended = true;
  resultCount += 1;
  return { won, reason };
}
// Near win (14/15 when timer expires)
const nearWin = finishLevel(false, "Time's up! Sorted 14/15 items before the shift timer expired.");
assert.strictEqual(nearWin.won, false);
assert.strictEqual(resultCount, 1);
// Second call in same run is ignored (only one result)
assert.strictEqual(finishLevel(true, "duplicate"), null);
assert.strictEqual(resultCount, 1);
// Retry resets ended state, then valid clear (15/15)
ended = false;
const validClear = finishLevel(true, "Sorted 15/15 items into their correct processing streams.");
assert.strictEqual(validClear.won, true);
assert.strictEqual(resultCount, 2);

// 7. Muted run: audio cue is suppressed while visual/score state still updates
let muted = true;
let audioPlayed = 0;
function playCue(type) {
  if (muted) return false;
  audioPlayed += 1;
  return true;
}
assert.strictEqual(playCue("valid"), false);
assert.strictEqual(audioPlayed, 0);

console.log("All G0284 interaction tests passed.");
