/* Уведомление об офлайн-приложении (PWA), кнопка в шапке и модальное окно
   с инструкцией по установке.

   Поведение:
   - Если раздел уже открыт как установленное приложение (standalone),
     ни уведомление, ни кнопка в шапке не показываются.
   - При первом визите показывается заметная плашка с кнопками «Подробнее» и «Окей».
   - «Окей» скрывает плашку (выбор хранится в localStorage) и показывает
     кнопку «Установить приложение» в шапке рядом с «Главная».
   - «Подробнее» и кнопка в шапке открывают окно с инструкцией и (если браузер
     поддерживает beforeinstallprompt) прямой кнопкой установки в один клик. */

(() => {
  const banner = document.getElementById("pwa-banner");
  const headerBtn = document.getElementById("pwa-install-btn");
  const modal = document.getElementById("pwa-modal");
  if (!banner || !headerBtn || !modal) {
    return;
  }

  const scopeKey = banner.dataset.pwaKey || location.pathname;
  const STORAGE_KEY = "keezuf-pwa-seen:" + scopeKey;
  const moreBtn = document.getElementById("pwa-more-btn");
  const okBtn = document.getElementById("pwa-ok-btn");
  const closeBtn = document.getElementById("pwa-modal-close");
  const doneBtn = document.getElementById("pwa-modal-done");
  const quickBox = document.getElementById("pwa-quick");
  const promptBtn = document.getElementById("pwa-prompt-btn");

  const isStandalone =
    window.matchMedia("(display-mode: standalone)").matches ||
    window.navigator.standalone === true;

  if (isStandalone) {
    banner.hidden = true;
    headerBtn.hidden = true;
    return;
  }

  let deferredPrompt = null;

  function readSeen() {
    try {
      return localStorage.getItem(STORAGE_KEY) === "1";
    } catch (error) {
      return false;
    }
  }

  function saveSeen() {
    try {
      localStorage.setItem(STORAGE_KEY, "1");
    } catch (error) {
      /* Приватный режим: скрываем на текущую сессию. */
    }
  }

  function applyState(seen) {
    banner.hidden = seen;
    headerBtn.hidden = !seen;
    document.documentElement.classList.toggle("has-install-btn", seen);
  }

  function openModal() {
    if (typeof modal.showModal === "function") {
      if (!modal.open) {
        modal.showModal();
      }
    } else {
      modal.setAttribute("open", "");
    }
  }

  function closeModal() {
    if (typeof modal.close === "function" && modal.open) {
      modal.close();
    } else {
      modal.removeAttribute("open");
    }
  }

  function dismissBanner() {
    saveSeen();
    applyState(true);
  }

  if (okBtn) {
    okBtn.addEventListener("click", dismissBanner);
  }

  if (moreBtn) {
    moreBtn.addEventListener("click", openModal);
  }

  headerBtn.addEventListener("click", openModal);

  if (closeBtn) {
    closeBtn.addEventListener("click", closeModal);
  }

  if (doneBtn) {
    doneBtn.addEventListener("click", () => {
      dismissBanner();
      closeModal();
    });
  }

  /* Клик по затемнённому фону вокруг окна закрывает инструкцию. */
  modal.addEventListener("click", (event) => {
    if (event.target === modal) {
      closeModal();
    }
  });

  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferredPrompt = event;
    if (quickBox) {
      quickBox.hidden = false;
    }
  });

  if (promptBtn) {
    promptBtn.addEventListener("click", async () => {
      if (!deferredPrompt) {
        return;
      }
      deferredPrompt.prompt();
      try {
        await deferredPrompt.userChoice;
      } catch (error) {
        /* Пользователь отменил диалог. */
      }
      deferredPrompt = null;
      if (quickBox) {
        quickBox.hidden = true;
      }
    });
  }

  window.addEventListener("appinstalled", () => {
    deferredPrompt = null;
    if (quickBox) {
      quickBox.hidden = true;
    }
    banner.hidden = true;
    headerBtn.hidden = true;
    document.documentElement.classList.remove("has-install-btn");
    closeModal();
  });

  applyState(readSeen());
})();
