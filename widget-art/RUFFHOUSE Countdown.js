// Variables used by Scriptable.
// These must be at the very top of the file. Do not edit.
// icon-color: purple; icon-glyph: music;

// RUFFHOUSE Countdown, a Scriptable widget by XIII.
// Days to RUFFHOUSE (Sat 3/13/27, Bounce Empire, Lafayette CO) with the RUFFHOUSE critters as stickers.
// Their mood follows the countdown, a new party scene comes up every hour, and late at night one of them is asleep in bed.
// Everything (art and schedule.json) loads from XIII's site repo, so the widget changes when that changes.
// Add it: Home Screen, touch and hold, Edit, Add Widget, Scriptable, pick a size, then Edit Widget and choose this script.

const ART = "https://raw.githubusercontent.com/hdmithirteen/XIIIWebsite/ruffhouse-widget-art/widget-art/";
const LINK = "https://xiii.dog/ruffhouse.html";
const EVENT_DAY = Date.UTC(2027, 2, 13) / 864e5;   // Sat Mar 13, 2027
const DOORS_AT = Date.UTC(2027, 2, 14, 5, 0);      // 10 PM in Denver
const END_AT = Date.UTC(2027, 2, 14, 9, 0);        // 2 AM in Denver
const DEFAULTS = { excitedDays: 30, hypedDays: 7, nightFromHour: 23, nightToHour: 6, doors: "10 PM", moodArt: [] };

const YELLOW = new Color("#FFE500"), GRAY = new Color("#BDB8C2"), INK = Color.white();
const GROUND = { chill: ["#1A1A1A", "#0D0D0D"], excited: ["#1A1A1A", "#0D0D0D"], hyped: ["#4A1470", "#16061F"], party: ["#6A1784", "#1A0526"], over: ["#1A1A1A", "#0D0D0D"] };

// the 11 characters: where each one's eye sits on its sticker (share of width, height) and how wide its sleep mask is
const CREW = [
  ["deer", 0.575, 0.255, 0.5], ["goat", 0.527, 0.195, 0.5], ["coyote", 0.579, 0.205, 0.5], ["fox", 0.559, 0.195, 0.5], ["bunny", 0.47, 0.26, 0.65], ["jackalope", 0.5, 0.275, 0.65], ["birdy", 0.414, 0.255, 0.45], ["doggy", 0.52, 0.178, 0.5], ["puppy", 0.377, 0.154, 0.5], ["kitty", 0.549, 0.213, 0.55], ["turkey", 0.551, 0.195, 0.5]].map(([n, ex, ey, mask]) => ({ n, ex, ey, mask }));
const SYMBOLS = ["hare.fill", "bird.fill", "dog.fill", "cat.fill", "pawprint.fill"];   // Lock Screen stand-ins (it shows no pictures)

// scenes: [file or crew slot (@n), center x, bottom, height (shares of the box)]
const SCENES = {   // drawn back to front
  dj: [["@1", 0.22, 0.86, 0.5], ["@2", 0.78, 0.86, 0.5], ["@0", 0.5, 0.74, 0.58], ["dj-booth", 0.5, 0.96, 0.4], ["@3", 0.34, 1.0, 0.42], ["@4", 0.66, 1.0, 0.42]],
  bounce: [["bounce-house", 0.5, 1.0, 0.56], ["@0", 0.348, 0.62, 0.42], ["@1", 0.5, 0.44, 0.42], ["@2", 0.652, 0.64, 0.42]],
  disco: [["disco-ball", 0.5, 0.38, 0.38], ["@0", 0.22, 1.0, 0.56], ["@1", 0.408, 1.0, 0.56], ["@2", 0.592, 1.0, 0.56], ["@3", 0.78, 1.0, 0.56]],
  speaker: [["@2", 0.34, 0.84, 0.44], ["@3", 0.66, 0.84, 0.44], ["speaker", 0.5, 1.0, 0.7], ["@0", 0.5, 0.34, 0.34], ["@1", 0.228, 1.0, 0.52], ["@4", 0.772, 1.0, 0.52]],
};
const SCENE_ORDER = ["dj", "bounce", "disco", "speaker"];
const HOP = { chill: [0, 0.01, 0, 0.01], excited: [-0.08, 0, -0.05, 0], hyped: [-0.13, 0.03, -0.1, 0.03], party: [-0.13, 0.03, -0.1, 0.03], over: [0, 0, 0, 0] };

