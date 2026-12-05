/* Общие вспомогательные функции интерфейса приложений (window.Keezuf).
   Подключается в метаданных scripts: перед app.js (рядом с number-input.js). */

(() => {
  "use strict";

  const Keezuf = (window.Keezuf = window.Keezuf || {});
  const formatters = new Map();

  /* Форматирование числа в ru-RU без хвостовых нулей и без «−0». */
  Keezuf.formatNumber = function formatNumber(value, digits = 3) {
    if (!formatters.has(digits)) {
      formatters.set(digits, new Intl.NumberFormat("ru-RU", { maximumFractionDigits: digits }));
    }
    const clean = Math.abs(value) < 1e-9 ? 0 : value;
    return formatters.get(digits).format(clean);
  };

  /* Число со знаком (+ / −); при нулевом округлённом значении — «0». */
  Keezuf.formatSigned = function formatSigned(value, digits = 3) {
    const threshold = 0.5 * Math.pow(10, -digits);
    if (Math.abs(value) < threshold) {
      return "0";
    }
    return (value > 0 ? "+" : "−") + Keezuf.formatNumber(Math.abs(value), digits);
  };

  /* Подсказка ошибки под полем: обновляет текст, hidden и aria-invalid. */
  Keezuf.setHint = function setHint(input, message) {
    if (!input) {
      return;
    }
    const hintId = input.getAttribute("aria-describedby");
    const hint = hintId ? document.getElementById(hintId) : null;
    if (hint) {
      hint.textContent = message || "";
      hint.hidden = !message;
    }
    if (message) {
      input.setAttribute("aria-invalid", "true");
    } else {
      input.removeAttribute("aria-invalid");
    }
  };

  /* Текст и видимость сообщения (calc-alert, предупреждение и т. п.). */
  Keezuf.setMessage = function setMessage(node, message) {
    if (!node) {
      return;
    }
    node.textContent = message || "";
    node.hidden = !message;
  };

  /* Значение выбранной радиокнопки из группы .seg. */
  Keezuf.radioValue = function radioValue(name, root = document) {
    const checked = root.querySelector('input[name="' + name + '"]:checked');
    return checked ? checked.value : "";
  };

  /* Синхронизация полей с одинаковым data-share="..." между карточками. */
  Keezuf.syncShare = function syncShare(source, root = document) {
    const key = source && source.dataset ? source.dataset.share : "";
    if (!key) {
      return;
    }
    root.querySelectorAll('[data-share="' + key + '"]').forEach((input) => {
      if (input !== source && input.value !== source.value) {
        input.value = source.value;
      }
    });
  };
})();
