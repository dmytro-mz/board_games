// What a click means. The server sends the list of every legal action (`game.me.legal`); a selection in the UI
// (gems picked in the bank, a card picked, tokens picked to give back) is only ever matched against that list.

import { sfx } from "./sound.js";
import { act, hooks, legalActions, S } from "./state.js";

const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
const distinct = (xs) => new Set(xs).size === xs.length;

// ------------------------------------------------------------------ gems from the bank
export function gemMoves(st) {
  return legalActions(st).filter((a) => a.type === "take3" || a.type === "take2");
}

function fits(moves, picks) {
  return moves.some((a) => (a.type === "take3" ? distinct(picks) && picks.every((c) => a.colors.includes(c)) : picks.length <= 2 && picks.every((c) => c === a.color)));
}

// May this pile be clicked next (given what is picked already)?
export function canPickGem(st, c) {
  const moves = gemMoves(st);
  const picks = S.ui.gems;
  return fits(moves, [...picks, c]) || fits(moves, [c]);
}

export function pickGem(st, c) {
  const moves = gemMoves(st);
  if (!moves.length) return;
  const picks = S.ui.gems;
  if (fits(moves, [...picks, c])) S.ui.gems = [...picks, c];
  else if (fits(moves, [c])) S.ui.gems = [c];
  else return;
  S.ui.sel = null;
  sfx.select();
  hooks.render();
}

// The action the picked gems make, if they make one.
export function gemAction(st) {
  const picks = S.ui.gems;
  if (!picks.length) return null;
  const moves = gemMoves(st);
  if (picks.length === 2 && picks[0] === picks[1]) return moves.find((a) => a.type === "take2" && a.color === picks[0]) || null;
  if (!distinct(picks)) return null;
  const sorted = [...picks].sort((a, b) => a - b);
  return moves.find((a) => a.type === "take3" && same(a.colors, sorted)) || null;
}

export function clearGems() {
  if (!S.ui.gems.length) return;
  S.ui.gems = [];
  sfx.deselect();
  hooks.render();
}

// ------------------------------------------------------------------ cards
export function selectCard(sel) {
  const cur = S.ui.sel;
  const same = cur && cur.kind === sel.kind && cur.level === sel.level && cur.slot === sel.slot && cur.index === sel.index;
  S.ui.sel = same ? null : sel;
  S.ui.gems = [];
  (same ? sfx.deselect : sfx.select)();
  hooks.render();
}

export function cardMoves(st, sel = S.ui.sel) {
  const none = { buy: null, reserve: null };
  if (!sel) return none;
  const legal = legalActions(st);
  if (sel.kind === "market")
    return {
      buy: legal.find((a) => a.type === "buy" && a.from === "market" && a.level === sel.level && a.slot === sel.slot) || null,
      reserve: legal.find((a) => a.type === "reserve" && a.from === "market" && a.level === sel.level && a.slot === sel.slot) || null,
    };
  if (sel.kind === "deck") return { buy: null, reserve: legal.find((a) => a.type === "reserve" && a.from === "deck" && a.level === sel.level) || null };
  if (sel.kind === "reserve") return { buy: legal.find((a) => a.type === "buy" && a.from === "reserve" && a.index === sel.index) || null, reserve: null };
  return none;
}

// ------------------------------------------------------------------ tokens to give back
export function backMoves(st) {
  return legalActions(st).filter((a) => a.type === "return");
}

export function canAddBack(st, c) {
  const back = S.ui.back;
  return backMoves(st).some((a) => a.tokens[c] > back[c] && a.tokens.every((n, i) => n >= back[i] + (i === c ? 1 : 0)));
}

export function addBack(st, c) {
  if (!canAddBack(st, c)) return;
  S.ui.back = S.ui.back.map((n, i) => (i === c ? n + 1 : n));
  sfx.select();
  hooks.render();
}

export function removeBack(c) {
  if (!S.ui.back[c]) return;
  S.ui.back = S.ui.back.map((n, i) => (i === c ? n - 1 : n));
  sfx.deselect();
  hooks.render();
}

export const backAction = (st) => backMoves(st).find((a) => same(a.tokens, S.ui.back)) || null;

// ------------------------------------------------------------------ nobles
export const nobleMoves = (st) => legalActions(st).filter((a) => a.type === "noble");

export function submit(action) {
  if (!action) return;
  S.ui.sel = null;
  S.ui.gems = [];
  S.ui.back = [0, 0, 0, 0, 0, 0];
  act(action);
}