// ---- files: kept in Scriptable's cache, so the widget still draws with no signal
const fm = FileManager.local();
const CACHE = fm.joinPath(fm.cacheDirectory(), "ruffhouse");
if (!fm.fileExists(CACHE)) fm.createDirectory(CACHE, true);
const fresh = (path, hours) => fm.fileExists(path) && Date.now() - fm.modificationDate(path).getTime() < hours * 3600e3;

async function loadImage(name) {
  const path = fm.joinPath(CACHE, name);
  if (fresh(path, 24 * 7)) return fm.readImage(path);
  try { const image = await new Request(ART + name).loadImage(); fm.writeImage(path, image); return image; }
  catch (e) { return fm.fileExists(path) ? fm.readImage(path) : null; }
}
async function loadSchedule() {
  const path = fm.joinPath(CACHE, "schedule.json");
  if (!fresh(path, 6)) {
    try { const text = await new Request(ART + "schedule.json").loadString(); JSON.parse(text); fm.writeString(path, text); } catch (e) {}
  }
  let raw = {};
  try { if (fm.fileExists(path)) raw = JSON.parse(fm.readString(path)); } catch (e) {}
  const c = { ...DEFAULTS };
  const num = (v, lo, hi) => typeof v === "number" && v >= lo && v <= hi;
  if (num(raw.excitedDays, 1, 400)) c.excitedDays = raw.excitedDays;
  if (num(raw.hypedDays, 0, 400)) c.hypedDays = raw.hypedDays;
  if (num(raw.nightFromHour, 0, 23)) c.nightFromHour = raw.nightFromHour;
  if (num(raw.nightToHour, 0, 23)) c.nightToHour = raw.nightToHour;
  if (typeof raw.doors === "string" && raw.doors.length <= 12) c.doors = raw.doors;
  if (Array.isArray(raw.moodArt)) c.moodArt = raw.moodArt.filter(n => typeof n === "string");
  return c;
}

// ---- time and mood
const now = new Date();
const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 864e5;
const daysLeft = Math.max(0, EVENT_DAY - today);
function moodOf(c) {
  if (now.getTime() >= END_AT) return "over";
  if (EVENT_DAY - today <= 0) return "party";
  return daysLeft <= c.hypedDays ? "hyped" : daysLeft <= c.excitedDays ? "excited" : "chill";
}
function isNight(c, mood) {
  if (mood === "party") return false;   // nobody sleeps on RUFFHOUSE day
  const h = now.getHours();
  return c.nightFromHour > c.nightToHour ? h >= c.nightFromHour || h < c.nightToHour : h >= c.nightFromHour && h < c.nightToHour;
}
const hourIndex = Math.floor(now.getTime() / 3600e3);
const pose = hourIndex % 4;
const lineup = [0, 1, 2, 3].map(j => (today * 4 + j) % CREW.length);   // today's crew: 4 of the 11
const party = [0, 1, 2, 3, 4].map(j => (today * 4 + j) % CREW.length);  // scenes take up to 5 of them
const sleeper = CREW[(today * 7) % CREW.length];                       // tonight's sleeper

