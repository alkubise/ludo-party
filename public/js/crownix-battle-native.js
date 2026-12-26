"use strict";
(() => {
  if (!document.documentElement.classList.contains("cx-native-menu")) return;
  const id = name => document.getElementById(name);
  const root = id("cx-native"), king = id("king"), sheet = id("k-sheet");
  if (!root || !king || !sheet || window.CrownixNativeMenu) return;
  const stage = id("cx-artboard"), status = id("cx-native-status");
  const buttons = [...root.querySelectorAll("[data-cx-action]")];
  const layers = [...root.querySelectorAll("[data-cx-art]")];
  const fields = [...root.querySelectorAll("[data-cx-bind]")];
  let bridge, lastData = {}, lastAction = null, actionBusy = false, timer, passObserver, passTimeout;
  let shown = false, visits = 0, assets = "loading";
  const transitions = [];
  const diagnosticKey = "crownix.native.nav.qa";
  let previousDocument = null;
  try { previousDocument = JSON.parse(sessionStorage.getItem(diagnosticKey) || "null"); } catch {}
  const note = (kind, value) => {
    transitions.push({kind, value, ms: Math.round(performance.now())});
    if (transitions.length > 40) transitions.shift();
    console.log("[CROWNIX NATIVE]", kind, value);
  };
  const lang = () => {
    try { return JSON.parse(localStorage.getItem("ludo.prefs") || "{}").lang === "en" ? "en" : "ar"; }
    catch { return document.documentElement.lang === "en" ? "en" : "ar"; }
  };
  const tr = (ar, en) => lang() === "en" ? en : ar;
  const say = (value, persistent = false) => {
    clearTimeout(timer);
    status.textContent = value;
    status.hidden = !value;
    if (value && !persistent) timer = setTimeout(() => { status.hidden = true; }, 3500);
  };
  // CX_NATIVE_ASSET_RECOVERY_1221
  const imgs = [...root.querySelectorAll("img")];
  const failedArtwork = [];
  const assetUsable = () =>
    assets === "ready" || assets === "degraded";

  function waitArtwork(img, timeout = 12000) {
    return new Promise(resolve => {
      if (img.complete && img.naturalWidth > 0) {
        resolve(true);
        return;
      }

      let finished = false;
      let clock;

      const finish = ok => {
        if (finished) return;
        finished = true;
        clearTimeout(clock);
        img.removeEventListener("load", loaded);
        img.removeEventListener("error", failed);
        resolve(ok);
      };

      const loaded = () => finish(img.naturalWidth > 0);
      const failed = () => finish(false);

      img.addEventListener("load", loaded);
      img.addEventListener("error", failed);

      clock = setTimeout(() => {
        finish(img.complete && img.naturalWidth > 0);
      }, timeout);

      if (img.complete && img.naturalWidth > 0)
        finish(true);
      else if (img.complete && img.naturalWidth === 0)
        finish(false);
    });
  }

  async function recoverArtwork(img) {
    const original = img.currentSrc || img.getAttribute("src");

    if (!original) return false;

    img.loading = "eager";

    if (await waitArtwork(img)) return true;

    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        const url = new URL(original, document.baseURI);

        if (url.origin !== location.origin ||
            !/^https?:$/.test(url.protocol)) break;

        await new Promise(resolve =>
          setTimeout(resolve, attempt * 350)
        );

        url.searchParams.set(
          "cx_asset_retry",
          Date.now() + "-" + attempt
        );

        img.src = url.href;

        if (await waitArtwork(img)) return true;
      } catch {}
    }

    return false;
  }

  const ready = Promise.allSettled(
    imgs.map(recoverArtwork)
  ).then(results => {
    results.forEach((result, index) => {
      if (result.status !== "fulfilled" ||
          result.value !== true) {
        const img = imgs[index];

        failedArtwork.push({
          id: img.id || null,
          src: img.getAttribute("src"),
          width: img.naturalWidth
        });
      }
    });

    const failed = failedArtwork.length;

    assets = failed ? "degraded" : "ready";
    root.dataset.assets = assets;

    if (failed) {
      console.warn(
        "[CROWNIX] Artwork recovery incomplete",
        failedArtwork
      );

      say(tr(
        "بعض الصور لم تكتمل، يمكنك متابعة اللعب.",
        "Some artwork is unavailable. You can continue playing."
      ));
    }

    note("assets", {
      total: imgs.length,
      failed,
      recovered: imgs.length - failed
    });

    return !failed;
  });
  function fit() {
    for (const f of fields) {
      const span = f.firstElementChild;
      span.style.transform = "";
      const available = f.clientWidth;
      if (available > 0 && span.offsetWidth > available)
        span.style.transform = "scale(" + (available/span.offsetWidth) + ")";
    }
  }
  function setData(data) {
    lastData = {...data};
    for (const f of fields) {
      const val = data[f.dataset.cxBind];
      const valid = (typeof val === "string" && val.trim() !== "") ||
                    (typeof val === "number" && Number.isFinite(val));
      f.firstElementChild.textContent = valid
        ? (f.dataset.cxFormat === "number" && typeof val === "number" ? new Intl.NumberFormat(lang() === "en" ? "en" : "ar-IQ").format(val) : String(val))
        : "—";
    }
    const xp = data["player.xp"], goal = data["player.xpGoal"];
    const ratio = typeof xp === "number" && Number.isFinite(xp) && typeof goal === "number" && Number.isFinite(goal) && goal > 0
      ? Math.min(1, Math.max(0, xp/goal)) : 0;
    const fill = id("cx-xp-fill");
    fill.style.transform = "scaleX(" + ratio + ")";
    fit();
  }
  const isHome = () => document.body.dataset.screen === "menu" && king.open &&
    king.dataset.page === "home" && sheet.hidden &&
    !document.querySelector(".modal:not([hidden])");
  function refreshState() {
    const active = isHome();
    root.dataset.active = String(active);
    if (active !== shown) {
      shown = active;
      if (active) {
        visits++;
        root.classList.remove("cx-enter");
        void root.offsetWidth;
        root.classList.add("cx-enter");
        bridge?.refresh();
        fit();
      } else {
        root.classList.remove("cx-enter");
        for (const art of layers) art.classList.remove("cx-pressed","cx-hover");
      }
      note("home", {active, visits, screen:document.body.dataset.screen, page:king.dataset.page});
    }
    for (const b of buttons) {
      b.disabled = !active || !bridge || !assetUsable();
      b.setAttribute("aria-label", lang() === "en" ? b.dataset.en : b.dataset.ar);
    }
  }
  function stopPassWatch() {
    passObserver?.disconnect();
    passObserver = null;
    clearTimeout(passTimeout);
  }
  function openPass() {
    // Existing game route: Rewards > Tasks > Royal Pass details.
    const result = bridge.perform("game.quests");
    if (!result.ok) return result;
    const modal = id("modal-rewards"), tasks = id("goal-tasks");
    if (!modal || !tasks || modal.hidden) return {ok:false,reason:"reward-panel-unavailable"};
    stopPassWatch();
    const expand = () => {
      if (modal.hidden) { stopPassWatch(); return; }
      const details = tasks.querySelector(":scope > details");
      if (details) {
        details.open = true;
        stopPassWatch();
        note("royal-pass", "existing season panel expanded");
      }
    };
    passObserver = new MutationObserver(expand);
    passObserver.observe(tasks,{childList:true,subtree:true});
    passObserver.observe(modal,{attributes:true,attributeFilter:["hidden"]});
    passTimeout = setTimeout(() => {
      stopPassWatch();
      if (!modal.hidden) note("royal-pass", "season data not available; tasks remain open");
    },10000);
    expand();
    return {ok:true,action:"game.royalPass"};
  }
  function online() {
    // Enter the normal mode screen first; then activate its real matchmaking control.
    const control = id("mode-online");
    if (!control || control.disabled) return {ok:false,reason:"online-control-unavailable"};
    const result = bridge.perform("game.classic");
    if (!result.ok) return result;
    if (document.body.dataset.screen !== "mode") return {ok:false,reason:"mode-not-open"};
    if (control.disabled) return {ok:false,reason:"online-control-disabled"};
    control.click();
    return {ok:true,action:"game.online"};
  }
  function activate(action) {
    if (actionBusy || !isHome() || !bridge || !assetUsable()) return;
    actionBusy = true;
    try {
      const result = action === "game.royalPass" ? openPass() :
        action === "game.online" ? online() : bridge.perform(action);
      lastAction = {action, ...result, screen:document.body.dataset.screen};
      note("action", lastAction);
      if (!result.ok) say(tr("هذه الوظيفة غير متاحة الآن.", "This action is currently unavailable."));
    } catch (err) {
      lastAction = {action,ok:false,reason:String(err.message || err)};
      note("action", lastAction);
      say(tr("تعذر فتح هذه الوظيفة.", "Unable to open this action."));
    } finally {
      setTimeout(() => {actionBusy=false;}, 250);
      refreshState();
    }
  }
  for (const b of buttons) {
    const art = id(b.dataset.cxTarget);
    const pressed = value => art?.classList.toggle("cx-pressed",value);
    b.addEventListener("pointerdown", () => pressed(true));
    for (const evt of ["pointerup","pointercancel","pointerleave","blur"]) b.addEventListener(evt,()=>pressed(false));
    b.addEventListener("pointerenter",()=>art?.classList.add("cx-hover"));
    b.addEventListener("pointerleave",()=>art?.classList.remove("cx-hover"));
    b.addEventListener("click",()=>activate(b.dataset.cxAction));
  }
  function init() {
    if (bridge) return;
    if (!window.CrownixGameBridge?.createBridge) {
      say(tr("تعذر الاتصال بمحرك اللعبة.", "Game bridge unavailable."),true);
      note("error","bridge unavailable");return;
    }
    bridge = window.CrownixGameBridge.createBridge(window,{setData});
    refreshState();
  }
  const observer = new MutationObserver(refreshState);
  observer.observe(king,{attributes:true,attributeFilter:["open","data-page"]});
  observer.observe(sheet,{attributes:true,attributeFilter:["hidden"]});
  observer.observe(document.body,{attributes:true,attributeFilter:["data-screen"]});
  for (const modal of document.querySelectorAll(".modal"))
    observer.observe(modal,{attributes:true,attributeFilter:["hidden"]});
  const sizeObserver = new ResizeObserver(fit);
  sizeObserver.observe(stage);
  document.addEventListener("visibilitychange",()=> {
    root.classList.toggle("cx-paused",document.hidden);
    if (!document.hidden) bridge?.refresh();
  });
  window.addEventListener("pagehide",e=>{
    try { sessionStorage.setItem(diagnosticKey, JSON.stringify({
      timeOrigin:performance.timeOrigin, lastAction, screen:document.body.dataset.screen,
      visits, transitions:transitions.slice(-10)
    })); } catch {}
    if (e.persisted) return; // Retain the same menu through BFCache restoration.
    observer.disconnect(); sizeObserver.disconnect(); stopPassWatch(); bridge?.stop();
  });
  window.addEventListener("pageshow",()=>{refreshState();bridge?.refresh();});
  // Only read-only debug data; no player names, balances, storage keys or tokens in the report.
  window.CrownixNativeMenu = Object.freeze({
    ready,
    inspect:()=>({
      mode:"native-dom", timeOrigin:performance.timeOrigin,
      navigation:performance.getEntriesByType("navigation")[0]?.type,
      screen:document.body.dataset.screen, kingPage:king.dataset.page, kingOpen:king.open,
      active:isHome(), visits, assets, failedArtwork:[...failedArtwork], images:imgs.length, dataKeys:Object.keys(lastData),
      legacyVisible:!!id("screen-menu")?.getClientRects().length || !!id("k-home")?.getClientRects().length,
      iframeCount:document.querySelectorAll("#crownix-studio-preview").length,
      previousDocument, lastAction, transitions:[...transitions]
    })
  });
  document.addEventListener("keydown", async e=>{
    if (!e.ctrlKey || !e.altKey || e.code !== "F9") return;
    e.preventDefault();
    const report=JSON.stringify(window.CrownixNativeMenu.inspect(),null,2);
    try {
      await navigator.clipboard.writeText(report);
      say(tr("تم نسخ تقرير التنقل", "Navigation report copied"));
    } catch { console.log(report); say(tr("تعذر النسخ، التقرير في Console", "Copy failed; report in Console")); }
  });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded",init,{once:true}); else init();
  ready.then(refreshState);
})();
