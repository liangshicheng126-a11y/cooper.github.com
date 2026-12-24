import { INTRO_TIMING, OPENING_INTRO_STORAGE_KEY } from "@/lib/openingIntro";

const STATIC_REFRESH_PARAM = "__cooper_static_refresh";
const STATIC_RECOVERY_KEY = "cooper-static-recovery-v1";
/** Waits before a failed script or stylesheet is requested again. */
const ASSET_RETRY_DELAYS_MS = [400, 1500];
/** Scripts still missing after this long: show the server-rendered page without them. */
const STATIC_FALLBACK_AFTER_MS = 6000;
/** Time for the entrance animations to finish underneath once late scripts do arrive. */
const STATIC_FALLBACK_HANDOVER_MS = 1200;

/**
 * Keeps an unreliable connection from ending in a black page. Runs first in <head>:
 * 1. a failed /_next/static/ file is requested again in place, without the page noticing;
 * 2. if that fails too, the page reloads once (the HTML may point at files of an older release);
 * 3. if it still fails, or takes longer than STATIC_FALLBACK_AFTER_MS, <html data-static-fallback>
 *    makes the server-rendered content visible (globals.css). The intro entrance always
 *    finishes first. Late scripts take over from there.
 * Plain ES5: browsers too old for the bundles must still be able to run it.
 */
export function getClientAssetRecoveryScript(): string {
  return `
(function () {
  var root = document.documentElement;
  var refreshParam = "${STATIC_REFRESH_PARAM}";
  var recoveryKey = "${STATIC_RECOVERY_KEY}";
  var retryDelays = ${JSON.stringify(ASSET_RETRY_DELAYS_MS)};
  var isRecoveryLoad = window.location.search.indexOf(refreshParam + "=") !== -1;
  var fallbackShown = false;
  var releasing = false;

  function isReady() {
    return root.hasAttribute("data-app-ready");
  }

  function isChunkFailure(value) {
    var message = String(value || "");
    return /ChunkLoadError|Loading (CSS )?chunk [^ ]+ failed|Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module/i.test(message);
  }

  function withParam(url, name, value) {
    var parts = url.split("#");
    var hash = parts.length > 1 ? "#" + parts.slice(1).join("#") : "";
    return parts[0] + (parts[0].indexOf("?") === -1 ? "?" : "&") + name + "=" + value + hash;
  }

  function reloadOnce() {
    if (isRecoveryLoad || fallbackShown) return false;
    try {
      var now = Date.now();
      var previous = Number(sessionStorage.getItem(recoveryKey) || 0);
      if (now - previous < 45000) return false;
      sessionStorage.setItem(recoveryKey, String(now));
    } catch (error) {}
    window.location.replace(withParam(window.location.href, refreshParam, Date.now()));
    return true;
  }

  function retryAsset(element, event) {
    var attempt = Number(element.getAttribute("data-asset-retry") || 0);
    if (attempt >= retryDelays.length) return false;
    var origin = element.__assetOrigin || element;
    var url = origin.src || origin.href;
    // The chunk loader must not see this failure while another attempt is on its way.
    event.stopImmediatePropagation();
    setTimeout(function () {
      var next = document.createElement(origin.tagName);
      next.__assetOrigin = origin;
      next.setAttribute("data-asset-retry", String(attempt + 1));
      next.onload = function () {
        if (typeof origin.onload === "function") origin.onload({ type: "load", target: origin });
      };
      if (origin.tagName === "SCRIPT") {
        next.async = true;
        next.src = withParam(url, "retry", attempt + 1);
      } else {
        next.rel = "stylesheet";
        next.href = withParam(url, "retry", attempt + 1);
      }
      if (origin.parentNode) origin.parentNode.insertBefore(next, origin.nextSibling);
      else document.head.appendChild(next);
    }, retryDelays[attempt]);
    return true;
  }

  function enableShell() {
    var parts = document.querySelectorAll(".site-header, .site-footer");
    for (var i = 0; i < parts.length; i += 1) {
      parts[i].removeAttribute("inert");
      parts[i].removeAttribute("aria-hidden");
    }
  }

  function applyFallback() {
    if (fallbackShown || isReady()) return;
    fallbackShown = true;
    root.setAttribute("data-static-fallback", "");
    if (root.hasAttribute("data-intro-active")) {
      try { sessionStorage.setItem("${OPENING_INTRO_STORAGE_KEY}", "1"); } catch (error) {}
    }
    root.removeAttribute("data-intro-active");
    root.removeAttribute("data-intro-needed");
    root.removeAttribute("data-intro-release");
    enableShell();
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", enableShell);
    var chapter = window.__cooperStartHash && document.getElementById(window.__cooperStartHash);
    if (chapter) chapter.scrollIntoView();

    if (!window.MutationObserver) return;
    var observer = new MutationObserver(function () {
      if (!isReady()) return;
      observer.disconnect();
      setTimeout(function () { root.removeAttribute("data-static-fallback"); }, ${STATIC_FALLBACK_HANDOVER_MS});
    });
    observer.observe(root, { attributes: true, attributeFilter: ["data-app-ready"] });
  }

  function showStaticPage() {
    if (fallbackShown || releasing || isReady() || window.__cooperRedirecting) return;
    if (!root.hasAttribute("data-intro-active")) return applyFallback();
    var start = window.__cooperIntroStart;
    var elapsed = typeof start === "number" ? performance.now() - start : -1;
    if (elapsed < ${INTRO_TIMING.entranceMs}) {
      setTimeout(showStaticPage, elapsed < 0 ? 200 : ${INTRO_TIMING.entranceMs} - elapsed);
      return;
    }
    releasing = true;
    root.setAttribute("data-intro-release", "");
    setTimeout(applyFallback, ${INTRO_TIMING.releaseMs});
  }

  window.addEventListener("error", function (event) {
    var target = event.target;
    var tag = target && target.tagName;
    if (tag === "SCRIPT" || tag === "LINK") {
      // Preloaded fonts and scripts are only hints; the page works without them.
      if (tag === "LINK" && target.rel !== "stylesheet") return;
      if (String(target.src || target.href || "").indexOf("/_next/static/") === -1) return;
      if (retryAsset(target, event)) return;

      var origin = target.__assetOrigin || target;
      if (origin.hasAttribute("data-webpack") || (tag === "SCRIPT" && isReady())) {
        // Loaded on demand: let the loader reject, so the component that asked for it can react.
        if (origin !== target && typeof origin.onerror === "function") origin.onerror({ type: "error", target: origin });
        return;
      }
      if (!reloadOnce() && tag === "SCRIPT") showStaticPage();
      return;
    }

    if (isChunkFailure(event.message || (event.error && event.error.message))) reloadOnce();
  }, true);

  window.addEventListener("unhandledrejection", function (event) {
    var reason = event.reason;
    if (isChunkFailure(reason && (reason.message || reason))) reloadOnce();
  });

  setTimeout(showStaticPage, ${STATIC_FALLBACK_AFTER_MS});

  if (isRecoveryLoad) {
    var search = window.location.search.slice(1).split("&").filter(function (part) {
      return part.indexOf(refreshParam + "=") !== 0;
    }).join("&");
    window.history.replaceState(window.history.state, "", window.location.pathname + (search ? "?" + search : "") + window.location.hash);
  }
})();
`.trim();
}
