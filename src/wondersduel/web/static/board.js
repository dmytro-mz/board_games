// The military track: 19 spaces, the Conflict pawn and the looting tokens. Always drawn with the viewer's capital on the
// left, so the pawn moves right when you push and left when you are pushed.
import { h } from "/static/shared/dom.js";
import { ic } from "./icons.js";

const CELLS = 19;
const MID = 9;
const zoneOf = (d) => (d >= 9 ? "cap" : d >= 6 ? "z3" : d >= 3 ? "z2" : d >= 1 ? "z1" : "mid");
const POINTS = { z1: 2, z2: 5, z3: 10 };

export function buildTrack() {
  const cells = Array.from({ length: CELLS }, (_, i) => {
    const d = Math.abs(i - MID);
    return h("div", { class: `cell ${zoneOf(d)} ${i < MID ? "mine" : i > MID ? "theirs" : "center"}` }, d === 9 ? ic("crown") : null);
  });
  const pawn = h("div", { class: "pawn", title: "Conflict pawn" }, h("i", {}));
  const tokens = h("div", { class: "tr-tokens" });
  const zones = h("div", { class: "tr-zones" }, ...[-3, -2, -1, 1, 2, 3].map((z) => h("span", { class: `zp z${Math.abs(z)} ${z < 0 ? "l" : "r"}` }, POINTS[`z${Math.abs(z)}`])));
  const names = [h("span", { class: "tn me" }), h("span", { class: "tn opp" })];
  const el = h("div", { class: "track" }, h("div", { class: "tr-names" }, names[0], h("span", { class: "tr-mid" }, "Military"), names[1]), h("div", { class: "tr-bar" }, ...cells, tokens, pawn), zones);
  return {
    el,
    update(g, me, who) {
      const sign = me === 0 ? 1 : -1;
      const x = g.pawn * sign + MID; // 0..18
      pawn.style.setProperty("--x", String(x));
      const to = g.pawn * sign;
      pawn.classList.toggle("danger", to <= -6);
      pawn.classList.toggle("ahead", to >= 6);
      names[0].textContent = who[0];
      names[1].textContent = who[1];
      const toks = g.mil_left.map(([victim, value]) => {
        const side = victim === me ? -1 : 1;
        const d = value === 2 ? 3 : 6;
        return h("div", { class: `tr-tok ${victim === me ? "mine" : "theirs"}`, "data-key": `t${victim}${value}`, style: { "--x": String(MID + side * d) }, title: `Looting: when the pawn enters this zone, ${victim === me ? "you lose" : "your opponent loses"} ${value} coins` }, h("b", {}, value));
      });
      const old = [...tokens.children];
      const want = new Set(toks.map((t) => t.dataset.key));
      for (const o of old) if (!want.has(o.dataset.key)) o.remove();
      const have = new Set([...tokens.children].map((o) => o.dataset.key));
      for (const t of toks) if (!have.has(t.dataset.key)) tokens.append(t);
    },
  };
}
