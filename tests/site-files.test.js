// The site's own files: what search engines read, and what's gone.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const SITE = "https://www.subjectmedias.com";

// The page a public path is served from: / is index.html, /x is x.html
// (vercel.json's rewrites name the rest).
function pageFor(p) {
  if (p === "/") return "index.html";
  const rw = JSON.parse(read("vercel.json")).rewrites.find((r) => r.source === p && /^\/[^/]+\.html$/.test(r.destination));
  return rw ? rw.destination.slice(1) : p.slice(1) + ".html";
}

test("robots.txt: crawl the site, skip the functions, find the sitemap", () => {
  const r = read("robots.txt");
  assert.match(r, /^User-agent: \*$/m);
  assert.match(r, /^Disallow: \/api\/$/m);
  assert.match(r, new RegExp("^Sitemap: " + SITE.replace(/\./g, "\\.") + "/sitemap\\.xml$", "m"));
  // The marketplace pages say noindex themselves; blocking them here would hide that.
  assert.doesNotMatch(r, /^Disallow: \/m\//m);
  assert.doesNotMatch(r, /^Disallow: \/\s*$/m);
});

test("sitemap.xml: every page in it exists and names itself as canonical", () => {
  const xml = read("sitemap.xml");
  const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  assert.ok(locs.length >= 2);
  assert.equal(new Set(locs).size, locs.length, "no page twice");
  for (const loc of locs) {
    assert.ok(loc.startsWith(SITE + "/"), loc);
    const p = loc.slice(SITE.length);
    const file = pageFor(p);
    assert.ok(fs.existsSync(path.join(ROOT, file)), `${loc} → ${file}`);
    const html = read(file);
    const canon = /<link rel="canonical" href="([^"]+)">/.exec(html);
    assert.ok(canon, `${file} has a canonical link`);
    assert.equal(canon[1], loc, `${file}'s canonical is its sitemap address`);
  }
  for (const m of xml.matchAll(/<lastmod>([^<]+)<\/lastmod>/g)) assert.match(m[1], /^\d{4}-\d{2}-\d{2}$/);
});

test("the old admin page and its password-only Stripe endpoints are gone", () => {
  for (const f of ["admin.html", "api/sales.js", "api/subscriptions.js"]) assert.ok(!fs.existsSync(path.join(ROOT, f)), f);
  const files = ["index.html", "fellowship.html", "vercel.json", ...fs.readdirSync(path.join(ROOT, "js")).map((f) => "js/" + f), ...fs.readdirSync(path.join(ROOT, "api")).filter((f) => f.endsWith(".js")).map((f) => "api/" + f)];
  for (const f of files) assert.doesNotMatch(read(f), /admin\.html|\/api\/sales|\/api\/subscriptions|ADMIN_PASSWORD/, f);
});

test("Kyron's push helper isn't served", () => {
  assert.match(read(".vercelignore"), /^push-to-github\.bat$/m);
});

// Media from the earlier site was never checked against the shot rule for
// minors, so nothing goes out that no page uses: every published file under
// media/ is one a page uses, and everything a page uses is published.
test("media: published only when a page uses it, and everything a page uses is published", () => {
  const rules = read(".vercelignore").split("\n").map((l) => l.trim()).filter((l) => l && !l.startsWith("#"));
  // Plain paths and folders only (no wildcards or negation), read the way
  // Vercel reads them (gitignore rules, without regard to case): a rule with a
  // slash before its end is a path from the top; one without matches that
  // name at any depth; a trailing slash means a folder.
  for (const l of rules) {
    assert.match(l, /^[A-Za-z0-9._/-]+$/, `a plain path, not a pattern: ${l}`);
    assert.doesNotMatch(l, /^\.?\//, `no leading "/" or "./" (Vercel reads those differently): ${l}`);
  }
  const ignored = (f) => rules.some((l) => {
    const dir = l.endsWith("/"), name = (dir ? l.slice(0, -1) : l).toLowerCase(), file = f.toLowerCase();
    if (name.includes("/")) return file === name ? !dir : file.startsWith(name + "/");
    const parts = file.split("/");
    return (dir ? parts.slice(0, -1) : parts).includes(name);
  });
  const walk = (dir) => fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(dir + "/" + e.name) : [dir + "/" + e.name]));
  const published = walk("media").filter((f) => !ignored(f));
  const pages = fs.readdirSync(ROOT).filter((f) => f.endsWith(".html"));
  assert.ok(pages.includes("index.html") && pages.includes("details.html"), "the pages were found");
  const sources = [...pages, "sitemap.xml", ...fs.readdirSync(path.join(ROOT, "css")).map((f) => "css/" + f), ...fs.readdirSync(path.join(ROOT, "js")).map((f) => "js/" + f)];
  const used = new Set(sources.flatMap((f) => [...read(f).matchAll(/media\/[A-Za-z0-9_./-]+\.[a-z0-9]+/g)].map((m) => m[0])));
  assert.ok(used.size > 20, "the pages' media were found");
  for (const f of published) assert.ok(used.has(f), `published but no page uses it: ${f} (use it, or list it in .vercelignore)`);
  for (const f of used) {
    assert.ok(fs.existsSync(path.join(ROOT, f)), `a page uses a file that isn't there: ${f}`);
    assert.ok(!ignored(f), `a page uses a file that isn't published: ${f}`);
  }
  for (const old of ["media/athlete-photos/ath-soccer.png", "media/event-photos/event-13-plano-lacrosse.jpg", "media/action-reel-2.mp4"]) assert.ok(ignored(old), old);
  // The matcher reads rules as Vercel does: a name without a slash at any
  // depth, any case.
  assert.ok(ignored("media/v2/scripts/x.webp") && ignored("Tests/a.js") && ignored("a/push-to-github.bat"));
  assert.ok(!ignored("media/v2/og.jpg") && !ignored("media/athlete-photos.txt"));
});

