/*
 * Runs on Cooper's other sites (see sites.js) and tells log.cooperliang.top how long the site was
 * on screen. Visitors stay anonymous: a random number in their own browser, no name, no IP address.
 * Shows nothing and changes nothing on the page; if anything fails, the site goes on without it.
 */
(() => {
  const HOME = "https://log.cooperliang.top/api/stay";
  const local = location.hostname === "localhost";
  const script = document.currentScript;
  const endpoint = local && script ? new URL("/api/stay", script.src).href : HOME;

  const VISITOR = "cooper-log-visitor";
  const OFF = "cooper-log-off";
  const STAY = "cooper-log-stay";
  const GAP_MS = 30 * 60_000;
  const IDLE_MS = 2 * 60_000;
  const TICK_MS = 1000;
  const REPORT_MS = 15_000;

  const read = (store, key) => {
    try {
      return window[store].getItem(key);
    } catch {
      return null;
    }
  };
  const write = (store, key, value) => {
    try {
      window[store].setItem(key, value);
    } catch {
      // Storage is blocked or full: this stay still counts, the next one looks new.
    }
  };
  const randomId = (length) => {
    const letters = "abcdefghijklmnopqrstuvwxyz0123456789";
    return Array.from(crypto.getRandomValues(new Uint8Array(length)), (n) => letters[n % letters.length]).join("");
  };

  // The personal website passes the visitor's number along in the link; the log passes "off".
  // It comes as ?cv=… or, for a site whose server refuses unknown addresses, as #cv=….
  // Either way it is taken out of the address again at once.
  const address = new URL(location.href);
  const after = address.hash.match(/^#cv=([a-z0-9]+)$/);
  const passed = address.searchParams.get("cv") ?? after?.[1] ?? null;
  if (passed !== null) {
    address.searchParams.delete("cv");
    if (after) address.hash = "";
    try {
      history.replaceState(history.state, "", address.href);
    } catch {
      // The address keeps the number; nothing else depends on it.
    }
  }
  if (passed === "off") write("localStorage", OFF, "1");
  // Shown inside another page, or driven by a program: not a visit.
  if (read("localStorage", OFF) === "1" || navigator.webdriver || window.top !== window) return;

  const isId = (value) => typeof value === "string" && /^[a-z0-9]{16}$/.test(value);
  const known = read("localStorage", VISITOR);
  const visitor = isId(passed) ? passed : isId(known) ? known : randomId(16);
  if (visitor !== known && navigator.globalPrivacyControl !== true) write("localStorage", VISITOR, visitor);

  const begin = (fromSite) => {
    const now = Date.now();
    return { id: randomId(20), startedAt: now, seenAt: now, ms: 0, fromSite, referrer: document.referrer, touched: false };
  };
  const folder = `/${location.pathname.split("/")[1] ?? ""}`;
  const key = `${STAY}${folder === "/niuniu" || folder === "/xinggui" ? folder : ""}`;
  let stay = null;
  try {
    const saved = JSON.parse(read("sessionStorage", key) ?? "null");
    // Another page of the same site goes on with the same stay; a new click from the website starts one.
    if (saved && !isId(passed) && Date.now() - saved.seenAt < GAP_MS) stay = saved;
  } catch {
    // Unreadable: start over.
  }
  stay ??= begin(isId(passed));

  let lastTick = performance.now();
  let lastActive = lastTick;
  let sinceReport = 0;
  let reported = false;

  const count = (leaving) => {
    const now = performance.now();
    // Timers sleep with the device, so one step never counts for more than two ticks.
    const step = Math.min(now - lastTick, TICK_MS * 2);
    lastTick = now;
    if (!(leaving || document.visibilityState === "visible") || now - lastActive > IDLE_MS) return;
    stay.ms += step;
    sinceReport += step;
  };

  const report = () => {
    if (stay.ms < 500) return;
    reported = true;
    sinceReport = 0;
    stay.seenAt = Date.now();
    write("sessionStorage", key, JSON.stringify(stay));
    const body = JSON.stringify({
      v: stay.id,
      u: visitor,
      e: Date.now() - stay.startedAt,
      m: Math.round(stay.ms),
      p: location.pathname,
      r: stay.referrer,
      f: stay.fromSite ? 1 : 0,
      h: stay.touched ? 1 : 0,
      t: navigator.maxTouchPoints,
      ...(local && { o: window.cooperLogOrigin }),
    });
    // Plain text needs no permission round trip, and a beacon still leaves while the page closes.
    if (navigator.sendBeacon?.(endpoint, body)) return;
    fetch(endpoint, { method: "POST", body, mode: "no-cors", keepalive: true }).catch(() => {});
  };

  setInterval(() => {
    count(false);
    if (!reported || sinceReport >= REPORT_MS) report();
  }, TICK_MS);

  const options = { passive: true, capture: true };
  // A page can scroll itself, so scrolling keeps the clock running but does not prove a person.
  addEventListener("scroll", () => (lastActive = performance.now()), options);
  for (const type of ["pointermove", "pointerdown", "keydown", "wheel", "touchmove"]) {
    addEventListener(
      type,
      (event) => {
        lastActive = performance.now();
        if (event.isTrusted) stay.touched = true;
      },
      options,
    );
  }
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") {
      count(true);
      report();
      return;
    }
    lastActive = lastTick = performance.now();
    if (Date.now() - stay.seenAt > GAP_MS) stay = { ...begin(false), referrer: "" };
  });
  addEventListener("pagehide", () => {
    count(document.visibilityState === "visible");
    report();
  });
})();
