/* eslint-disable @typescript-eslint/no-require-imports */
const assert = require("node:assert/strict");
const { chromium } = require("playwright-core");

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH, chromiumSandbox: true });
  try {
    for (const width of [390, 1440]) {
      const context = await browser.newContext({
        baseURL: "http://127.0.0.1:3177", viewport: { width, height: 844 },
        isMobile: width < 500, hasTouch: width < 500,
      });
      const page = await context.newPage();
      page.setDefaultTimeout(15000);
      const errors = [];
      page.on("pageerror", error => errors.push(error.message.slice(0, 120)));
      await page.addInitScript(() => {
        window.metrics = { lcp: 0, cls: 0, maxEvent: 0 };
        for (const type of ["largest-contentful-paint", "layout-shift", "event"]) {
          new PerformanceObserver(list => {
            for (const e of list.getEntries()) {
              if (type === "largest-contentful-paint") window.metrics.lcp = Math.round(e.startTime);
              if (type === "layout-shift" && !e.hadRecentInput) window.metrics.cls += e.value;
              if (type === "event" && e.interactionId) window.metrics.maxEvent = Math.max(window.metrics.maxEvent, e.duration);
            }
          }).observe({ type, buffered: true, durationThreshold: 16 });
        }
      });
      const client = await context.newCDPSession(page);
      if (width < 500) {
        await client.send("Network.enable");
        await client.send("Network.emulateNetworkConditions", {
          offline: false, latency: 100, downloadThroughput: 500000, uploadThroughput: 125000
        });
      }
      for (const path of ["/", "/", "/find-my-type", "/taste-analysis"]) {
        await page.goto(path, { waitUntil: "domcontentloaded", timeout: 45000 });
        await page.waitForTimeout(3500);
        const stats = await page.evaluate(() => ({
          ...window.metrics, overflow: document.documentElement.scrollWidth - innerWidth,
          dom: Math.round(performance.getEntriesByType("navigation")[0].domContentLoadedEventEnd),
          bytes: performance.getEntriesByType("resource").reduce((n, r) => n + r.transferSize, 0)
        }));
        console.log("SCREEN", width, path, JSON.stringify(stats));
        assert.ok(stats.overflow <= 1);
        if (path === "/find-my-type") {
          const tv = page.getByRole("button", {name: /^TV Shows$/i}).last();
          if (width < 500) await tv.tap(); else await tv.click();
          const box = page.getByPlaceholder(/Ask CINNOIR/i);
          await box.fill("detectives");
          const request = page.waitForRequest(r => r.url().includes("/api/media/find-my-type") &&
            r.method() === "POST" && r.postDataJSON()?.naturalQuery === "detectives");
          await box.press("Enter");
          assert.equal((await request).postDataJSON().mediaType, "tv");
          console.log("TV query submitted", width, await page.evaluate(() => window.metrics));
        }
      }
      let attempts = 0;
      await page.route("**/api/media/recommendations?*", route => {
        attempts++;
        return route.fulfill(attempts === 1 ? {status: 503, json: {error:"fixture"}} :
          {json:{recommendations:{movies:[],tvShows:[],hiddenGems:[],strongestMatches:[],outsideUsualTaste:[]}}});
      });
      await page.getByRole("button", {name:/Tailored Recommendations/i}).click();
      const retry = page.getByRole("button", {name:/Retry Recommendation Engine/i});
      await retry.waitFor();
      await page.waitForTimeout(1000);
      assert.equal(attempts, 1);
      await Promise.all([page.waitForResponse(r => r.url().includes("/api/media/recommendations") && r.ok()), retry.click()]);
      await retry.waitFor({state:"hidden"});
      assert.equal(attempts, 2);
      console.log("Retry recovered", width);
      await page.waitForFunction(() => !!navigator.serviceWorker.controller);
      const paths = await page.evaluate(async () => (await Promise.all((await caches.keys()).map(async k =>
        (await (await caches.open(k)).keys()).map(r => new URL(r.url).pathname)))).flat());
      assert.ok(paths.every(p => !p.startsWith("/api/") && !p.startsWith("/profile")));
      await context.setOffline(true);
      await page.goto("/discover");
      await page.getByText(/currently offline/i).waitFor();
      await context.setOffline(false);
      await page.getByRole("button", {name:/Retry Connection/i}).click();
      await page.getByText(/currently offline/i).waitFor({state:"hidden"});
      console.log("Offline fallback and reconnect", width, paths.length, errors);
      assert.deepEqual(errors, []);
      await context.close();
    }
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
