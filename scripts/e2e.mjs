/**
 * End-to-end test suite: drives a real Chrome against the running app.
 * Usage: npm run test:e2e   (expects the app on http://localhost:3100)
 */
import puppeteer from "puppeteer-core";

const BASE = process.env.E2E_BASE_URL || "http://localhost:3100";
const CHROME =
  process.env.CHROME_PATH || "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";

const MANAGER = { email: "vikram.shetty@crystal.in", pass: "demo1234" };
const EMPLOYEE = { email: "priya.nair@crystal.in", pass: "demo1234" };
const EMPTY_EMPLOYEE = { email: "tanvi.malhotra@crystal.in", pass: "demo1234" };

const results = [];
function record(name, ok, detail = "") {
  results.push({ name, ok: Boolean(ok), detail });
  console.log(`${ok ? "  ✓" : "  ✗"} ${name}${detail ? ` — ${detail}` : ""}`);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitForText(page, text, timeout = 10000) {
  try {
    await page.waitForFunction(
      (t) => (document.body.innerText || "").toLowerCase().includes(t.toLowerCase()),
      { timeout },
      text
    );
    return true;
  } catch {
    return false;
  }
}

async function clickByText(page, selector, text) {
  return page.evaluate(
    (sel, t) => {
      const el = [...document.querySelectorAll(sel)].find((e) =>
        (e.textContent || "").includes(t)
      );
      if (el) {
        el.click();
        return true;
      }
      return false;
    },
    selector,
    text
  );
}

async function login(page, user) {
  await page.goto(`${BASE}/login`, { waitUntil: "networkidle2" });
  if (!new URL(page.url()).pathname.includes("/login")) {
    // already signed in (shared browser cookies) — sign out first
    await logout(page);
    await page.goto(`${BASE}/login`, { waitUntil: "networkidle2" });
  }
  await page.click("#login", { clickCount: 3 });
  await page.type("#login", user.email);
  await page.click("#password", { clickCount: 3 });
  await page.type("#password", user.pass);
  await page.click('button[type="submit"]');
  await page.waitForFunction(() => location.pathname !== "/login", { timeout: 15000 });
  return new URL(page.url()).pathname;
}

async function logout(page) {
  await clickByText(page, "button", "Sign out");
  await page.waitForFunction(() => location.pathname === "/login", { timeout: 15000 });
  return new URL(page.url()).pathname;
}

async function main() {
  console.log(`\nE2E against ${BASE}\n`);

  const browser = await puppeteer.launch({
    executablePath: CHROME,
    headless: "new",
    args: ["--no-sandbox", "--disable-dev-shm-usage"],
  });

  try {
    // ── A. Auth & protection ────────────────────────────────────────────
    console.log("A. Auth & route protection");
    {
      const page = await browser.newPage();
      await page.goto(`${BASE}/`, { waitUntil: "networkidle2" });
      record("Unauthenticated / redirects to /login", page.url().includes("/login"), page.url());

      await page.goto(`${BASE}/manager`, { waitUntil: "networkidle2" });
      record(
        "Unauthenticated /manager redirects with ?next",
        page.url().includes("/login") && page.url().includes("next"),
        page.url()
      );

      await page.goto(`${BASE}/login`, { waitUntil: "networkidle2" });
      await page.type("#login", MANAGER.email);
      await page.type("#password", "definitely-wrong");
      await page.click('button[type="submit"]');
      record(
        "Wrong password shows error alert",
        await waitForText(page, "Invalid email or password", 8000)
      );

      const landed = await login(page, MANAGER);
      record("Manager login lands on /manager", landed === "/manager", landed);
      record(
        "Header shows manager name",
        await waitForText(page, "Vikram Shetty")
      );

      const cookies = await page.cookies();
      const session = cookies.find((c) => c.name === "cp_session");
      record("Session cookie exists", Boolean(session));
      record("Session cookie is httpOnly", session?.httpOnly === true, String(session?.httpOnly));
      record("Session cookie SameSite=Lax", session?.sameSite === "Lax", String(session?.sameSite));

      await page.goto(`${BASE}/login`, { waitUntil: "networkidle2" });
      record(
        "Signed-in user visiting /login bounces to /manager",
        page.url().includes("/manager"),
        page.url()
      );
      await page.close();
    }

    // ── B. Manager dashboard ────────────────────────────────────────────
    console.log("\nB. Manager dashboard");
    let stats = null;
    {
      const page = await browser.newPage();
      await login(page, MANAGER);

      await page.waitForFunction(
        () => !document.body.innerText.includes("Loading…"),
        { timeout: 15000 }
      );
      await sleep(500);

      const statCards = await page.$$eval("main .card p.text-2xl", (els) =>
        els.map((e) => e.textContent.trim())
      );
      stats = statCards.map((s) => (/^\d+$/.test(s) ? Number(s) : null));
      record(
        "Stats render numbers (Reviewed/Pending/Employees)",
        stats[0] !== null && stats[1] !== null && stats[2] === 20,
        JSON.stringify(statCards)
      );
      record(
        "Reviewed + Pending = 20",
        stats[0] + stats[1] === 20,
        `${stats[0]} + ${stats[1]}`
      );

      const rowCount = await page.$$eval("section ul li button", (els) => els.length);
      record("Employee list shows 20 rows", rowCount === 20, String(rowCount));

      const monthValue = await page.$eval("#month", (el) => el.value);
      record(
        "Month defaults to current month",
        monthValue === new Date().toISOString().slice(0, 7),
        monthValue
      );

      // search
      await page.type("#search", "priya");
      await sleep(400);
      const filtered = await page.$$eval("section ul li button", (els) =>
        els.map((e) => e.textContent)
      );
      record(
        "Search 'priya' filters to 1 row",
        filtered.length === 1 && filtered[0].includes("Priya Nair"),
        `${filtered.length} row(s)`
      );

      await page.type("#search", "zzzz");
      await sleep(400);
      record(
        "No-match state appears",
        await waitForText(page, "No employees match", 5000)
      );
      await clickByText(page, "button", "Clear search");
      await sleep(400);
      const afterClear = await page.$$eval("section ul li button", (els) => els.length);
      record("Clear search restores 20 rows", afterClear === 20, String(afterClear));

      // month switch
      await page.select("#month", "2026-11");
      await page.waitForFunction(
        (prev) => !document.body.innerText.includes("Loading…") && document.querySelector("#month")?.value === prev,
        { timeout: 15000 },
        "2026-11"
      );
      await sleep(600);
      const novStats = await page.$$eval("main .card p.text-2xl", (els) =>
        els.map((e) => e.textContent.trim())
      );
      record(
        "Switching to Nov 2026 updates stats (18/2)",
        novStats[0] === "18" && novStats[1] === "2",
        JSON.stringify(novStats)
      );
      await page.select("#month", "2026-12");
      await sleep(1200);

      // pick whichever employee is still pending this month (state changes between runs)
      const target = await page.evaluate(() => {
        const row = [...document.querySelectorAll("section ul li button")].find((b) =>
          b.textContent.includes("Pending")
        );
        const nameEl = row?.querySelector("span.text-sm.font-semibold");
        return nameEl ? nameEl.textContent.trim() : null;
      });
      record("Found a pending employee to review", Boolean(target), String(target));
      if (!target) {
        throw new Error(
          "No pending employee left for the create test — run `npm run seed` to reset state, then re-run."
        );
      }
      await page.type("#search", target.split(" ")[0].toLowerCase());
      await sleep(400);
      await clickByText(page, "section ul li button", target);
      await sleep(400);
      record("Selecting an employee opens the form", Boolean(await page.$("#comment")));
      record(
        "Form shows New review + employee name",
        (await waitForText(page, "New review")) && (await waitForText(page, target))
      );

      // validation: submit empty
      await clickByText(page, "form button", "Submit review");
      await sleep(400);
      const errText = await page.$eval("form", (f) => f.innerText);
      record(
        "Empty submit blocked with field errors",
        errText.includes("Pick a score") && errText.includes("at least 5 characters"),
        errText.split("\n").filter((l) => l.includes("Pick a score")).length + " score errors"
      );

      // pick scores first (the coach requires them), then comment, then run AI
      for (const [name, value] of [
        ["output_quality", "4"],
        ["attendance", "3"],
        ["teamwork", "5"],
      ]) {
        await page.evaluate(
          (n, v) => {
            const input = document.querySelector(`input[name="${n}"][value="${v}"]`);
            input?.closest("label")?.click();
          },
          name,
          value
        );
      }
      await sleep(200);
      const checked = await page.$$eval(
        'input[type="radio"]:checked',
        (els) => els.length
      );
      record("Score radios selectable (3 checked)", checked === 3, String(checked));

      await page.type(
        "#comment",
        "Honestly a terrible month, your work is sloppy and everyone knows it. Do better."
      );
      await clickByText(page, "form button", "Check my feedback");
      const aiOk = await waitForText(page, "Suggested rewrite", 60000);
      const aiFailed = aiOk ? false : await waitForText(page, "you can still submit the review", 3000);
      record(
        "AI coach returns suggestion or graceful notice",
        aiOk || aiFailed,
        aiOk
          ? "suggestion shown"
          : aiFailed
            ? "graceful notice"
            : "neither — " +
              (await page.$eval("form", (f) => f.innerText.replace(/\s+/g, " ").slice(-160)))
      );
      if (aiOk) {
        const before = await page.$eval("#comment", (el) => el.value);
        await clickByText(page, "form button", "Use this comment");
        await sleep(300);
        const after = await page.$eval("#comment", (el) => el.value);
        record("'Use this comment' replaces the textarea", after !== before && after.length > 20);
        const scoreStill = await page.$$eval(
          'input[name="output_quality"]:checked, input[name="attendance"]:checked, input[name="teamwork"]:checked',
          (els) => els.length
        );
        record("AI never changes scores (3 still selected)", scoreStill === 3, String(scoreStill));
      } else {
        record("AI failure does not block the form", Boolean(await page.$("#comment")));
      }

      await clickByText(page, "form button", "Submit review");
      const saved = await waitForText(page, "Review saved successfully", 15000);
      record("Submitting a new review succeeds", saved);

      await page.waitForFunction(
        () => !document.body.innerText.includes("Loading…"),
        { timeout: 10000 }
      );
      await sleep(600);
      const afterSave = await page.$$eval("main .card p.text-2xl", (els) =>
        els.map((e) => e.textContent.trim())
      );
      record(
        "Stats update after save (+1 reviewed)",
        Number(afterSave[0]) === stats[0] + 1,
        `${stats[0]} → ${afterSave[0]}`
      );

      // row badge now Reviewed
      const targetBadge = await page.evaluate((name) => {
        const row = [...document.querySelectorAll("section ul li button")].find((b) =>
          b.textContent.includes(name)
        );
        return row ? row.textContent : "";
      }, target);
      record(
        "Employee badge flips to Reviewed",
        targetBadge.includes("Reviewed"),
        targetBadge.slice(-40)
      );

      // edit mode: the form is still open after saving — close it, then reopen
      // so it remounts from the saved review (prefill round-trip)
      await clickByText(page, "section ul li button", target);
      await sleep(400);
      await clickByText(page, "section ul li button", target);
      await sleep(600);
      record(
        "Reopening shows Edit review with prefilled comment",
        (await waitForText(page, "Edit review", 5000)) &&
          (await page.$eval("#comment", (el) => el.value.length > 10))
      );
      const prefill = await page.$$eval(
        'input[type="radio"]:checked',
        (els) => els.map((e) => e.value).join("")
      );
      record("Prefilled scores round-trip", prefill === "435", prefill);

      await page.evaluate(() => {
        const input = document.querySelector('input[name="output_quality"][value="5"]');
        input?.closest("label")?.click();
      });
      await clickByText(page, "form button", "Update review");
      record(
        "Updating an existing review succeeds",
        await waitForText(page, "Review saved successfully", 15000)
      );

      await page.close();
    }

    // ── C. Employee dashboard ───────────────────────────────────────────
    console.log("\nC. Employee dashboard");
    {
      const page = await browser.newPage();
      await login(page, EMPLOYEE);
      record("Employee login lands on /employee", page.url().includes("/employee"), page.url());
      record("Greeting renders", await waitForText(page, "Hi Priya"));
      record("Latest average card", await waitForText(page, "Latest average"));
      record("Score trend card", await waitForText(page, "Score trend"));
      record("Trend chart SVG present", Boolean(await page.$("svg[role='img']")));
      record("Review timeline present", await waitForText(page, "Review timeline"));

      const months = await page.$$eval("ol li h3", (els) => els.map((e) => e.textContent.trim()));
      record(
        "Timeline shows 3 months, newest first",
        months.length === 3 && months[0] === "December 2026" && months[2] === "October 2026",
        JSON.stringify(months)
      );
      const pills = await page.$$eval("ol li span", (els) =>
        els.map((e) => e.textContent.trim()).filter((t) => /^(Quality|Attendance|Teamwork|Avg)/.test(t))
      );
      record("Score pills rendered", pills.length >= 12, `${pills.length} pills`);
      record(
        "Manager comment rendered",
        (await page.$eval("ol li article p", (el) => el.textContent.trim().length)) > 20
      );

      // employee cannot open manager area
      await page.goto(`${BASE}/manager`, { waitUntil: "networkidle2" });
      record(
        "Employee visiting /manager is redirected",
        page.url().includes("/employee"),
        page.url()
      );

      record("Logout works", (await logout(page)) === "/login");
      await page.close();
    }

    // ── D. Empty state ──────────────────────────────────────────────────
    console.log("\nD. Employee empty state");
    {
      const page = await browser.newPage();
      await login(page, EMPTY_EMPLOYEE);
      record(
        "No-reviews employee sees friendly empty state",
        await waitForText(page, "No reviews yet", 8000)
      );
      record(
        "Empty state has reassuring copy",
        await waitForText(page, "Nothing to do", 3000)
      );
      await logout(page);
      await page.close();
    }

    // ── E. Mobile 360px ─────────────────────────────────────────────────
    console.log("\nE. Mobile (360px)");
    {
      const page = await browser.newPage();
      await page.setViewport({ width: 360, height: 740, isMobile: true, hasTouch: true });
      await login(page, EMPLOYEE);
      const overflow = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
      }));
      record(
        "No horizontal overflow at 360px",
        overflow.scrollWidth <= overflow.clientWidth + 1,
        JSON.stringify(overflow)
      );
      const mobileNav = await page.$$eval("nav", (els) =>
        els.some((e) => e.className.includes("sm:hidden"))
      );
      record("Mobile nav bar visible", mobileNav);
      const signOut = await page.evaluate(() =>
        [...document.querySelectorAll("button")].some((b) => b.textContent.includes("Sign out"))
      );
      record("Sign out reachable on mobile", signOut);

      await logout(page);
      await page.goto(`${BASE}/login`, { waitUntil: "networkidle2" });
      await page.type("#login", MANAGER.email);
      await page.type("#password", MANAGER.pass);
      await page.click('button[type="submit"]');
      await page.waitForFunction(() => location.pathname !== "/login", { timeout: 15000 });
      await sleep(1500);
      const mOverflow = await page.evaluate(() => document.documentElement.scrollWidth);
      record("Manager dashboard no overflow at 360px", mOverflow <= 361, String(mOverflow));
      record(
        "Labels present on manager form",
        await page.evaluate(() =>
          ["month", "search"].every((id) => document.querySelector(`label[for="${id}"]`))
        )
      );
      await page.close();
    }

    // ── F. API-level checks ─────────────────────────────────────────────
    console.log("\nF. API checks");
    {
      const noAuth = await fetch(`${BASE}/api/manager/employees?month=2026-12`);
      record("API without cookie → 401", noAuth.status === 401, String(noAuth.status));

      const badLogin = await fetch(`${BASE}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ login: MANAGER.email, password: "nope" }),
      });
      record("Bad credentials → 401", badLogin.status === 401, String(badLogin.status));

      const loginRes = await fetch(`${BASE}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ login: EMPLOYEE.email, password: EMPLOYEE.pass }),
      });
      record("Employee login → 200 + cookie", loginRes.status === 200, String(loginRes.status));
      const cookie = (loginRes.headers.get("set-cookie") || "").split(";")[0];
      const me = await fetch(`${BASE}/api/me/reviews`, { headers: { Cookie: cookie } });
      const meJson = await me.json();
      record(
        "Employee /api/me/reviews → own reviews only",
        me.status === 200 && meJson.reviews.every((r) => r.employee_id === "EMP-02"),
        `${me.status}, ${meJson.reviews?.length} rows`
      );

      const empAsManager = await fetch(`${BASE}/api/manager/employees?month=2026-12`, {
        headers: { Cookie: cookie },
      });
      record("Employee calling manager API → 403", empAsManager.status === 403, String(empAsManager.status));

      const invalid = await fetch(`${BASE}/api/reviews`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: cookie },
        body: JSON.stringify({ employee_id: "EMP-01", month: "2026-99", output_quality: 1, attendance: 1, teamwork: 1, comment: "hello there" }),
      });
      record("Employee POST review → 403", invalid.status === 403, String(invalid.status));

      const logoutRes = await fetch(`${BASE}/api/auth/logout`, {
        method: "POST",
        headers: { Cookie: cookie },
      });
      record("Logout → 200", logoutRes.status === 200, String(logoutRes.status));

      // manager-side validation
      const mgrLogin = await fetch(`${BASE}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ login: MANAGER.email, password: MANAGER.pass }),
      });
      const mgrCookie = (mgrLogin.headers.get("set-cookie") || "").split(";")[0];
      const badMonth = await fetch(`${BASE}/api/reviews`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: mgrCookie },
        body: JSON.stringify({
          employee_id: "EMP-01",
          month: "2026-13",
          output_quality: 9,
          attendance: 3,
          teamwork: 4,
          comment: "too short",
        }),
      });
      const badMonthJson = await badMonth.json().catch(() => ({}));
      record(
        "Manager invalid review → 400 with message",
        badMonth.status === 400 && Boolean(badMonthJson.error),
        `${badMonth.status} ${badMonthJson.error || ""}`
      );

      const unknownEmp = await fetch(`${BASE}/api/reviews`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: mgrCookie },
        body: JSON.stringify({
          employee_id: "EMP-99",
          month: "2026-12",
          output_quality: 3,
          attendance: 3,
          teamwork: 3,
          comment: "valid length comment",
        }),
      });
      record("Unknown employee → 404", unknownEmp.status === 404, String(unknownEmp.status));

      const badMonthParam = await fetch(`${BASE}/api/manager/employees?month=2026-13`, {
        headers: { Cookie: mgrCookie },
      });
      record("Bad month query → 400", badMonthParam.status === 400, String(badMonthParam.status));
    }
  } finally {
    await browser.close();
  }

  const failed = results.filter((r) => !r.ok);
  console.log(`\n────────────────────────────────────`);
  console.log(`E2E: ${results.length - failed.length} / ${results.length} passed`);
  if (failed.length) {
    console.log("FAILED:");
    for (const f of failed) console.log(`  ✗ ${f.name} ${f.detail}`);
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error("E2E crashed:", err);
  process.exit(1);
});
