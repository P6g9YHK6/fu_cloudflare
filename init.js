Plugins.Fu_Cloudflare = {

	// Titles and errors come from other servers
	esc: function(text) {
		var div = document.createElement("div");
		div.innerText = text === undefined || text === null ? "" : text;
		return div.innerHTML;
	},

	// Runs a method of init.php, show(result) returns the HTML of its answer
	run: function(progress, params, id, show) {
		var self = this;
		Notify.progress(progress, true);

		xhr.post("backend.php", Object.assign({op: "PluginHandler", plugin: "fu_cloudflare"}, params), function(reply) {
			var result;
			Notify.close();
			try {
				result = JSON.parse(reply);
			} catch (e) {
				result = {success: false, error: reply};
			}

			var html = show(result);
			if (html === undefined) html = self.esc(result.error || "No answer.");
			var div = document.getElementById(id);
			if (div) {
				div.className = "fu-result " + (result.success ? "fu-good" : "fu-bad");
				div.innerHTML = html;
			}
		});
	},

	testFlareSolverr: function() {
		var self = this;
		this.run("Testing FlareSolverr...", {method: "testFlareSolverr"}, "fu_flaresolverr_result", function(result) {
			if (result.success) {
				return "FlareSolverr " + self.esc(result.version) + " answered in " + self.esc(result.time) + " seconds.";
			}
		});
	},

	testFetchFeed: function() {
		var self = this;
		var url = document.getElementById("fu_test_url").value;
		this.run("Fetching the feed...", {method: "testFetchFeed", test_url: url}, "fu_test_result", function(result) {
			if (result.steps) {
				return "<ol class='fu-steps'>" + result.steps.map(function(s) {
					return "<li><b>" + self.esc(s.step) + "</b><span>" + self.esc(s.detail) +
						(s.time ? " (" + s.time.toFixed(1) + " s)" : "") + "</span></li>";
				}).join("") + "</ol>";
			}
		});
	},

	resetFlareSolverrSession: function() {
		this.run("Starting over...", {method: "resetSession"}, "fu_session_result", function(result) {
			if (result.success) {
				return result.session ? "Cleared, a new browser is ready." : "Cleared. FlareSolverr started no new browser, test the connection.";
			}
		});
	},

	resetStats: function() {
		this.run("Resetting the counts...", {method: "resetStats"}, "fu_reset_stats_result", function(result) {
			if (result.success) {
				["ok", "challenge", "failed", "ratelimited"].forEach(function(name) {
					document.getElementById("fu_stat_" + name).innerText = "0";
				});
				return "";
			}
		});
	},

	scanFeeds: function() {
		var self = this;
		this.run("Scanning the feeds...", {method: "scanFeeds"}, "fu_scan_result", function(result) {
			if (!result.feeds) return;

			var blocked = result.feeds.filter(function(f) { return f.is_cloudflare; }).length;
			var columns = ["Challenges", "Solved", "Errors", "Skipped", "Direct"];
			return "<p>" + blocked + " of " + result.feeds.length + " feeds are behind Cloudflare.</p>" +
				"<div class='fu-table' tabindex='0' role='region' aria-label='Scan result'><table>" +
				"<tr><th>Feed</th><th>Cloudflare</th><th>FlareSolverr</th>" + columns.map(function(name) {
					return "<th class='fu-num'>" + name + "</th>";
				}).join("") + "</tr>" +
				result.feeds.map(function(f) {
					var answer = f.is_cloudflare ? "<span class='fu-is-bad'>Yes</span>" :
						f.http_code === 200 ? "<span class='fu-is-good'>No</span>" : "No (HTTP " + self.esc(f.http_code) + ")";
					var counts = [f.challenge_count, f.ok_count, f.failed_count, f.ratelimited_count, f.nochallenge_count];
					return "<tr><td>" + self.esc(f.title) + "</td><td>" + answer + "</td><td>" +
						(f.excluded ? "Never" : f.already_enabled ? "Always" : "Automatic") + "</td>" +
						counts.map(function(n) { return "<td class='fu-num'>" + self.esc(n) + "</td>"; }).join("") + "</tr>";
				}).join("") + "</table></div>";
		});
	},

	resetFeedOverride: function(feedId, el) {
		if (!confirm("Reset this feed? This forgets its choice, counts, cookies and browser.")) return;

		this.run("Resetting the feed...", {method: "resetFeedOverride", feed_id: feedId}, "", function(result) {
			if (result.success) {
				el.closest("tr").remove();
			} else {
				Notify.error(result.error);
			}
			return "";
		});
	},

	versionTap: function() {
		var now = Date.now();
		this.taps = now - (this.lastTap || 0) < 600 ? this.taps + 1 : 1;
		this.lastTap = now;
		if (this.taps === 7) {
			this.taps = 0;
			this.justAMoment();
		}
	},

	// Changes nothing: closed by Esc, Close or seven seconds without a tap
	justAMoment: function() {
		var calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
		var sky = document.createElement("div");
		sky.setAttribute("aria-hidden", "true");
		sky.style.cssText = "position:fixed;inset:0;z-index:100000;overflow:hidden;background:#16324a;color:#fff;opacity:0;" +
			"transition:opacity .4s;font:16px/1.5 sans-serif;text-align:center;user-select:none";
		sky.innerHTML = "<div style='position:absolute;top:12%;width:100%'><b style='font-size:26px'>Just a moment...</b><br>" +
			"<span>Checking that this feed reader is human</span></div>" +
			"<div style='position:absolute;bottom:8%;width:100%'>Close</div>";
		var text = sky.querySelector("span"), popped = 0, idle, clouds;

		function close() {
			clearTimeout(idle);
			clearInterval(clouds);
			document.removeEventListener("keydown", keys, true);
			sky.style.opacity = 0;
			setTimeout(function() { sky.remove(); }, 400);
		}
		function keys(event) {
			if (event.key === "Escape") {
				event.stopPropagation();
				close();
			}
		}
		function wait() {
			clearTimeout(idle);
			idle = setTimeout(close, 7000);
		}
		function pop(cloud) {
			if (cloud.dataset.popped) return;
			cloud.dataset.popped = 1;
			popped++;
			cloud.firstChild.textContent = "\u2714";
			cloud.style.opacity = 0;
			text.innerText = popped + (popped === 1 ? " challenge solved" : " challenges solved") +
				(popped > 9 ? ", definitely not a human" : "");
			setTimeout(function() { cloud.remove(); }, 600);
		}
		function drift() {
			var cloud = document.createElement("div");
			var x = 5 + Math.random() * 75;
			cloud.innerHTML = "<span style='display:inline-block;width:26px;height:26px;line-height:26px;border:2px solid #16324a;" +
				"border-radius:4px;background:#fff;color:#2b7a2b;vertical-align:middle'></span> not a robot";
			cloud.style.cssText = "position:absolute;padding:16px 26px;border-radius:40px;background:#f6a04d;color:#16324a;" +
				"cursor:pointer;transition:opacity .5s,transform 9s linear;left:" + x + "%;top:" + (28 + Math.random() * 45) + "%";
			sky.appendChild(cloud);
			if (!calm) {
				setTimeout(function() { cloud.style.transform = "translateX(" + (x < 40 ? 45 : -45) + "vw)"; }, 30);
			}
			cloud.onclick = function(event) {
				event.stopPropagation();
				wait();
				pop(cloud);
			};
			setTimeout(function() { cloud.remove(); }, 9000);
			return cloud;
		}

		sky.lastChild.onclick = close;
		sky.onclick = wait;
		document.addEventListener("keydown", keys, true);
		document.body.appendChild(sky);
		setTimeout(function() { sky.style.opacity = 1; }, 20);
		// the first one solves itself, to show what to do
		var first = drift();
		setTimeout(function() { pop(first); }, 1500);
		clouds = setInterval(drift, 1100);
		wait();
	}
};