// ---- drawing: each scene is painted into one picture
const fileFor = (cr, c, mood) => c.moodArt.includes(cr.n + "-" + mood) ? cr.n + "-" + mood + ".png" : cr.n + ".png";
async function drawScene(W, H, c, mood) {
  const name = SCENE_ORDER[hourIndex % SCENE_ORDER.length], dc = new DrawContext();
  dc.size = new Size(W, H); dc.opaque = false; dc.respectScreenScale = true;
  let dj = null;
  for (const [f, cx, by, hh] of SCENES[name]) {
    if (f[0] === "@") {
      const slot = +f.slice(1), cr = CREW[party[slot % party.length]], im = await loadImage(fileFor(cr, c, mood)); if (!im) continue;
      const h = hh * H, w = h * im.size.width / im.size.height, still = name === "dj" && slot === 0;
      const x = cx * W - w / 2, y = by * H - h + (still ? 0 : HOP[mood][(pose + slot) % 4] * H);
      if (still) dj = { cr, x, y, w, h };
      dc.drawImageInRect(im, new Rect(x, y, w, h)); continue;
    }
    const im = await loadImage(f + ".png"); if (!im) continue;
    const h = hh * H, w = h * im.size.width / im.size.height;
    dc.drawImageInRect(im, new Rect(cx * W - w / 2, by * H - h, w, h));
  }
  return dc.getImage();
}
// tucked in: bed behind, critter, a slim blanket over its lower half, sleep mask on its eye (a bit off, on purpose)
async function drawSleepy(h) {
  const [bed, critter, blanket, mask] = await Promise.all(["bed.png", sleeper.n + ".png", "blanket.png", "sleepmask.png"].map(loadImage));
  const bw = 1.15 * h, bh = bed ? bw * bed.size.height / bed.size.width : 0.82 * h, ch = 0.9 * h;
  const cw = critter ? ch * critter.size.width / critter.size.height : 0.7 * ch;
  const lw = 0.95 * bw, lh = blanket ? lw * blanket.size.height / blanket.size.width : 0.33 * lw;
  const lt = 0.58 * ch, bt = lt + lh - 0.8 * bh, cx = (bw - cw) / 2;
  const dc = new DrawContext(); dc.size = new Size(bw, bt + bh); dc.opaque = false; dc.respectScreenScale = true;
  if (bed) dc.drawImageInRect(bed, new Rect(0, bt, bw, bh));
  if (critter) dc.drawImageInRect(critter, new Rect(cx, 0, cw, ch));
  if (blanket) dc.drawImageInRect(blanket, new Rect((bw - lw) / 2, lt, lw, lh));
  if (mask) { const mw = sleeper.mask * cw, mh = mw * mask.size.height / mask.size.width;
    dc.drawImageInRect(mask, new Rect(cx + (sleeper.ex + 0.04) * cw - mw / 2, (sleeper.ey + 0.02) * ch - mh / 2, mw, mh)); }
  return dc.getImage();
}

// a picture at a given height, keeping its shape
const fitH = (img, h) => new Size(h * img.size.width / img.size.height, h);

// ---- words
function words(c, mood, night) {
  if (mood === "party") return ["TONIGHT", "Doors " + c.doors];
  if (mood === "over") return ["See you", "next time"];
  const one = daysLeft === 1;
  if (night) return [String(daysLeft), (one ? "day" : "days") + " to go · zzz"];
  if (mood === "hyped") return [String(daysLeft), one ? "DAY!!" : "DAYS!!"];
  return [String(daysLeft), (one ? "day to go" : "days to go") + (mood === "excited" ? "!" : "")];
}
function addCount(stack, c, mood, night, big, small) {
  const [w, line] = words(c, mood, night);
  const col = stack.addStack(); col.layoutVertically();
  const n = col.addText(w); n.font = Font.heavyRoundedSystemFont(w.length > 3 ? Math.round(big * 0.6) : big);
  n.textColor = YELLOW; n.minimumScaleFactor = 0.6; n.lineLimit = 1;
  const l = col.addText(line); l.font = Font.semiboldRoundedSystemFont(small); l.lineLimit = 1; l.minimumScaleFactor = 0.7;
  l.textColor = mood === "hyped" || mood === "party" ? YELLOW : GRAY;
  addClock(col, small);
}
// the live countdown to doors, in hours:minutes:seconds
function addClock(stack, size, label = false) {
  if (DOORS_AT - now.getTime() <= 0) return;
  const row = stack.addStack(); row.centerAlignContent(); row.spacing = 4;
  const purple = new Color("#C35BEA");
  if (label) { const ic = row.addImage(SFSymbol.named("timer").image); ic.imageSize = new Size(size, size); ic.tintColor = purple;
    const w = row.addText("Doors in"); w.font = Font.semiboldRoundedSystemFont(size - 2); w.textColor = GRAY; }
  const clock = row.addDate(new Date(DOORS_AT)); clock.applyTimerStyle();
  clock.font = Font.semiboldRoundedSystemFont(size); clock.textColor = label ? INK : purple; clock.lineLimit = 1;
}
async function addTitle(stack, h) {
  const t = await loadImage("title.png");
  if (t) { const i = stack.addImage(t); i.imageSize = new Size(h * t.size.width / t.size.height, h); }
  else { const x = stack.addText("RUFFHOUSE"); x.font = Font.heavyRoundedSystemFont(h); x.textColor = YELLOW; }
}

