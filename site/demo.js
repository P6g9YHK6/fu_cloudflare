// Plays Tiny Tiny RSS and FlareSolverr for the plugin's own page and script. Everything stays in this page.
(function () {
	"use strict";

	const $ = (selector, root = document) => root.querySelector(selector);
	const pane = $("#settings");
	const form = $("form", pane);
	const editor = $("#editor");
	const wait = (ms) => new Promise((done) => setTimeout(done, ms));
	const feeds = JSON.parse($("#feeds").textContent).map((feed) => ({
		...feed, choice: "", ok: feed.challenged, failed: 0, direct: feed.cloudflare ? 0 : 38,
	}));
	let settings = {};
	let session = "";

	window.Notify = {
		show(text) { $("#toast").textContent = text; $("#toast").className = "on"; clearTimeout(this.timer); },
		progress(text) { this.show(text); },
		info(text) { this.show(text); this.timer = setTimeout(() => this.close(), 3000); },
		error(text) { this.info("Error: " + text); },
		close() { $("#toast").className = ""; },
	};

	// Dijit writes its own controls, the demo uses the browser's
	for (const input of pane.querySelectorAll("input:not([type])")) {
		input.type = input.getAttribute("dojoType").includes("Number") ? "number" : "text";
		if (input.type === "number") input.step = input.name === "retry_base_delay" ? 0.1 : 1;
	}
	for (const button of pane.querySelectorAll("button:not([type])")) button.type = "button";
	for (const field of document.querySelectorAll("fieldset")) {
		const input = $("select, input", field);
		if (!input || field.querySelector(".checkbox")) continue;
		input.setAttribute("aria-label", $("label", field).firstChild.textContent.trim().replace(/:$/, ""));
	}
	$("#fu_test_url").setAttribute("aria-label", "Feed address to test");
	$("#fu_test_url").value = $("#fu_test_url").placeholder = feeds[0].feed_url;

	// scrolls sideways on a phone, also with the keyboard
	for (const [name, value] of [["tabindex", "0"], ["role", "region"], ["aria-label", "Scan result"]]) {
		$("#fu_scan_result").setAttribute(name, value);
	}

	const values = () => Object.fromEntries(new FormData(form));
	settings = values();

	// The page's own submit handler, written for Dojo
	const submit = new Function("evt", $("script", form).textContent);
	form.addEventListener("submit", (event) => submit.call({ validate: () => form.checkValidity(), getValues: values }, event));

	const solverUp = () => /^https?:\/\/.+/.test(settings.flaresolverr_url);
	const newSession = () => "demo-" + Math.random().toString(16).slice(2, 10);

	function testFetch(url) {
		const feed = feeds.find((f) => f.feed_url === url);
		const blocked = !feed || feed.cloudflare;
		const steps = [];
		let time = 0;
		const step = (name, detail, seconds) => steps.push({ step: name, detail, time: (time += seconds) });
		step("Configuration", `target=${url}, flaresolverr=${settings.flaresolverr_url}, mode=${settings.mode}, connection_mode=${settings.connection_mode}`, 0);
		if (settings.mode === "disabled") {
			step("Skipped", "Plugin is disabled (mode=disabled). Feed not fetched via FlareSolverr.", 0);
			return { success: true, steps };
		}
		if (settings.mode === "auto") {
			step("Feed", "mode=auto: probing URL for Cloudflare detection...", 0);
			if (!blocked) {
				step("Probe", `No Cloudflare detected, probe returned 18211 bytes (title: "${feed.title}"). Would return directly without FlareSolverr.`, 0.31);
				return { success: true, steps };
			}
			step("Probe", "Cloudflare challenge detected. Would route to FlareSolverr.", 0.22);
		}
		if (settings.connection_mode === "stateless") {
			step("Stateless", "connection_mode=stateless: fresh browser each request, no session.", 0);
		} else {
			session = session || newSession();
			step(settings.connection_mode === "cookies" ? "Cookies" : "Session", `Session ${session} (warmed up)`, 1.4);
		}
		step("Fetch", `Fetching via FlareSolverr (timeout=${settings.max_timeout / 1000}s)...`, 0);
		step("Fetch", "Attempt 1: HTTP 200, 48213 bytes, cookies=2: OK", 6.8);
		step("Result", `HTTP 200, 48213 bytes, cookies=2, title="${feed ? feed.title : "A blocked feed"}": SUCCESS`, 0);
		return { success: true, steps };
	}

	const stat = (id, add) => { const e = $("#fu_stat_" + id); e.innerText = +e.innerText + add; };

	const answers = {
		save(data) {
			if (!URL.canParse(data.flaresolverr_url)) return { success: false, error: "Invalid FlareSolverr URL." };
			settings = data;
			return { success: true, message: "Data saved." };
		},
		testFlareSolverr: () => solverUp() ? { success: true, version: "3.4.6", time: 1.12 }
			: { success: false, error: "cURL error: Could not resolve host" },
		testFetchFeed: (data) => testFetch(data.test_url),
		resetSession() {
			session = newSession();
			return { success: true, session, message: "Session/cookies cleared." };
		},
		scanFeeds: () => ({
			success: true,
			feeds: feeds.map((f) => ({
				title: f.title, http_code: f.cloudflare ? 403 : 200, is_cloudflare: f.cloudflare,
				already_enabled: f.choice === "include", excluded: f.choice === "exclude", challenge_count: f.challenged,
				ok_count: f.ok, failed_count: f.failed, ratelimited_count: 0, nochallenge_count: f.direct,
			})),
		}),
		resetStats() {
			for (const f of feeds) Object.assign(f, { ok: 0, failed: 0, direct: 0, challenged: 0 });
			return { success: true };
		},
		resetFeedOverride(data) {
			feeds.find((f) => f.id === +data.feed_id).choice = "";
			return { success: true };
		},
	};

	window.xhr = {
		async post(url, data, done) {
			await wait(matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 500);
			done(JSON.stringify(answers[data.method](data)));
		},
	};

	// The feed editor, opened from the list like in Tiny Tiny RSS
	let edited;
	window.CommonDialogs = {
		editFeed(id) {
			edited = feeds.find((f) => f.id === id);
			$("#editor-title").textContent = edited.title;
			$("select", editor).value = edited.choice;
			editor.showModal();
		},
	};
	editor.addEventListener("close", () => {
		if (editor.returnValue !== "save") return;
		edited.choice = $("select", editor).value;
		const row = [...pane.querySelectorAll("li")].find((li) => li.textContent.includes(edited.feed_url));
		if (row) $("span[title]", row).outerHTML = { include: "<span title='Manually included'>✅</span>",
			exclude: "<span title='Manually excluded'>❌</span>", "": "<span title='Auto-detected'>🔃</span>" }[edited.choice];
		const count = (choice) => feeds.filter((f) => f.choice === choice).length;
		$("ul + p", pane).textContent = `${count("include")} included, ${count("exclude")} excluded, ` +
			`${feeds.filter((f) => f.cloudflare && !f.choice).length} auto-detected`;
		Notify.info(edited.title + ": " + $("select", editor).selectedOptions[0].text.trim());
	});

	// One update, decided like the plugin's hook_fetch_feed
	function update(feed) {
		const id = feed.id;
		const blocked = feed.cloudflare ? "Tiny Tiny RSS gets the challenge page: no new articles" : "Tiny Tiny RSS fetches it";
		if (settings.mode === "disabled") return ["disabled", "=> " + blocked];
		if (feed.choice === "exclude") return [`feed ${id} excluded`, "=> " + blocked];
		if (settings.mode === "per_feed" && feed.choice !== "include") return [`feed ${id} not in enabled list`, "=> " + blocked];
		const lines = [];
		if (settings.mode === "auto") {
			if (feed.choice === "include") {
				lines.push(`feed ${id} manually enabled`);
			} else if (feed.cloudflare) {
				feed.challenged++;
				lines.push(`probe detected Cloudflare on feed ${id}`);
			} else {
				feed.direct++;
				return [`probe clean for feed ${id}, returning directly`, "=> articles updated"];
			}
		}
		lines.push(`fetching feed ${id} via FlareSolverr...`);
		feed.ok++;
		stat("ok", 1);
		return [...lines, `FlareSolverr OK (48213 bytes) for feed ${id}`, "=> articles updated"];
	}

	async function updateAll() {
		const log = $("#log");
		log.textContent = "";
		$("#update").disabled = true;
		for (const feed of feeds) {
			await wait(250);
			log.textContent += feed.title + "\n" +
				update(feed).map((line) => "  " + (line.startsWith("=>") ? line : "fu_cloudflare: " + line)).join("\n") + "\n";
		}
		$("#update").disabled = false;
	}
	$("#update").addEventListener("click", updateAll);

	const show = (element) => element.scrollIntoView({ block: "center",
		behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
	const press = (method) => { const b = $(`button[onclick*="${method}("]`, pane); show(b); b.focus({ preventScroll: true }); b.click(); };
	const tour = {
		connect: () => press("testFlareSolverr"),
		fetch: () => press("testFetchFeed"),
		scan: () => press("scanFeeds"),
		edit: () => CommonDialogs.editFeed(3),
		update: () => { show($("#log")); updateAll(); },
	};
	for (const button of document.querySelectorAll("[data-step]")) {
		button.addEventListener("click", () => tour[button.dataset.step]());
	}
	window.Plugins = {};
})();
