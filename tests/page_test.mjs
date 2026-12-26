// The settings page inside a running Tiny Tiny RSS (smoke_test.sh starts it), in light and dark, with pictures.
//     node tests/page_test.mjs <address of Tiny Tiny RSS> <folder for pictures>
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import puppeteer from "puppeteer-core";

const [rss, out] = process.argv.slice(2);
const axe = fs.readFileSync(createRequire(import.meta.url).resolve("axe-core/axe.min.js"), "utf8");
fs.mkdirSync(out, { recursive: true });
let failed = 0;
function check(what, ok, got) {
	console.log((ok ? "ok   " : "FAIL ") + what + (ok ? "" : `: got ${JSON.stringify(got)}`));
	if (!ok) failed++;
}

const chrome = [process.env.CHROME, "/usr/bin/google-chrome", "/usr/bin/chromium"].find((c) => c && fs.existsSync(c));
const browser = await puppeteer.launch({ executablePath: chrome, headless: true, args: ["--no-sandbox"] });
const page = await browser.newPage();
page.setDefaultTimeout(20000);
try {
	await page.setViewport({ width: 1000, height: 2000, deviceScaleFactor: 2 });
	await page.goto(rss + "/index.php");
	await page.waitForSelector("input[name=login]", { visible: true });
	await page.type("input[name=login]", "admin");
	await page.type("input[name=password]", "test-pass");
	await Promise.all([page.waitForNavigation(), page.keyboard.press("Enter")]);

	for (const scheme of ["light", "dark"]) {
		await page.emulateMediaFeatures([{ name: "prefers-color-scheme", value: scheme }]);
		await page.goto(rss + "/prefs.php");
		await page.waitForFunction(() => window.dijit?.byId("feedsTab") && !document.querySelector("#overlay")?.offsetHeight);
		await page.evaluate(() => dijit.byId("pref-tabs").selectChild(dijit.byId("feedsTab")));
		await page.waitForSelector(".fu-cf");
		await page.evaluate(() => [...document.querySelectorAll("#feedsTab .dijitTab")]
			.find((tab) => tab.innerText.includes("Plugins")).click());
		await page.waitForSelector("#fu_flaresolverr_url", { visible: true });
		for (const [label, id, part] of [["Test connection", "fu_flaresolverr_result", "answered in"],
			["Scan feeds", "fu_scan_result", "behind Cloudflare"]]) {
			await page.evaluate((text) => [...document.querySelectorAll(".fu-cf .dijitButtonNode")]
				.find((b) => b.innerText.trim() === text).click(), label);
			const ok = await page.waitForFunction((i, p) => document.getElementById(i).innerText.includes(p), {}, id, part)
				.then(() => true, () => false);
			check(`${scheme}: ${label} works in the page`, ok, await page.$eval("#" + id, (e) => e.innerText));
		}
		// fields of one row start and end together
		const boxes = await page.$$eval(".fu-cf .fu-grid .fu-field:not(.fu-wide) .dijitSelect", (all) =>
			all.map((e) => e.getBoundingClientRect()).map((b) => [Math.round(b.top), Math.round(b.width)]));
		check(`${scheme}: fields line up`, boxes.length === 2 && Math.abs(boxes[0][0] - boxes[1][0]) < 2 &&
			Math.abs(boxes[0][1] - boxes[1][1]) < 2, boxes);
		// Tiny Tiny RSS's own controls are left out, they can't be fixed here
		await page.evaluate(axe);
		const { violations } = await page.evaluate(() => axe.run({ include: [".fu-cf"], exclude: [".fu-cf .dijit"] }));
		check(`${scheme}: axe-core finds nothing in the plugin's page`, violations.length === 0,
			violations.map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => n.html.slice(0, 160)).join(" | ")}`));
		const clip = await page.evaluate(() => {
			const box = document.querySelector(".fu-cf").getBoundingClientRect();
			return { x: box.x - 16, y: box.y - 40, width: box.width + 32, height: box.height + 52 };
		});
		await page.screenshot({ path: path.join(out, `settings-${scheme}.png`), clip });
		await page.evaluate(() => { document.querySelector(".fu-cf details").open = true; });
		await page.screenshot({ path: path.join(out, `advanced-${scheme}.png`) });
	}
} catch (error) {
	check("the settings page opens", false, error.message);
	await page.screenshot({ path: path.join(out, "failed.png") });
} finally {
	await browser.close();
}
process.exit(failed ? 1 : 0);
