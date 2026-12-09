// Small monochrome stat icons for the player rows (they take the text colour, so they line up and read the same everywhere).
import { s } from "/static/shared/dom.js";

const SHAPES = {
  // a locomotive seen from the side
  train: () => [
    s("rect", { x: 1.5, y: 6.5, width: 8, height: 5, rx: 1 }),
    s("rect", { x: 8.5, y: 3.5, width: 6, height: 8, rx: 1 }),
    s("rect", { x: 2.8, y: 3, width: 2.6, height: 3.6, rx: 0.6 }),
    ...[4.5, 8.2, 12.2].map((cx) => s("circle", { cx, cy: 12.6, r: 1.7 })),
  ],
  // two overlapping cards
  cards: () => [
    s("rect", { x: 1.8, y: 3.4, width: 8.4, height: 10.6, rx: 1.4, opacity: 0.55, transform: "rotate(-9 6 8.7)" }),
    s("rect", { x: 5.8, y: 2.4, width: 8.4, height: 10.6, rx: 1.4 }),
  ],
  // a ticket with notches and a perforation
  ticket: () => [
    s("path", { d: "M1.5 4.5 H14.5 V7 a1.2 1.2 0 0 0 0 2.4 V11.5 H1.5 V9.4 a1.2 1.2 0 0 0 0 -2.4 Z" }),
    s("path", { d: "M10 5 V11", class: "cut" }),
  ],
  // a station house
  station: () => [s("path", { d: "M8 1.8 L14.6 7.6 H12.8 V14 H9.4 V10 H6.6 V14 H3.2 V7.6 H1.4 Z" })],
  // a path with its stops
  path: () => [
    s("path", { d: "M2.5 12 L6 5 L10 10 L13.5 4", fill: "none", "stroke-width": 1.7, "stroke-linecap": "round", "stroke-linejoin": "round", class: "line" }),
    ...[[2.5, 12], [6, 5], [10, 10], [13.5, 4]].map(([cx, cy]) => s("circle", { cx, cy, r: 1.6 })),
  ],
};

export function icon(name, cls = "") {
  return s("svg", { viewBox: "0 0 16 16", class: `ico ${cls}`, "aria-hidden": "true" }, ...SHAPES[name]());
}
