// Goes through the built demo in headless Chrome like a visitor: every step of the tour, saving, the feed editor, the
// easter egg. Light, dark and phone width, with axe-core on the filled page. Pictures go to $SMOKE_OUT when set.
//     php site/build.php _site && node tests/demo_test.mjs _site
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { createRequire } from "node:module";
import puppeteer from "puppeteer-core";

const dir = path.resolve(process.argv[2] || "_site");
const base = "/fu_cloudflare/";
const out = process.env.SMOKE_OUT;
const axe = fs.readFileSync(createRequire(import.meta.url).resolve("axe-core/axe.min.js"), "utf8");
const types = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".svg": "image/svg+xml" };

const server = http.createServer((request, response) => {
	const url = request.url.split("?")[0];
	const asked = path.join(dir, url.slice(base.length) || "index.html");
	const found = url.startsWith(base) && asked.startsWith(dir) && fs.existsSync(asked);
	const file = found ? asked : path.join(dir, "404.html");
	response.writeHead(found ? 200 : 404, { "content-type": types[path.extname(file)] });
	response.end(fs.readFileSync(file));
});
await new Promise((done) => server.listen(0, "127.0.0.1", done));
const origin = `http://127.0.0.1:${server.address().port}`;

let failed = 0;
function check(what, ok, got) {
	console.log((ok ? "ok   " : "FAIL ") + what + (ok ? "" : `: got ${JSON.stringify(got)}`));
	if (!ok) failed++;
}

const chrome = [process.env.CHROME, "/usr/bin/google-chrome", "/usr/bin/chromium"].find((c) => c && fs.existsSync(c));
const browser = await puppeteer.launch({ executablePath: chrome, headless: true, args: ["--no-sandbox"] });
if (out) fs.mkdirSync(out, { recursive: true });

async function open(name, scheme, width) {
	const page = await browser.newPage();
	page.problems = [];
	page.on("pageerror", (error) => page.problems.push(error.message));
	page.on("request", (request) => { if (!request.url().startsWith(origin)) page.problems.push(request.url()); });
	await page.setViewport({ width, height: 900, deviceScaleFactor: width < 500 ? 2 : 1 });
	await page.emulateMediaFeatures([{ name: "prefers-color-scheme", value: scheme },
		{ name: "prefers-reduced-motion", value: "reduce" }]);
	await page.goto(origin + base);
	page.text = (selector) => page.$eval(selector, (e) => e.innerText);
	page.has = async (what, selector, part) => {
		const ok = await page.waitForFunction((s, p) => document.querySelector(s).innerText.includes(p), { timeout: 5000 },
			selector, part).then(() => true, () => false);
		check(`${name}: ${what}`, ok, ok || (await page.text(selector)).slice(0, 300));
	};
	page.step = (step) => page.click(`[data-step=${step}]`);
	page.picture = (file) => out && page.screenshot({ path: path.join(out, `${name}-${file}.png`), fullPage: true });
	return page;
}

try {
	for (const [name, scheme, width] of [["light", "light", 1000], ["dark", "dark", 1000], ["phone", "light", 390]]) {
		const page = await open(name, scheme, width);
		await page.step("connect");
		await page.has("the connection test answers", "#fu_flaresolverr_result", "FlareSolverr is reachable!");
		await page.step("fetch");
		await page.has("a blocked feed is fetched", "#fu_test_result", "SUCCESS");
		await page.step("scan");
		await page.has("the scan lists the feeds", "#fu_scan_result", "Scanned 6 feeds.");

		await page.step("edit");
		await page.select("#editor select", "exclude");
		if (name !== "phone") await page.picture("editor");
		await page.click("#editor button[value=save]");
		await page.step("update");
		await page.has("an update solves the blocked feeds", "#log", "FlareSolverr OK (48213 bytes) for feed 6");
		check(`${name}: and leaves the excluded one alone`, (await page.text("#log")).includes("feed 3 excluded"),
			await page.text("#log"));
		check(`${name}: and the list counts it`, (await page.text("#settings")).includes("1 excluded, 2 auto-detected"));

		const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
		check(`${name}: nothing is wider than the screen`, wide <= 0, wide);
		await page.waitForFunction(() => !document.querySelector("#toast").className);
		await page.evaluate(axe);
		const { violations } = await page.evaluate(() => axe.run());
		check(`${name}: axe-core finds nothing`, violations.length === 0,
			violations.map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => n.html.slice(0, 120)).join(" | ")}`));
		await page.picture("page");
		check(`${name}: no script error, nothing asked from other sites`, page.problems.length === 0, page.problems);
		await page.close();
	}

	const page = await open("usage", "light", 1000);
	await page.select("select[name=mode]", "disabled");
	await page.click("#settings button[type=submit]");
	await page.has("settings are saved", "#toast", "Data saved.");
	await page.step("update");
	await page.has("and followed by the next update", "#log", "fu_cloudflare: disabled");
	await page.$eval("[name=flaresolverr_url]", (e) => { e.value = "nonsense"; });
	await page.click("#settings button[type=submit]");
	await page.has("a wrong address is refused", "#toast", "Invalid FlareSolverr URL.");
	await page.focus(".fu-help");
	check("usage: a help text opens with the keyboard",
		await page.$eval(".fu-help-text", (e) => getComputedStyle(e).display) === "block");

	const egg = () => page.evaluate(() => document.body.innerText.includes("Just a moment..."));
	const version = await page.$(".fu-version span");
	await version.click({ count: 6 });
	check("usage: six taps on the version do nothing", !await egg());
	await new Promise((done) => setTimeout(done, 700));
	for (let i = 0; i < 7; i++) await version.click();
	check("usage: seven do", await egg());
	await page.has("the first cloud solves itself", "body", "1 challenge solved");
	await page.picture("egg");
	await page.keyboard.press("Escape");
	check("usage: Esc closes it", await page.waitForFunction(() => !document.body.innerText.includes("Just a moment..."),
		{ timeout: 2000 }).then(() => true, () => false));

	await page.goto(origin + base + "missing");
	check("usage: a wrong address gets a page with a way back", await page.$(`a[href="${base}"]`) !== null);
} finally {
	await browser.close();
	server.close();
}
console.log(failed ? `${failed} failed` : "all passed");
process.exit(failed ? 1 : 0);
