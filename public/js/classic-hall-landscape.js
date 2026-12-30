"use strict";
(() => {
  const I18N = {
    ar: {
      title: "الطور الكلاسيكي • غرفة الانتظار",
      privateTitle: "غرفة خاصة",
      privateSub: "العب في غرفة مع أصدقائك",
      onlineTitle: "أونلاين • Online",
      onlineSub: "منافسة مباشرة",
      localTitle: "على نفس الجهاز",
      localSub: "لاعبون يتناوبون على جهاز واحد",
      joinPlaceholder: "أدخل كود الغرفة",
      joinGo: "دخول",
      codeLabel: "رمز الغرفة",
      copy: "نسخ",
      share: "مشاركة",
      waiting: "بانتظار لاعب...",
      addBot: "+ روبوت",
      host: "المضيف",
      ready: "جاهز",
      hint: "بانتظار لاعب آخر على الأقل...",
      start: "ابدأ اللعبة"
    },
    en: {
      title: "Classic Mode • Waiting Room",
      privateTitle: "Private Room",
      privateSub: "Play in a room with friends",
      onlineTitle: "Online",
      onlineSub: "Live matchmaking",
      localTitle: "Pass & Play",
      localSub: "Players take turns on one device",
      joinPlaceholder: "Enter room code",
      joinGo: "Join",
      codeLabel: "Room Code",
      copy: "Copy",
      share: "Share",
      waiting: "Waiting for player...",
      addBot: "+ Bot",
      host: "Host",
      ready: "Ready",
      hint: "Waiting for at least one more player...",
      start: "Start Game"
    }
  };

  const DICE_SVG = '<svg viewBox="0 0 48 48" fill="none" stroke="rgba(220,232,248,0.85)" stroke-width="2.4"><rect x="6" y="10" width="24" height="24" rx="5" transform="rotate(-12 18 22)"/><rect x="19" y="17" width="22" height="22" rx="5" transform="rotate(14 30 28)"/><circle cx="15" cy="18" r="1.8" fill="currentColor"/><circle cx="21" cy="24" r="1.8" fill="currentColor"/><circle cx="29" cy="27" r="1.8" fill="currentColor"/><circle cx="34" cy="31" r="1.8" fill="currentColor"/></svg>';
  const GLOBE_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="#eef6ff" stroke-width="1.9"><circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4.2" ry="9"/><path d="M3.5 9.5h17M3.5 14.5h17"/></svg>';

  let activeModeId = "btn-create";
  let slotSyncQueued = false;
  let refreshQueued = false;
  let isRefreshing = false;
  let bgApplied = false;
  let prevModeActive = false;
  let prevLobbyActive = false;

  function getLang() {
    try {
      const p = JSON.parse(localStorage.getItem("ludo.prefs") || "{}");
      if (p.lang === "en" || p.lang === "ar") return p.lang;
    } catch {}
    return document.documentElement.lang === "en" ? "en" : "ar";
  }

  function t() {
    return I18N[getLang()] || I18N.ar;
  }

  function getPlayerProfilePreview() {
    const nameEl = document.querySelector("#menu-profile-card .cx-player-meta b, #hudPlayerName, #menu-name");
    const avEl = document.querySelector("#menu-avatar");
    const name = (nameEl?.textContent || "LAYTH").trim() || "LAYTH";
    let avHtml = "🧙";
    if (avEl) {
      const img = avEl.querySelector("img");
      if (img && img.src) {
        avHtml = `<img src="${img.src}" alt="">`;
      } else {
        const clone = avEl.cloneNode(true);
        clone.querySelectorAll("#menu-level, .cx-player-lvl").forEach((n) => n.remove());
        const txt = (clone.textContent || "").trim();
        if (txt) avHtml = txt;
      }
    }
    return { name, avHtml };
  }

  function ensureLobbyBg() {
    const lobby = document.getElementById("screen-lobby");
    if (!lobby) return;
    let bg = lobby.querySelector(".cx-ch-bg");
    if (!bg) {
      bg = document.createElement("div");
      bg.className = "cx-ch-bg";
      bg.setAttribute("aria-hidden", "true");
      lobby.insertBefore(bg, lobby.firstChild);
    }
    if (!bgApplied) {
      bgApplied = true;
      bg.style.backgroundImage = "url('/assets/bg/citadel.webp')";
    }
  }

  function applyHeadersAndRemovals() {
    const tr = t();
    const modeTitle = document.querySelector("#screen-mode .mm-title b");
    if (modeTitle && modeTitle.textContent !== tr.title) modeTitle.textContent = tr.title;

    const lobbyTitle = document.querySelector("#screen-lobby > header.bar h2");
    if (lobbyTitle && lobbyTitle.textContent !== tr.title) lobbyTitle.textContent = tr.title;

    ["mode-quick", "hall-join", "btn-lobby-chat", "btn-lobby-gift"].forEach((id) => {
      const el = document.getElementById(id);
      if (el && !el.hidden) {
        el.hidden = true;
        el.setAttribute("aria-hidden", "true");
      }
    });

    const settingsImg = document.querySelector("#btn-lobby-settings img.ic");
    if (settingsImg && !settingsImg.src.includes("gem_stone.svg")) {
      settingsImg.src = "/assets/icons/with/gem_stone.svg";
    }
    const leaveImg = document.querySelector("#btn-lobby-leave img.ic");
    if (leaveImg && !leaveImg.src.includes("left_arrow.svg")) {
      leaveImg.src = "/assets/icons/with/left_arrow.svg";
    }

    const mmTop = document.querySelector("#screen-mode .mm-top");
    if (mmTop && !mmTop.querySelector(".cx-ch-gem-btn")) {
      const gemBtn = document.createElement("button");
      gemBtn.type = "button";
      gemBtn.className = "cx-ch-gem-btn";
      gemBtn.setAttribute("aria-label", getLang() === "en" ? "Appearance" : "المظهر");
      gemBtn.innerHTML = '<img src="/assets/icons/with/gem_stone.svg" alt="" draggable="false">';
      gemBtn.addEventListener("click", () => {
        if (window.Sound?.click) window.Sound.click();
        const styleBtn = document.getElementById("btn-style") || document.getElementById("btn-lobby-style");
        if (styleBtn) styleBtn.click();
      });
      mmTop.appendChild(gemBtn);
    }
  }

  function joinWithCode(inputEl) {
    const code = (inputEl.value || "").trim().toUpperCase();
    if (!code) {
      inputEl.classList.remove("cx-ch-shake");
      void inputEl.offsetWidth;
      inputEl.classList.add("cx-ch-shake");
      inputEl.focus();
      return;
    }
    if (window.Sound?.click) window.Sound.click();
    const realInput = document.getElementById("inp-code");
    const realBtn = document.getElementById("btn-join-go");
    if (realInput && realBtn) {
      realInput.value = code;
      realInput.dispatchEvent(new Event("input", { bubbles: true }));
      realBtn.click();
      return;
    }
    const fallback = document.getElementById("btn-join") || document.getElementById("hall-join");
    if (fallback) fallback.click();
  }

  function createJoinBar() {
    const tr = t();
    const box = document.createElement("div");
    box.className = "cx-ch-join-box";
    box.dataset.cxInjected = "1";

    const inp = document.createElement("input");
    inp.type = "text";
    inp.className = "cx-ch-join-input";
    inp.maxLength = 12;
    inp.autocomplete = "off";
    inp.dir = "ltr";
    inp.placeholder = tr.joinPlaceholder;

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "cx-ch-join-btn";
    btn.textContent = tr.joinGo;

    btn.addEventListener("click", () => joinWithCode(inp));
    inp.addEventListener("keydown", (e) => {
      if (e.key === "Enter") joinWithCode(inp);
    });

    box.appendChild(inp);
    box.appendChild(btn);
    return box;
  }

  function syncModeCardActiveState(targetId) {
    activeModeId = targetId || "btn-create";
    ["btn-create", "mode-online", "mode-local"].forEach((id) => {
      const btn = document.getElementById(id);
      if (btn) {
        const isOn = id === activeModeId;
        if (btn.classList.contains("cx-is-active") !== isOn) btn.classList.toggle("cx-is-active", isOn);
        if (btn.classList.contains("cx-is-muted") === isOn) btn.classList.toggle("cx-is-muted", !isOn);
      }
    });
    document.querySelectorAll(".cx-ch-mode-card[data-cx-proxy]").forEach((btn) => {
      const isOn = btn.dataset.cxProxy === activeModeId;
      if (btn.classList.contains("cx-is-active") !== isOn) btn.classList.toggle("cx-is-active", isOn);
    });
  }

  function ensureModeScreenLayout() {
    const screen = document.getElementById("screen-mode");
    if (!screen) return;
    if (!screen.classList.contains("cx-ch-screen")) screen.classList.add("cx-ch-screen");

    const cards = screen.querySelector(".mm-cards");
    if (cards && !cards.querySelector(".cx-ch-join-box")) {
      const div = document.createElement("div");
      div.className = "cx-ch-divider";
      div.dataset.cxInjected = "1";
      cards.appendChild(div);
      cards.appendChild(createJoinBar());
    }

    const body = screen.querySelector(".mm-body");
    if (!body) return;

    let preview = body.querySelector(".cx-ch-preview");
    if (!preview) {
      const tr = t();
      const { name, avHtml } = getPlayerProfilePreview();
      preview = document.createElement("div");
      preview.className = "cx-ch-preview";
      preview.dataset.cxInjected = "1";
      preview.innerHTML = `
        <div class="cx-ch-code-bar">
          <span class="cx-ch-code-label">${tr.codeLabel}</span>
          <span class="cx-ch-code-val">— — — — —</span>
          <div class="cx-ch-code-btns">
            <button type="button" class="cx-ch-pill-btn" disabled><img src="/assets/icons/with/clipboard.svg" alt="" draggable="false"><span>${tr.copy}</span></button>
            <button type="button" class="cx-ch-pill-btn" disabled><img src="/assets/icons/with/outbox_tray.svg" alt="" draggable="false"><span>${tr.share}</span></button>
          </div>
        </div>
        <div class="cx-ch-counter-row"><strong class="cx-ch-counter-val">1 / 4</strong></div>
        <div class="cx-ch-preview-grid">
          <div class="cx-ch-slot cx-ch-slot--red">
            <span class="cx-ch-slot-av">${avHtml}</span>
            <span class="cx-ch-slot-info">
              <strong class="cx-ch-slot-name" data-cx-preview-name></strong>
              <span class="cx-ch-slot-host">👑 ${tr.host}</span>
            </span>
            <span class="cx-ch-slot-ready">✓ ${tr.ready}</span>
          </div>
          <div class="cx-ch-slot cx-ch-slot--green">
            <span class="cx-ch-slot-dice">${DICE_SVG}</span>
            <span class="cx-ch-slot-info"><strong class="cx-ch-slot-name">${tr.waiting}</strong></span>
            <button type="button" class="cx-slot-bot-btn" data-cx-create-bot="1">${tr.addBot}</button>
          </div>
          <div class="cx-ch-slot cx-ch-slot--yellow">
            <span class="cx-ch-slot-dice">${DICE_SVG}</span>
            <span class="cx-ch-slot-info"><strong class="cx-ch-slot-name">${tr.waiting}</strong></span>
            <button type="button" class="cx-slot-bot-btn" data-cx-create-bot="1">${tr.addBot}</button>
          </div>
          <div class="cx-ch-slot cx-ch-slot--blue">
            <span class="cx-ch-slot-dice">${DICE_SVG}</span>
            <span class="cx-ch-slot-info"><strong class="cx-ch-slot-name">${tr.waiting}</strong></span>
            <button type="button" class="cx-slot-bot-btn" data-cx-create-bot="1">${tr.addBot}</button>
          </div>
        </div>
        <div class="cx-ch-launch-bar">
          <span class="cx-ch-launch-hint">${tr.hint}</span>
          <button type="button" class="cx-ch-start-btn" data-cx-preview-start="1"><img src="/assets/icons/with/play_button.svg" alt="" draggable="false"><span>${tr.start}</span></button>
        </div>
      `;
      preview.querySelector("[data-cx-preview-name]").textContent = name;
      preview.querySelectorAll("[data-cx-create-bot]").forEach((b) => {
        b.addEventListener("click", () => {
          document.getElementById("btn-create")?.click();
        });
      });
      preview.querySelector("[data-cx-preview-start]")?.addEventListener("click", () => {
        document.getElementById(activeModeId)?.click();
      });
      body.appendChild(preview);
    } else {
      const { name, avHtml } = getPlayerProfilePreview();
      const nameNode = preview.querySelector("[data-cx-preview-name]");
      const avNode = preview.querySelector(".cx-ch-slot-av");
      if (nameNode && nameNode.textContent !== name) nameNode.textContent = name;
      if (avNode && avNode.innerHTML !== avHtml) avNode.innerHTML = avHtml;
    }

    ["btn-create", "mode-online", "mode-local"].forEach((id) => {
      const btn = document.getElementById(id);
      if (btn && !btn.dataset.cxBound) {
        btn.dataset.cxBound = "1";
        btn.addEventListener("mouseenter", () => syncModeCardActiveState(id));
        btn.addEventListener("focus", () => syncModeCardActiveState(id));
      }
    });
    syncModeCardActiveState(activeModeId);
  }

  function ensureLobbySidebar() {
    const lobby = document.getElementById("screen-lobby");
    if (!lobby) return;
    if (!lobby.classList.contains("cx-ch-screen")) lobby.classList.add("cx-ch-screen");

    const body = lobby.querySelector(".lobby-body");
    if (!body || body.querySelector(".cx-ch-sidebar")) return;

    const tr = t();
    const sidebar = document.createElement("aside");
    sidebar.className = "cx-ch-sidebar";
    sidebar.dataset.cxInjected = "1";
    sidebar.innerHTML = `
      <button type="button" class="cx-ch-mode-card cx-is-active" data-cx-proxy="btn-create">
        <span class="cx-ch-mode-ic"><img src="/assets/icons/with/bust_in_silhouette.svg" alt="" draggable="false"></span>
        <span class="cx-ch-mode-txt"><b>${tr.privateTitle}</b><span>${tr.privateSub}</span></span>
        <span class="cx-ch-mode-arrow" aria-hidden="true">‹</span>
      </button>
      <button type="button" class="cx-ch-mode-card" data-cx-proxy="mode-online">
        <span class="cx-ch-mode-ic">${GLOBE_SVG}</span>
        <span class="cx-ch-mode-txt"><b>${tr.onlineTitle}</b><span>${tr.onlineSub}</span></span>
        <span class="cx-ch-mode-arrow" aria-hidden="true">‹</span>
      </button>
      <button type="button" class="cx-ch-mode-card" data-cx-proxy="mode-local">
        <span class="cx-ch-mode-ic"><img src="/assets/icons/with/busts_in_silhouette.svg" alt="" draggable="false"></span>
        <span class="cx-ch-mode-txt"><b>${tr.localTitle}</b><span>${tr.localSub}</span></span>
        <span class="cx-ch-mode-arrow" aria-hidden="true">‹</span>
      </button>
      <div class="cx-ch-divider"></div>
    `;
    sidebar.appendChild(createJoinBar());

    sidebar.querySelectorAll("[data-cx-proxy]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const targetId = btn.dataset.cxProxy;
        syncModeCardActiveState(targetId);
        if (window.Sound?.click) window.Sound.click();
        const real = document.getElementById(targetId);
        if (real) real.click();
      });
    });

    body.insertBefore(sidebar, body.firstChild);
  }

  function getActiveBotButton() {
    const hallBot = document.getElementById("hall-bot");
    if (hallBot && !hallBot.hidden && !hallBot.disabled) return hallBot;
    const addBot = document.getElementById("btn-addbot");
    if (addBot && !addBot.hidden && !addBot.disabled) return addBot;
    return null;
  }

  function syncLobbySlotsNow() {
    slotSyncQueued = false;
    const lobby = document.getElementById("screen-lobby");
    const slotsBox = document.getElementById("lobby-slots");
    if (!lobby || !slotsBox) return;

    const botBtn = getActiveBotButton();
    const tr = t();
    let injectedCount = 0;

    Array.from(slotsBox.children).forEach((slot) => {
      const txt = (slot.textContent || "").replace(/\s+/g, " ").trim();
      const isEmpty =
        slot.classList.contains("empty") ||
        slot.classList.contains("is-empty") ||
        slot.classList.contains("waiting") ||
        txt.includes("بانتظار") ||
        /waiting/i.test(txt);

      const existing = slot.querySelector(".cx-slot-bot-btn");
      if (isEmpty && botBtn) {
        if (!existing) {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "cx-slot-bot-btn";
          btn.textContent = tr.addBot;
          btn.addEventListener("click", (e) => {
            e.stopPropagation();
            const curBot = getActiveBotButton();
            if (curBot) curBot.click();
          });
          slot.appendChild(btn);
        }
        injectedCount++;
      } else if (existing) {
        existing.remove();
      }
    });

    const wantClass = injectedCount > 0;
    if (lobby.classList.contains("cx-ch-has-slot-bots") !== wantClass) {
      lobby.classList.toggle("cx-ch-has-slot-bots", wantClass);
    }
  }

  function queueSlotSync() {
    if (slotSyncQueued) return;
    slotSyncQueued = true;
    requestAnimationFrame(syncLobbySlotsNow);
  }

  function refreshAll() {
    if (isRefreshing) return;
    isRefreshing = true;
    try {
      ensureLobbyBg();
      applyHeadersAndRemovals();
      ensureModeScreenLayout();
      ensureLobbySidebar();
      queueSlotSync();
    } finally {
      isRefreshing = false;
    }
  }

  function scheduleRefresh() {
    if (refreshQueued) return;
    refreshQueued = true;
    requestAnimationFrame(() => {
      refreshQueued = false;
      refreshAll();
    });
  }

  function init() {
    const modeEl = document.getElementById("screen-mode");
    const lobbyEl = document.getElementById("screen-lobby");

    prevModeActive = !!(modeEl && modeEl.classList.contains("active"));
    prevLobbyActive = !!(lobbyEl && lobbyEl.classList.contains("active"));

    refreshAll();

    if (modeEl) {
      const modeObs = new MutationObserver(() => {
        const nowActive = modeEl.classList.contains("active");
        if (nowActive && !prevModeActive) scheduleRefresh();
        prevModeActive = nowActive;
      });
      modeObs.observe(modeEl, { attributes: true, attributeFilter: ["class"] });
    }

    if (lobbyEl) {
      const lobbyObs = new MutationObserver(() => {
        const nowActive = lobbyEl.classList.contains("active");
        if (nowActive && !prevLobbyActive) scheduleRefresh();
        prevLobbyActive = nowActive;
      });
      lobbyObs.observe(lobbyEl, { attributes: true, attributeFilter: ["class"] });
    }

    const slotsBox = document.getElementById("lobby-slots");
    if (slotsBox) {
      const slotObs = new MutationObserver(queueSlotSync);
      slotObs.observe(slotsBox, { childList: true });
    }

    const hallBot = document.getElementById("hall-bot");
    if (hallBot) {
      const botObs = new MutationObserver(queueSlotSync);
      botObs.observe(hallBot, { attributes: true, attributeFilter: ["hidden", "disabled"] });
    }

    window.addEventListener("storage", (e) => {
      if (e.key === "ludo.prefs") scheduleRefresh();
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();
