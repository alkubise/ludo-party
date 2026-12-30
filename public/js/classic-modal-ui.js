"use strict";
(() => {
  const MODAL_ID = "cx-classic-modal";
  const I18N = {
    ar: {
      title: "الطور الكلاسيكي",
      subtitle: "اختر طريقة اللعب",
      privateTitle: "غرفة خاصة",
      privateSub: "العب في غرفة مع أصدقائك",
      onlineTitle: "أونلاين • Online",
      onlineSub: "منافسة مباشرة مع لاعبين",
      botsTitle: "ضد الروبوتات",
      botsSub: "العب مع روبوتات مباشرة",
      localTitle: "على نفس الجهاز",
      localSub: "لاعبون يتناوبون على جهاز واحد",
      joinBtn: "الانضمام لغرفة",
      codePlaceholder: "أدخل كود الغرفة",
      enterBtn: "دخول",
      closeAria: "إغلاق"
    },
    en: {
      title: "Classic Mode",
      subtitle: "Choose how to play",
      privateTitle: "Private Room",
      privateSub: "Play in a room with friends",
      onlineTitle: "Online • أونلاين",
      onlineSub: "Live matchmaking",
      botsTitle: "Vs Bots",
      botsSub: "Play directly against bots",
      localTitle: "Pass & Play",
      localSub: "Players take turns on one device",
      joinBtn: "Join Room",
      codePlaceholder: "Enter room code",
      enterBtn: "Join",
      closeAria: "Close"
    }
  };

  function getLang() {
    try {
      const pref = JSON.parse(localStorage.getItem("ludo.prefs") || "{}").lang;
      if (pref === "en" || pref === "ar") return pref;
    } catch {}
    return document.documentElement.lang === "en" ? "en" : "ar";
  }

  function triggerExisting(selectors, fallbackKeywords) {
    for (const sel of selectors) {
      const el = document.querySelector(sel);
      if (el && !el.closest("#" + MODAL_ID)) {
        el.click();
        return true;
      }
    }
    const candidates = Array.from(document.querySelectorAll("button, [role='button'], a"));
    for (const el of candidates) {
      if (el.closest("#" + MODAL_ID)) continue;
      const txt = (el.textContent || "").trim().toLowerCase();
      if (fallbackKeywords.some((k) => txt.includes(k))) {
        el.click();
        return true;
      }
    }
    return false;
  }

  function buildModal() {
    if (document.getElementById(MODAL_ID)) return document.getElementById(MODAL_ID);
    const modal = document.createElement("div");
    modal.id = MODAL_ID;
    modal.className = "cx-classic-modal";
    modal.setAttribute("role", "dialog");
    modal.setAttribute("aria-modal", "true");
    modal.setAttribute("aria-hidden", "true");
    modal.dataset.open = "false";

    modal.innerHTML = `
      <div class="cx-classic-modal__backdrop" data-cx-close="1"></div>
      <div class="cx-classic-modal__panel" role="document">
        <button type="button" class="cx-classic-modal__close" data-cx-close="1" aria-label="إغلاق"></button>
        <header class="cx-classic-modal__header">
          <h2 class="cx-classic-modal__title" id="cx-classic-title"></h2>
          <p class="cx-classic-modal__subtitle" id="cx-classic-subtitle"></p>
        </header>
        <div class="cx-classic-modal__grid" role="group" aria-labelledby="cx-classic-title">
          <button type="button" class="cx-classic-modal__card" data-mode="private" aria-pressed="false">
            <span class="cx-classic-modal__ico cx-classic-modal__ico--private" aria-hidden="true"></span>
            <span class="cx-classic-modal__copy">
              <strong data-i18n="privateTitle"></strong>
              <small data-i18n="privateSub"></small>
            </span>
            <span class="cx-classic-modal__arrow" aria-hidden="true">›</span>
          </button>
          <button type="button" class="cx-classic-modal__card" data-mode="online" aria-pressed="false">
            <span class="cx-classic-modal__ico cx-classic-modal__ico--online" aria-hidden="true"></span>
            <span class="cx-classic-modal__copy">
              <strong data-i18n="onlineTitle"></strong>
              <small data-i18n="onlineSub"></small>
            </span>
            <span class="cx-classic-modal__arrow" aria-hidden="true">›</span>
          </button>
          <button type="button" class="cx-classic-modal__card" data-mode="bots" aria-pressed="false">
            <span class="cx-classic-modal__ico cx-classic-modal__ico--bots" aria-hidden="true"></span>
            <span class="cx-classic-modal__copy">
              <strong data-i18n="botsTitle"></strong>
              <small data-i18n="botsSub"></small>
            </span>
            <span class="cx-classic-modal__arrow" aria-hidden="true">›</span>
          </button>
          <button type="button" class="cx-classic-modal__card" data-mode="local" aria-pressed="false">
            <span class="cx-classic-modal__ico cx-classic-modal__ico--local" aria-hidden="true"></span>
            <span class="cx-classic-modal__copy">
              <strong data-i18n="localTitle"></strong>
              <small data-i18n="localSub"></small>
            </span>
            <span class="cx-classic-modal__arrow" aria-hidden="true">›</span>
          </button>
        </div>
        <div class="cx-classic-modal__footer">
          <button type="button" class="cx-classic-modal__join" data-mode="join">
            <span class="cx-classic-modal__ico cx-classic-modal__ico--key" aria-hidden="true"></span>
            <span class="cx-classic-modal__join-label" data-i18n="joinBtn"></span>
          </button>
          <div class="cx-classic-modal__code-drawer" id="cx-classic-code-drawer" hidden>
            <input type="text" class="cx-classic-modal__code-input" id="cx-classic-code-input" maxlength="12" autocomplete="off" />
            <button type="button" class="cx-classic-modal__code-go" id="cx-classic-code-go"></button>
          </div>
        </div>
      </div>
    `;

    document.body.appendChild(modal);

    const applyLang = () => {
      const lang = getLang();
      const t = I18N[lang] || I18N.ar;
      modal.dir = lang === "en" ? "ltr" : "rtl";
      modal.lang = lang;
      modal.querySelector("#cx-classic-title").textContent = t.title;
      modal.querySelector("#cx-classic-subtitle").textContent = t.subtitle;
      modal.querySelector(".cx-classic-modal__close").setAttribute("aria-label", t.closeAria);
      modal.querySelectorAll("[data-i18n]").forEach((el) => {
        const key = el.getAttribute("data-i18n");
        if (t[key]) el.textContent = t[key];
      });
      const inp = modal.querySelector("#cx-classic-code-input");
      const go = modal.querySelector("#cx-classic-code-go");
      if (inp) inp.placeholder = t.codePlaceholder;
      if (go) go.textContent = t.enterBtn;
    };

    const selectCard = (btn) => {
      modal.querySelectorAll(".cx-classic-modal__card").forEach((c) => {
        const active = c === btn;
        c.classList.toggle("is-selected", active);
        c.setAttribute("aria-pressed", active ? "true" : "false");
      });
    };

    const closeModal = () => {
      if (modal.contains(document.activeElement)) {
        document.activeElement.blur();
      }
      modal.dataset.open = "false";
      modal.setAttribute("aria-hidden", "true");
      modal.inert = true;
    };

    const openModal = () => {
      applyLang();
      modal.dataset.open = "true";
      modal.inert = false;
      modal.setAttribute("aria-hidden", "false");
    };

    modal.addEventListener("click", (e) => {
      if (e.target.closest("[data-cx-close]")) {
        closeModal();
        return;
      }
      const card = e.target.closest(".cx-classic-modal__card");
      if (card) {
        selectCard(card);
        const mode = card.dataset.mode;
        setTimeout(() => {
          closeModal();
          if (mode === "private") {
            triggerExisting(["[data-action='private-room']", "#btn-private-room", ".btn-private"], ["غرفة خاصة", "private"]);
          } else if (mode === "online") {
            triggerExisting(["[data-action='online']", "#btn-online", ".btn-online"], ["أونلاين", "online"]);
          } else if (mode === "bots") {
            triggerExisting(["[data-action='bots']", "#btn-bots", ".btn-bots"], ["روبوتات", "bot"]);
          } else if (mode === "local") {
            triggerExisting(["[data-action='local']", "#btn-local", ".btn-local"], ["نفس الجهاز", "local", "pass"]);
          }
        }, 150);
        return;
      }
      if (e.target.closest(".cx-classic-modal__join")) {
        const drawer = modal.querySelector("#cx-classic-code-drawer");
        const inp = modal.querySelector("#cx-classic-code-input");
        if (drawer) {
          drawer.hidden = !drawer.hidden;
          if (!drawer.hidden && inp) inp.focus();
        }
      }
    });

    const submitCode = () => {
      const inp = modal.querySelector("#cx-classic-code-input");
      const code = (inp?.value || "").trim();
      if (!code) return;
      const existingInput = document.querySelector("#room-code-input, input[name='roomCode'], [data-room-code-input]");
      if (existingInput) {
        existingInput.value = code;
        existingInput.dispatchEvent(new Event("input", { bubbles: true }));
      }
      window.dispatchEvent(new CustomEvent("crownix:join-room", { detail: { code } }));
      triggerExisting(["[data-action='join-room']", "#btn-join-room"], ["الانضمام", "join"]);
      closeModal();
    };

    modal.querySelector("#cx-classic-code-go")?.addEventListener("click", submitCode);
    modal.querySelector("#cx-classic-code-input")?.addEventListener("keydown", (e) => {
      if (e.key === "Enter") submitCode();
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && modal.dataset.open === "true") closeModal();
    });

    window.addEventListener("storage", (e) => {
      if (e.key === "ludo.prefs") applyLang();
    });

    window.CrownixClassicModal = Object.freeze({ open: openModal, close: closeModal });
    applyLang();
    return modal;
  }

  // اعتراض زر كلاسيك في المنيو لفتح النافذة الأفقية مباشرة
  document.addEventListener("click", (e) => {
        const rawTarget = e.target.closest("button, [role='button'], a, .cx-btn, .cx-menu-btn, [data-mode], [data-action]");
    const txt = (rawTarget?.textContent || "").trim().toLowerCase();
    const trigger = rawTarget && (
      rawTarget.matches("#btn-classic, [data-mode='classic'], [data-action='classic'], .cx-mode-classic, [data-page='classic']") ||
      txt === "كلاسيك" || txt === "classic" || txt.startsWith("كلاسيك ")
    ) ? rawTarget : null;
    if (!trigger || trigger.closest("#" + MODAL_ID)) return;
    if (document.body.dataset.screen === "menu" || document.querySelector(".cx-land-menu")) {
      e.preventDefault();
      e.stopImmediatePropagation();
      buildModal().dataset.open = "true";
      window.CrownixClassicModal.open();
    }
  }, true);

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", buildModal, { once: true });
  } else {
    buildModal();
  }
})();