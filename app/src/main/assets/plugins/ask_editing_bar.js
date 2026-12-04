/* @plugin
{
  "id": "ask.editingbar",
  "name": "ASK editing bar",
  "version": "1.0.0",
  "author": "nihal697",
  "description": "ASK-style editing tools row drawn directly above the keys (below the suggestions strip): home/end, cursor arrows, select all, cut/copy/paste, undo/redo. Keys keep working — just tap a tool on the row. Hidden in password fields and non-keyboard panels.",
  "icon": "🛠️",
  "permissions": ["read_text", "clipboard"],
  "enabledByDefault": false
}
*/

// ---------------------------------------------------------------------------
// ASK editing bar — a row of editing tools between the suggestions strip and
// the keys, like AnySoftKeyboard's editing row. Drawn with kb.overlay() and
// tapped via kb.on("pointer") (pointer events do NOT block the keys).
// Coordinates are dp from the top-left of the keyboard panel (same space as
// kb.keys()/kb.keyboardSize()), so the row is placed right above the first
// key row = below the suggestions header.
// ---------------------------------------------------------------------------

var ROW_H = 40;
var GAP = 2;
// Exactly the ASK editing row from the screenshot, same order:
// ←  ↑  ⇥(tab)  ⧉(copy)  [A](select all)  📋(paste)  ↓  →
var TOOLS = [
  { id: "left",       icon: "←", key: "left" },
  { id: "up",         icon: "↑", key: "up" },
  { id: "tab",        icon: "⇥", key: "tab" },
  { id: "copy",       icon: "⧉", key: "copy" },
  { id: "select_all", icon: "A", key: "select_all", frame: true },
  { id: "paste",      icon: "📋", key: null },   // paste = latest clipboard entry, fallback to system paste
  { id: "down",       icon: "↓", key: "down" },
  { id: "right",      icon: "→", key: "right" }
];

var rowY = -1;
var kbW = 0;
var shown = false;      // keyboard visible
var onKeyboard = false; // current panel is the main keyboard
var inPassword = false;
var pressed = -1;
var downAt = null;
var lastSig = "";

function geometry() {
  var size = kb.keyboardSize();
  if (!size || size.width <= 0 || size.height <= 0) return false;
  var keys = kb.keys();
  var top = Infinity;
  for (var i = 0; i < keys.length; i++) {
    if (keys[i].y < top) top = keys[i].y;
  }
  if (!isFinite(top) || top <= 0) return false;
  kbW = size.width;
  rowY = Math.max(0, top - ROW_H - GAP);
  return true;
}

function active() {
  return shown && onKeyboard && !inPassword && geometry();
}

function draw() {
  if (!active()) {
    lastSig = "";
    kb.clearOverlay();
    return;
  }
  var cols = kb.colors();
  var bg = cols.key || "#FF888888";
  var fg = cols.funcText || "#FFFFFFFF";
  var accent = cols.accent || "#FF4488FF";
  var onAccent = cols.accentText || "#FFFFFFFF";
  var items = [{ type: "rect", x: 0, y: rowY, w: kbW, h: ROW_H, color: bg, alpha: 0.94, radius: 10 }];
  var n = TOOLS.length;
  var cw = kbW / n;
  for (var i = 0; i < n; i++) {
    var cx = i * cw + cw / 2;
    if (pressed === i) {
      items.push({ type: "rect", x: i * cw + 2, y: rowY + 3, w: cw - 4, h: ROW_H - 6, color: accent, alpha: 0.95, radius: 8 });
    }
    // select-all icon: letter A inside a selection frame (like the ASK screenshot)
    if (TOOLS[i].frame) {
      var fs = 22;
      items.push({ type: "rect", x: cx - fs / 2, y: rowY + ROW_H / 2 - fs / 2, w: fs, h: fs, color: pressed === i ? onAccent : fg, stroke: 2.5, radius: 3 });
    }
    items.push({
      type: "text",
      x: cx,
      y: rowY + ROW_H / 2,
      text: TOOLS[i].icon,
      size: 20,
      color: pressed === i ? onAccent : fg,
      bold: true,
      center: true
    });
  }
  kb.overlay(items);
  lastSig = kbW + "x" + rowY + "p" + pressed;
}

function hit(x, y) {
  if (rowY < 0 || kbW <= 0) return -1;
  if (y < rowY || y > rowY + ROW_H) return -1;
  var cw = kbW / TOOLS.length;
  var i = Math.floor(x / cw);
  return (i >= 0 && i < TOOLS.length) ? i : -1;
}

function runTool(i) {
  var t = TOOLS[i];
  if (!t) return;
  if (t.id === "paste") {
    var clip = null;
    try { clip = kb.clipboard(); } catch (e) { clip = null; }
    if (clip && clip.length > 0 && clip[0]) kb.commit(clip[0]);
    else kb.key("paste");
  } else if (t.key) {
    kb.key(t.key);
  }
}

kb.on("show", function () { shown = true; pressed = -1; draw(); });
kb.on("hide", function () { shown = false; pressed = -1; downAt = null; kb.clearOverlay(); });
kb.on("panel", function (p) { onKeyboard = (p === "keyboard"); pressed = -1; draw(); });
kb.on("start", function () {
  var f = null;
  try { f = kb.field(); } catch (e) { f = null; }
  inPassword = !!(f && f.password);
  pressed = -1;
  draw();
});
kb.on("device", function () { draw(); });

// Redraw if the layout/size changed (rotation, floating resize, header toggled)
kb.on("frame", function () {
  if (!shown) return;
  if (!active()) { if (lastSig !== "") draw(); return; }
  var sig = kbW + "x" + rowY + "p" + pressed;
  if (sig !== lastSig) draw();
});

kb.on("pointer", function (e) {
  if (!shown || !onKeyboard || inPassword) return;
  if (e.type === "down") {
    downAt = { x: e.x, y: e.y };
    var i = hit(e.x, e.y);
    if (i >= 0 && i !== pressed) { pressed = i; draw(); }
  } else if (e.type === "up") {
    var i = hit(e.x, e.y);
    if (downAt && i >= 0 && Math.abs(e.x - downAt.x) <= 24 && Math.abs(e.y - downAt.y) <= 24) {
      kb.vibrate(15);
      runTool(i);
    }
    downAt = null;
    if (pressed !== -1) { pressed = -1; draw(); }
  } else if (e.type === "move" && downAt) {
    var i = hit(e.x, e.y);
    var cur = downAt ? hit(downAt.x, downAt.y) : -1;
    if (i !== cur) { pressed = i; draw(); }
  }
});
