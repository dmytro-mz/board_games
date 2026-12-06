// The rule book: the rules of the table as they are in the box, in short.

import { h } from "/static/shared/dom.js";
import { openDialog } from "/static/shared/dom.js";
import { COMM_TEXT, buoy, commBadge, helmet, miniCard, octopus, ring, sonarToken, stopwatch, suitIcon } from "./art.js";

const SECTIONS = [
  [
    "The idea",
    "You win together or lose together. In every mission each crew member has task cards: tricks to win, cards to win or to avoid. A mission is accomplished the moment every task is done and cannot fail any more; it is lost the moment one task can no longer be done.",
  ],
  [
    "Tricks",
    "All 40 cards are dealt: four colours (1 to 9) and four submarines (1 to 4). The captain, who holds the submarine 4, opens the first trick; afterwards the winner of a trick opens the next. You must follow the colour that was led; with no card of it you may play anything. The highest card of the led colour wins, but submarines are trumps: the highest submarine wins. You never have to win a trick. With three players one card is left over and never played.",
  ],
  [
    "Tasks",
    "Tasks are drawn until their difficulty adds up to the mission's number. Starting with the captain, everyone takes one task in turn until all are taken; with fewer tasks than crew members you may pass, but every task must find a holder. A task belongs to the one who took it, and tasks of the crew are open for everybody to see.",
  ],
  [
    "Sonar: the only way to talk",
    "You may never tell the others anything about your hand. Once per attempt, before a trick, you may show one colour card that is your highest, your lowest or your only card of its colour, and put your sonar token on it: on top for highest, in the middle for only, at the bottom for lowest. The card stays in your hand. Submarines cannot be shown. The token's place stays even when it stops being true.",
  ],
  [
    "Distress signal",
    "After the tasks are divided and before anybody uses sonar, the crew may agree to send a distress signal: everybody passes one card that is not a submarine to the neighbour on the same side. It stays active for the whole mission (you may pass again in every attempt) but adds one to the attempts you write in the logbook.",
  ],
  [
    "Missions",
    "The 32 missions of the logbook are played in order, and then the epilogue missions from number 33 on. Some missions change how the crew talks or divides the tasks, and a few have their own rule. If a mission fails, you try again with the same tasks or with new ones. If it failed in a way nobody could have avoided, you may play it again without counting the attempt.",
  ],
];

export function showRules() {
  const legend = h(
    "div",
    { class: "legend" },
    h("div", {}, sonarToken({ size: 24 }), h("span", {}, "Sonar token: one message per attempt.")),
    h("div", {}, helmet(22), h("span", {}, "Captain: holds the submarine 4, picks first and opens the first trick.")),
    h("div", {}, buoy(20), h("span", {}, "Distress signal: pass a card to your neighbour; one attempt more in the logbook.")),
    h("div", {}, ring(6, 24), h("span", {}, "Difficulty: the total of the task cards to draw.")),
    h("div", {}, octopus(24), h("span", {}, "Free task selection: talk the division of tasks over, never your cards.")),
    h("div", {}, stopwatch(24), h("span", {}, "Real time: finish before the clock runs out, or play the printed alternative.")),
    h("div", {}, commBadge("currents", 24), h("span", {}, COMM_TEXT.currents)),
    h("div", {}, commBadge("rapture", 24), h("span", {}, COMM_TEXT.rapture)),
    h("div", {}, commBadge("unfamiliar", 24), h("span", {}, COMM_TEXT.unfamiliar)),
    h("div", {}, h("span", { class: "suits" }, [0, 1, 2, 3].map((s) => suitIcon(s, { size: 20 }))), h("span", {}, "Each colour has its own mark: blue ⟲, green ▽, pink ⌐, yellow ✕.")),
    h("div", {}, miniCard(["v", 7]), h("span", {}, "A coloured number on a task is that value in any colour (submarines never count).")),
  );
  const box = h(
    "div",
    { class: "modal rules" },
    h("h2", {}, "How to play"),
    h("div", { class: "pad-scroll" }, SECTIONS.map(([title, text]) => h("section", {}, h("h3", {}, title), h("p", {}, text))), h("h3", {}, "Symbols"), legend),
    h("div", { class: "actions" }, h("button", { class: "btn primary", onclick: () => close() }, "Got it")),
  );
  const close = openDialog(box);
}
