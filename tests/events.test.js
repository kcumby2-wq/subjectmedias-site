const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const read = name => fs.readFileSync(path.join(__dirname, "..", name), "utf8");
const context = { window: {} };
vm.runInNewContext(read("pylon-2027.js"), context);
const stops = context.window.PYLON_STOPS;

test("Both event headers have a still image and defer video loading until motion is allowed", () => {
  for (const file of ["events.html", "chicago/index.html"]) {
    const page = read(file);
    const video = page.match(/<video\b[^>]*>/)?.[0] || "";
    assert.match(page, /src="\/js\/event-viewfinder\.js"/);
    assert.match(video, /poster="\/media\/v2\/hero-poster\.jpg"/);
    assert.match(video, /data-file="\/media\/v2\/hero-loop\.mp4"/);
    assert.doesNotMatch(video, /\ssrc=/);
  }
});

test("Chicago's two email links request the selected game day", () => {
  const chicago = read("chicago/index.html");
  for (const day of [2, 3]) {
    const href = chicago.match(new RegExp('id="day' + day + '"[^>]*href="([^"]+)"'))[1];
    const email = new URL(href.replaceAll("&amp;", "&"));
    assert.equal(email.protocol, "mailto:");
    assert.equal(email.pathname, "hello@subjectmedias.com");
    assert.ok(email.searchParams.get("subject").includes("Jan " + day + ", 2027"));
    assert.ok(email.searchParams.get("body").includes("Game date: January " + day + ", 2027"));
  }
});

test("The homepage and Chicago both link to the canonical Events route", () => {
  assert.ok(JSON.parse(read("vercel.json")).rewrites.some(r => r.source === "/events" && r.destination === "/events.html"));
  assert.match(read("index.html"), /href="\/events">Events/);
  assert.match(read("chicago/index.html"), /href="\/events#film\/Midwest\/chicago-0102"/);
  assert.match(read("sitemap.xml"), /www\.subjectmedias\.com\/events</);
  assert.doesNotMatch(read("events.js"), /fetch\(|stripe|sportsclippers/i);
});

test("Both Pylon series include Nationals and international dates exactly once", () => {
  assert.equal(stops.length, 87);
  assert.equal(stops.filter(e => e.tour === "Legacy Tour").length, 20);
  assert.equal(stops.filter(e => e.tour === "Speed Strike").length, 67);
  assert.equal(new Set(stops.map(e => e.id)).size, stops.length);
  assert.equal(stops.filter(e => e.label === "National Championship").length, 1);
  assert.equal(stops.filter(e => e.address).length, 16);
  assert.equal(stops[0].id, "chicago-0102");
  assert.equal(stops.find(e => e.id === "seattle-0116").end, "2027-01-17");
});

test("Each full region selection has non-overlapping local dates", () => {
  const end = new Map();
  let previous = "";
  for (const event of stops) {
    assert.ok(previous <= event.start && event.start <= event.end);
    assert.ok((end.get(event.region) || "") < event.start, event.id);
    assert.ok(Number.isFinite(Date.parse(event.end)));
    assert.doesNotThrow(() => new Intl.DateTimeFormat("en", {timeZone:event.tz}));
    end.set(event.region, event.end);
    previous = event.start;
  }
  assert.equal(end.size, 8);
});
