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
						if (s.step === "Error") color = "#d9534f";
						else if (s.step === "Skipped") color = "#888";
						else if (s.step === "Result" && s.detail.indexOf("FAILED") !== -1) color = "#d9534f";
						else if (s.step === "Result" && s.detail.indexOf("WARNING") !== -1) color = "#f0ad4e";
						else if (s.step === "Result" && s.detail.indexOf("SUCCESS") !== -1) color = "#5cb85c";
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

	// checkVersion: function() { ... }, // removed for production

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
	}
};