test("the details page: never indexed, and its checkout id never leaves in a Referer", () => {
  const html = read("details.html");
  assert.match(html, /<meta name="robots" content="noindex">/);
  assert.match(html, /<meta name="referrer" content="no-referrer">/);
  assert.doesNotMatch(read("sitemap.xml"), /details/);
});

test("counts: the live site only, never with Global Privacy Control, and each page says which visit it is", () => {
  const js = read("js/count.js");
  assert.match(js, /host !== "www\.subjectmedias\.com" && host !== "subjectmedias\.com"/);
  assert.match(js, /globalPrivacyControl === true/);
  assert.doesNotMatch(js, /document\.cookie|localStorage|sessionStorage|indexedDB/);
  assert.match(read("index.html"), /<body data-count="visit_home">/);
  assert.match(read("fellowship.html"), /<body data-count="visit_fellowship">/);
  assert.doesNotMatch(read("details.html"), /count\.js/);
});

// One athlete's game is booked and paid on Kyron's SportsClippers page, at
// that page's prices. Change a price there, change it here (and here).
const SC_BOOK = "https://www.sportsclippers.com/creators/Kyron";
const SC_PACKAGES = [["Photos", "50"], ["Video", "100"], ["Bundle", "125"], ["Mixtape", "150"], ["Full bundle", "250"]];

test("packages: the SportsClippers page's five, at its prices, on computers, phones and in the search data", () => {
  const html = read("index.html");
  const cards = [...html.matchAll(/<article class="plan">\s*<h3>([^<]+)<\/h3>\s*<p class="price"><sup>\$<\/sup><b>(\d+)<\/b><\/p>/g)].map((m) => [m[1], m[2]]);
  assert.deepEqual(cards, SC_PACKAGES, "the computer price cards");
  const phone = [...html.matchAll(/<span class="dk-p-name">([^<]+)<\/span><span class="dk-p-what">[^<]+<\/span><span class="dk-p-price">\$(\d+)<\/span>/g)].map((m) => [m[1], m[2]]);
  assert.deepEqual(phone, SC_PACKAGES, "the phone prices screen");
  const ld = JSON.parse(/<script type="application\/ld\+json">\s*([\s\S]*?)\s*<\/script>/.exec(html)[1]);
  assert.deepEqual(ld.makesOffer.map((o) => [o.name.replace(/ package$/, ""), o.price, o.url]), SC_PACKAGES.map(([n, p]) => [n, p, SC_BOOK]));
  // "From $50." in the search text, the hero and the first phone screen: the Photos package's price.
  const from = [...html.matchAll(/From \$(\d+)\./g)].map((m) => m[1]);
  assert.deepEqual(from, ["50", "50", "50", "50"]);
  // The old packages and their prices are gone.
  assert.doesNotMatch(html, /\$49(?!9)|\$99\.99|\$139|[Ee]lite|Most booked|data-package=/);
});

