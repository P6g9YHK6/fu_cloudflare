Plugins.Fu_Cloudflare = {

	// Titles and errors come from other servers
	esc: function(text) {
		var div = document.createElement("div");
		div.innerText = text === undefined || text === null ? "" : text;
		return div.innerHTML;
	},

	resetFlareSolverrSession: function() {
		Notify.progress('Resetting FlareSolverr session...', true);

		xhr.post("backend.php", {
			op: "PluginHandler",
			plugin: "fu_cloudflare",
			method: "resetSession"
		}, function(reply) {
			var div = document.getElementById("fu_session_result");

			try {
				var result = JSON.parse(reply);

				Notify.close();

				if (result.success) {
					document.getElementById("fu_session_status").innerText = result.session ? "Active" : "None";
					div.innerHTML = "<div class='notice alert alert-info'>" +
						(result.session
							? "<strong>Session created:</strong> " + Plugins.Fu_Cloudflare.esc(result.session)
							: "<strong>" + result.message + "</strong>") +
						"</div>";
				} else {
					div.innerHTML = "<div class='notice alert alert-warning'>" +
						"<strong>Error:</strong> " + Plugins.Fu_Cloudflare.esc(result.error) +
						"</div>";
				}
			} catch(e) {
				div.innerHTML = "<div class='notice alert alert-warning'>" + Plugins.Fu_Cloudflare.esc(reply) + "</div>";
			}
		});
	},

	testFetchFeed: function() {
		Notify.progress('Fetching feed via FlareSolverr...', true);

		var url = document.getElementById("fu_test_url").value;
		if (!url) {
			Notify.close();
			document.getElementById("fu_test_result").innerHTML = "<div class='notice alert alert-warning'>Please enter a URL.</div>";
			return;
		}

		xhr.post("backend.php", {
			op: "PluginHandler",
			plugin: "fu_cloudflare",
			method: "testFetchFeed",
			test_url: url
		}, function(reply) {
			var div = document.getElementById("fu_test_result");

			Notify.close();

			try {
				var result = JSON.parse(reply);
				var borderColor = "#ddd";
				var hasError = false;

				if (!result.success) {
					borderColor = "#d9534f";
					hasError = true;
				}

				var html = "<div style='font-family: monospace; font-size: 11px; line-height: 1.6; background: #fafafa; border: 1px solid " + borderColor + "; border-radius: 4px; padding: 8px 10px; max-height: 350px; overflow-y: auto'>";

				if (result.steps) {
					for (var i = 0; i < result.steps.length; i++) {
						var s = result.steps[i];
						var color = "#333";
						if (s.step === "Error") color = "#b02a26";
						else if (s.step === "Skipped") color = "#666";
						else if (s.step === "Result" && s.detail.indexOf("FAILED") !== -1) color = "#b02a26";
						else if (s.step === "Result" && s.detail.indexOf("WARNING") !== -1) color = "#855700";
						else if (s.step === "Result" && s.detail.indexOf("SUCCESS") !== -1) color = "#2b7a2b";
						var label = "◆ " + s.step;
						if (s.time !== undefined) label += " [" + s.time.toFixed(2) + "s]";
						html += "<div style='color: " + color + "'>" +
							"<strong>" + label + ":</strong> " + Plugins.Fu_Cloudflare.esc(s.detail) +
							"</div>";
					}
				}

				html += "</div>";

				div.innerHTML = html;
			} catch(e) {
				div.innerHTML = "<div class='notice alert alert-warning'>" + Plugins.Fu_Cloudflare.esc(reply) + "</div>";
			}
		});
	},

	scanFeeds: function() {
		Notify.progress('Scanning all feeds for Cloudflare challenges...', true);

		xhr.post("backend.php", {
			op: "PluginHandler",
			plugin: "fu_cloudflare",
			method: "scanFeeds"
		}, function(reply) {
			var div = document.getElementById("fu_scan_result");

			Notify.close();

			try {
				var result = JSON.parse(reply);

				if (result.success && result.feeds) {
					var html = "<table class='prefFeedList' style='width: auto'>" +
						"<tr><th>Feed</th><th>HTTP</th><th>Challenge</th><th>Challenged</th><th>OK</th><th>Errors</th><th>Ratelimited</th><th>Direct</th><th>Override</th></tr>";

					for (var i = 0; i < result.feeds.length; i++) {
						var f = result.feeds[i];
						var challenge = f.is_cloudflare ?
							"<span class='text-warning'>Yes</span>" :
							"<span class='text-success'>No</span>";
						var challenged = f.challenge_count > 0 ?
							"<span class='text-warning'>" + f.challenge_count + "</span>" :
							"<span class='text-muted'>0</span>";
						var status;
						if (f.excluded) {
							status = "<span class='text-warning'>Excluded</span>";
						} else if (f.already_enabled) {
							status = "<span class='text-success'>Include</span>";
						} else {
							status = "<span class='text-muted'>Default</span>";
						}
						html += "<tr>" +
							"<td>" + Plugins.Fu_Cloudflare.esc(f.title) + "</td>" +
							"<td>" + f.http_code + "</td>" +
							"<td>" + challenge + "</td>" +
							"<td>" + challenged + "</td>" +
							"<td>" + f.ok_count + "</td>" +
							"<td>" + (f.failed_count > 0 ? "<span class='text-error'>" + f.failed_count + "</span>" : "0") + "</td>" +
							"<td>" + f.ratelimited_count + "</td>" +
							"<td>" + f.nochallenge_count + "</td>" +
							"<td>" + status + "</td>" +
							"</tr>";
					}

					html += "</table>" +
						"<p class='text-muted'>Scanned " + result.feeds.length + " feeds.</p>";
					div.innerHTML = html;
				} else {
					div.innerHTML = "<div class='notice alert alert-warning'>" +
						Plugins.Fu_Cloudflare.esc(result.error || "Scan failed.") +
						"</div>";
				}
			} catch(e) {
				div.innerHTML = "<div class='notice alert alert-warning'>" + Plugins.Fu_Cloudflare.esc(reply) + "</div>";
			}
		});
	},

	testFlareSolverr: function() {
		Notify.progress('Testing FlareSolverr...', true);

		xhr.post("backend.php", {
			op: "PluginHandler",
			plugin: "fu_cloudflare",
			method: "testFlareSolverr"
		}, function(reply) {
			var div = document.getElementById("fu_flaresolverr_result");

			Notify.close();

			try {
				var result = JSON.parse(reply);

				if (result.success) {
					div.innerHTML = "<div class='notice alert alert-info'>" +
						"<strong>FlareSolverr is reachable!</strong> " +
						"v" + Plugins.Fu_Cloudflare.esc(result.version) + ", " +
						result.time + "s response time" +
						"</div>";
				} else {
					div.innerHTML = "<div class='notice alert alert-warning'>" +
						"<strong>Error:</strong> " + Plugins.Fu_Cloudflare.esc(result.error) +
						"</div>";
				}
			} catch(e) {
				div.innerHTML = "<div class='notice alert alert-warning'>" + Plugins.Fu_Cloudflare.esc(reply) + "</div>";
			}
		});
	},

	resetStats: function() {
		Notify.progress('Resetting statistics...', true);

		xhr.post("backend.php", {
			op: "PluginHandler",
			plugin: "fu_cloudflare",
			method: "resetStats"
		}, function(reply) {
			var div = document.getElementById("fu_reset_stats_result");

			Notify.close();

			try {
				var result = JSON.parse(reply);

				if (result.success) {
					["fu_stat_ok", "fu_stat_challenge", "fu_stat_failed", "fu_stat_ratelimited"].forEach(function(id) {
						document.getElementById(id).innerText = "0";
					});
					div.innerHTML = "";
				} else {
					div.innerHTML = "<div class='notice alert alert-warning'>" +
						"<strong>Error:</strong> " + Plugins.Fu_Cloudflare.esc(result.error) +
						"</div>";
				}
			} catch(e) {
				div.innerHTML = "<div class='notice alert alert-warning'>" + Plugins.Fu_Cloudflare.esc(reply) + "</div>";
			}
		});
	},

	resetFeedOverride: function(feedId, el) {
		if (!confirm('Reset this feed to default? This clears its include/exclude override, challenge count, and any stored cookies/session for it.')) {
			return;
		}

		Notify.progress('Resetting feed...', true);

		xhr.post("backend.php", {
			op: "PluginHandler",
			plugin: "fu_cloudflare",
			method: "resetFeedOverride",
			feed_id: feedId
		}, function(reply) {
			Notify.close();

			try {
				var result = JSON.parse(reply);

				if (result.success) {
					var li = el.closest("li");
					if (li) li.remove();
				} else {
					alert("Error: " + result.error);
				}
			} catch(e) {
				alert(reply);
			}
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