// ---- the widget
async function build(family) {
  const c = await loadSchedule(), mood = moodOf(c), night = isNight(c, mood);
  const w = new ListWidget();
  w.url = LINK;
  w.refreshAfterDate = new Date((hourIndex + 1) * 3600e3 + 30e3);   // a new scene each hour
  const symbol = night ? "moon.zzz.fill" : SYMBOLS[today % SYMBOLS.length];

  if (family.startsWith("accessory")) {
    w.addAccessoryWidgetBackground = family === "accessoryCircular";
    const [n, line] = words(c, mood, false);
    if (family === "accessoryInline") { w.addText(mood === "party" ? "RUFFHOUSE tonight" : mood === "over" ? "RUFFHOUSE: see you next time" : "RUFFHOUSE in " + n + (daysLeft === 1 ? " day" : " days")); return w; }
    const row = w.addStack(); row.centerAlignContent();
    const img = row.addImage(SFSymbol.named(symbol).image);
    if (family === "accessoryCircular") {
      row.layoutVertically(); img.imageSize = new Size(16, 16);
      const t = row.addText(mood === "party" ? "Tonight" : mood === "over" ? "Bye!" : n); t.font = Font.boldRoundedSystemFont(18); t.minimumScaleFactor = 0.6;
      return w;
    }
    img.imageSize = new Size(26, 26); row.addSpacer(6);
    const col = row.addStack(); col.layoutVertically();
    const a = col.addText("RUFFHOUSE"); a.font = Font.heavyRoundedSystemFont(15);
    const b = col.addText(mood === "party" ? "Tonight · doors " + c.doors : mood === "over" ? "See you next time" : n + " " + line.replace(" · zzz", "")); b.font = Font.roundedSystemFont(14); b.minimumScaleFactor = 0.7;
    return w;
  }

  const g = new LinearGradient(); g.colors = GROUND[mood].map(h => new Color(h)); g.locations = [0, 1];
  w.backgroundGradient = g; w.setPadding(14, 16, 14, 16);

  if (family === "small") {
    await addTitle(w, 15); w.addSpacer();
    const row = w.addStack(); row.bottomAlignContent();
    addCount(row, c, mood, night, 34, 13); row.addSpacer();
    if (night) { const art = await drawSleepy(52), s = row.addImage(art); s.imageSize = fitH(art, 58); }
    else {
      const cr = CREW[lineup[pose]], im = await loadImage(fileFor(cr, c, mood));
      if (im) { const i = row.addImage(im); const h = 66 + HOP[mood][pose] * 40; i.imageSize = new Size(h * im.size.width / im.size.height, h); }
    }
    return w;
  }
  if (family === "medium") {
    const row = w.addStack(); row.centerAlignContent();
    const left = row.addStack(); left.layoutVertically();
    await addTitle(left, 16); left.addSpacer(); addCount(left, c, mood, night, 48, 15);
    row.addSpacer();
    const art = night ? await drawSleepy(100) : await drawScene(170, 120, c, mood);
    const i = row.addImage(art); i.imageSize = night ? fitH(art, 112) : new Size(170, 120);
    return w;
  }
  // large and extra large
  const xl = family === "extraLarge";
  await addTitle(w, xl ? 26 : 22); w.addSpacer(6);
  addCount(w, c, mood, night, 48, 17);
  const d = w.addText("Sat, Mar 13 · Bounce Empire · Lafayette, CO"); d.font = Font.semiboldRoundedSystemFont(14); d.textColor = GRAY; d.minimumScaleFactor = 0.7; d.lineLimit = 1;
  w.addSpacer();
  const row = w.addStack(); row.addSpacer();
  const size = night ? new Size(xl ? 240 : 170, xl ? 228 : 162) : new Size(xl ? 420 : 290, xl ? 280 : 190);
  const art = night ? await drawSleepy(size.height * 0.95) : await drawScene(size.width, size.height, c, mood);
  const i = row.addImage(art); i.imageSize = night ? fitH(art, size.height) : size; row.addSpacer();
  return w;
}

const family = config.widgetFamily ?? "medium";
const widget = await build(family);
if (config.runsInWidget) Script.setWidget(widget);
else if (family === "small") await widget.presentSmall();
else if (family === "large") await widget.presentLarge();
else await widget.presentMedium();
Script.complete();