test("packages: every booking link opens the SportsClippers page in a new tab and counts as a Buy tap", () => {
  const html = read("index.html");
  const links = [...html.matchAll(/<a [^>]*data-sc-book[^>]*>/g)].map((m) => m[0]);
  // The header, the computer hero, the five cards, the note by the form, and
  // on phones the first screen, the five packages and the booking screen.
  assert.equal(links.length, 15);
  for (const a of links) {
    assert.ok(a.includes(`href="${SC_BOOK}"`), a);
    assert.ok(a.includes('target="_blank"') && a.includes('rel="noopener"'), a);
  }
  for (const label of ["head-cta", "dk-big"]) assert.ok(links.some((a) => a.includes(label)), label);
  // Nothing else that says "Book coverage" opens our request form.
  for (const m of html.matchAll(/<a [^>]*>Book coverage<\/a>/g)) assert.match(m[0], /data-sc-book/, m[0]);
  const js = read("js/count.js");
  assert.match(js, /var BUY = '\[data-sc-book\], /);
  assert.match(js, /if \(t\.closest\(BUY\)\) count\("buy_tap"\);\s*else if/);
});

test("the request form: teams, events, the transcript and not-sure, never a package SportsClippers sells", () => {
  const html = read("index.html"), js = read("js/site.js");
  const sel = /<select class="select" name="package">([\s\S]*?)<\/select>/.exec(html)[1];
  assert.deepEqual([...sel.matchAll(/<option value="([a-z]+)">/g)].map((m) => m[1]), ["unsure", "transcript", "team", "event"]);
  // The transcript is $499.99 everywhere on the page, the same as on Subject
  // Report. Its button opens this form, and no Stripe link is offered until
  // there's one that charges that price.
  assert.equal([...html.matchAll(/249\.99/g)].length, 0, "the old transcript price is gone");
  assert.equal([...html.matchAll(/499\.99/g)].length, 3);
  assert.match(html, /href="#book" data-kind="athlete" data-pick="transcript"/);
  assert.doesNotMatch(html + js, /https:\/\/buy\.stripe\.com\/(?!<)/, "no Stripe link");
  assert.doesNotMatch(js, /pay_now|PRICES|smOffer|offer:/);
});

test("the 10% first-package offer is off: SportsClippers' checkout can't take it", () => {
  assert.ok(!fs.existsSync(path.join(ROOT, "js/offer.js")));
  for (const f of ["index.html", "fellowship.html", "css/site.css", ...fs.readdirSync(path.join(ROOT, "js")).map((f) => "js/" + f)]) {
    assert.doesNotMatch(read(f), /offer\.js|first10|10% off|\.offer[\s{-]/, f);
  }
});

// The browser protections on the site's own pages, files and functions. The
// TOJ app's pages the site passes through (/m/, /c/, the creator API) send
// their own, stricter ones (the family pages' no-referrer keeps their links'
// tokens private), so this rule leaves them alone.
test("browser protections: on the site's own paths, never on the app's pages it passes through", () => {
  const rule = JSON.parse(read("vercel.json")).headers.find((h) => h.headers.some((x) => x.key === "X-Frame-Options"));
  assert.ok(rule, "the rule is there");
  const set = Object.fromEntries(rule.headers.map((x) => [x.key, x.value]));
  assert.deepEqual(set, {
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Content-Security-Policy": "frame-ancestors 'none'",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
  });
  // No path-to-regexp parameters in it, so as a regular expression it matches
  // what Vercel matches.
  assert.equal(rule.source, "/((?!m(?:/|$)|c/|api/creators/public(?:/|$)).*)");
  const covers = (p) => new RegExp("^" + rule.source + "$").test(p);
  for (const p of ["/", "/fellowship", "/details", "/index.html", "/js/site.js", "/css/site.css", "/media/v2/og.jpg", "/api/book", "/api/stripe-webhook", "/robots.txt", "/c", "/creators", "/media", "/mail"]) assert.ok(covers(p), p);
  // /m/:path* and /api/creators/public/:path* match with no segment too.
  for (const p of ["/m", "/m/", "/m/lima-2027", "/m/lima-2027/clips", "/c/kyron", "/api/creators/public", "/api/creators/public/", "/api/creators/public/kyron"]) assert.ok(!covers(p), p);
  for (const r of JSON.parse(read("vercel.json")).rewrites.filter((x) => /^https:/.test(x.destination) && x.source !== "/api/sm/site/count")) assert.ok(!covers(r.source.replace(/:[a-z]+\*?/g, "x")), `the app's page ${r.source} keeps its own headers`);
});

test("the pages only claim what a crew has on file when a family asks", () => {
  const home = read("index.html"), fellow = read("fellowship.html");
  assert.doesNotMatch(home, /screened|Everyone we put on a crew has/i);
  assert.match(home, /Know who's filming\./);
  // What a creator needs before they can work stays on the fellowship page.
  assert.match(fellow, /Your contract, a background check and minor-safety training\. Each has to be less than a year old/);
  assert.doesNotMatch(fellow, /(a|every|next to a) screened lead/i);
});
