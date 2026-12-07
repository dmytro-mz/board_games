// Small things both the lobby and the table draw.

import { h } from "/static/shared/dom.js";

export const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;

export const fmtTime = (sec) => {
  sec = Math.max(0, Math.ceil(sec));
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`;
};

// A round badge for a seat: the first letter of a human, a little robot for a bot.
export function avatar(seat, online = true, bot = false) {
  return h(
    "span",
    { class: `avatar c-${seat.color}${online ? "" : " off"}${bot ? " bot" : ""}`, title: seat.name },
    bot ? "🤖" : (seat.name || "?").trim().charAt(0).toUpperCase(),
  );
}
