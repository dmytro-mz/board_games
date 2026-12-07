// Task cards, drawn from the data the server serves (`lines`: text and little cards).

import { h } from "/static/shared/dom.js";
import { miniCard, ring } from "./art.js";

const personIcons = (k) => "●".repeat(k);

function item(it, n) {
  switch (it[0]) {
    case "t":
      return h("span", { class: "tt" }, it[1]);
    case "n":
      return h(
        "span",
        { class: "nums" },
        it.slice(1).map((x, i) => h("b", { class: i === n - 3 ? "me" : "", title: `${i + 3} crew members` }, x, h("i", {}, personIcons(i + 3)))),
      );
    default:
      return miniCard(it);
  }
}

// status: 0 open, 1 done, -1 failed
export function taskCard(task, { n = 4, status = 0, diff = false, cls = "", key = null, big = false, onclick = null } = {}) {
  const lines = task.lines;
  const head = lines[0][0] === "t" ? lines[0][1] : "";
  const rest = lines.slice(head ? 1 : 0);
  return h(
    "div",
    { class: `task${status === 1 ? " done" : status === -1 ? " fail" : ""}${big ? " big" : ""} ${cls}`.trim(), "data-task": task.id, "data-key": key, title: task.text, onclick },
    h("div", { class: "th" }, head),
    h("div", { class: "tb" }, rest.map((it) => item(it, n))),
    diff ? h("span", { class: "tdiff", title: `Difficulty ${task.diff[n - 3]}` }, ring(task.diff[n - 3], 22)) : null,
    status === 1 ? h("span", { class: "tmark ok" }, "✓") : status === -1 ? h("span", { class: "tmark bad" }, "✕") : null,
  );
}
