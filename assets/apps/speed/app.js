(() => {
  "use strict";

  /* Тексты, которые формирует скрипт, — в одном месте. */
  const TEXT = {
    invalid: "Введите число больше нуля",
    overflow: "С такими числами расчёт не получается: результат выходит за допустимые пределы. Уменьшите значения.",
    loadError: "Не удалось загрузить справочные данные о скоростях. Проверьте соединение и обновите страницу.",
    loading: "Загрузка справочных данных…",
    insertPrefix: "Вставится в карточку 1: ",
    insertedPrefix: "Вставлено в карточку 1: ",
    insertedSuffix: ", режим «Обороты»",
    insertUnavailable: "Вставка недоступна: справочные данные не загрузились.",
    empty: "—",
    modes: {
      rpm: {
        label: "Частота вращения",
        unit: "об/мин",
        formula: "n = 1000 · v / (π · D)",
      },
      speed: {
        label: "Скорость резания",
        unit: "м/мин",
        formula: "v = π · D · n / 1000",
      },
    },
  };

  const displayFormat = new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 1 });
  const inputFormat = new Intl.NumberFormat("ru-RU", {
    maximumFractionDigits: 1,
    useGrouping: false,
  });

  const readNumber = window.Keezuf.readNumber;
  const byId = (id) => document.getElementById(id);

  /* --- Карточка 1: обороты и скорость резания --- */

  const resultLabel = byId("calc-result-label");
  const resultValue = byId("calc-result-value");
  const resultUnit = byId("calc-result-unit");
  const formula = byId("calc-formula");
  const calcAlert = byId("calc-alert");

  const speedInput = byId("input-speed");
  const speedHint = byId("hint-input-speed");
  const rpmInput = byId("input-rpm");
  const rpmHint = byId("hint-input-rpm");
  const diameterInput = byId("input-diameter");
  const diameterHint = byId("hint-input-diameter");

  const modeRadios = Array.from(document.querySelectorAll('input[name="calc-mode"]'));
  const rpmModeRadio = document.querySelector('input[name="calc-mode"][value="rpm"]');

  const modeFields = new Map();
  document.querySelectorAll("[data-mode-field]").forEach((field) => {
    modeFields.set(field.dataset.modeField, field);
  });

  function currentMode() {
    const checked = modeRadios.find((radio) => radio.checked);
    return checked ? checked.value : "rpm";
  }

  /* Какой режим сейчас на экране: нужно, чтобы при переключении перенести
     посчитанное значение в поле нового режима. */
  let activeMode = "rpm";

  /* Подпись, единица, формула и цвет результата — по выбранному режиму. */
  function syncMode(mode) {
    const meta = TEXT.modes[mode] || TEXT.modes.rpm;
    const isRpm = mode === "rpm";

    modeFields.get("rpm").hidden = !isRpm;
    modeFields.get("speed").hidden = isRpm;

    resultLabel.textContent = meta.label;
    resultUnit.textContent = meta.unit;
    formula.textContent = meta.formula;

    resultValue.classList.toggle("value-mint", isRpm);
    resultValue.classList.toggle("value-accent", !isRpm);
  }

  /* Подсказка ошибки висит под полем; пустое поле ошибкой не считается. */
  function checkField(input, hint) {
    const parsed = readNumber(input);
    const invalid = Boolean(parsed.invalid);

    hint.textContent = invalid ? TEXT.invalid : "";
    hint.hidden = !invalid;

    if (invalid) {
      input.setAttribute("aria-invalid", "true");
    } else {
      input.removeAttribute("aria-invalid");
    }

    return parsed;
  }

  function updateCalculator() {
    const mode = currentMode();
    const activeInput = mode === "rpm" ? speedInput : rpmInput;
    const activeHint = mode === "rpm" ? speedHint : rpmHint;

    const first = checkField(activeInput, activeHint);
    const diameter = checkField(diameterInput, diameterHint);
    const hasInputs = !first.empty && !first.invalid && !diameter.empty && !diameter.invalid;

    let value = Number.NaN;
    if (hasInputs) {
      value =
        mode === "rpm"
          ? (1000 * first.value) / (Math.PI * diameter.value)
          : (Math.PI * diameter.value * first.value) / 1000;
    }

    const finite = Number.isFinite(value);
    resultValue.textContent = finite ? displayFormat.format(value) : TEXT.empty;

    const overflow = hasInputs && !finite;
    calcAlert.textContent = overflow ? TEXT.overflow : "";
    calcAlert.hidden = !overflow;
  }

  /* Посчитанное значение текущего режима по полям ввода; null, если считать нечего. */
  function currentValue() {
    const first = readNumber(activeMode === "rpm" ? speedInput : rpmInput);
    const diameter = readNumber(diameterInput);

    if (first.empty || first.invalid || diameter.empty || diameter.invalid) {
      return null;
    }

    const value =
      activeMode === "rpm"
        ? (1000 * first.value) / (Math.PI * diameter.value)
        : (Math.PI * diameter.value * first.value) / 1000;

    return Number.isFinite(value) && value > 0 ? value : null;
  }

  function applyMode() {
    const mode = currentMode();

    /* Режимы показывают одну и ту же деталь с двух сторон: при переключении
       переносим посчитанное значение в поле нового режима, а не оставляем
       в нём старое число. */
    if (mode !== activeMode) {
      const carried = currentValue();
      if (carried !== null) {
        (mode === "rpm" ? speedInput : rpmInput).value = inputFormat.format(carried);
      }
      activeMode = mode;
    }

    syncMode(mode);
    updateCalculator();
  }

  [speedInput, rpmInput, diameterInput].forEach((input) => {
    input.addEventListener("input", updateCalculator);
  });

  modeRadios.forEach((radio) => {
    radio.addEventListener("change", applyMode);
  });

  /* --- Карточка 2: справочные скорости по материалам --- */

  const toolSelect = byId("tool-material");
  const toolNote = byId("tool-material-note");
  const materialSelect = byId("workpiece-material");
  const materialNote = byId("workpiece-material-note");
  const coolant = byId("coolant");
  const referenceValue = byId("reference-value");
  const applyButton = byId("apply-reference");
  const applyNote = byId("apply-note");
  const referenceStatus = byId("reference-status");
  const referenceError = byId("reference-error");

  let tools = [];
  let materials = [];
  let referenceSpeed = Number.NaN;

  /* CSV: разделитель «;», поля могут быть в кавычках, кавычка внутри поля —
     удвоенная. Переводы строк внутри кавычек тоже поддерживаются. */
  function parseCsv(text) {
    const rows = [];
    const source = text.replace(/^\uFEFF/, "");
    let row = [];
    let field = "";
    let quoted = false;

    for (let index = 0; index < source.length; index += 1) {
      const char = source[index];

      if (quoted) {
        if (char === '"') {
          if (source[index + 1] === '"') {
            field += '"';
            index += 1;
          } else {
            quoted = false;
          }
        } else {
          field += char;
        }
        continue;
      }

      if (char === '"') {
        quoted = true;
      } else if (char === ";") {
        row.push(field);
        field = "";
      } else if (char === "\n" || char === "\r") {
        if (char === "\r" && source[index + 1] === "\n") {
          index += 1;
        }
        row.push(field);
        field = "";
        rows.push(row);
        row = [];
      } else {
        field += char;
      }
    }

    if (field !== "" || row.length > 0) {
      row.push(field);
      rows.push(row);
    }

    return rows.filter((entry) => entry.some((cell) => cell.trim() !== ""));
  }

  function parseCsvNumber(value) {
    const normalized = String(value).trim().replace(/\s/g, "").replace(",", ".");
    if (!/^\d+(?:\.\d+)?$/.test(normalized)) {
      return Number.NaN;
    }
    return Number(normalized);
  }

  function parseReferenceData(toolText, materialText) {
    const toolRows = parseCsv(toolText);
    const materialRows = parseCsv(materialText);

    if (toolRows.length < 2 || materialRows.length < 2) {
      throw new Error("Нет строк данных");
    }

    const parsedTools = toolRows
      .slice(1)
      .map((row) => ({
        name: (row[0] || "").trim(),
        note: (row[1] || "").trim(),
        speed: parseCsvNumber(row[2]),
      }))
      .filter((item) => item.name && Number.isFinite(item.speed) && item.speed > 0);

    const parsedMaterials = materialRows
      .slice(1)
      .map((row) => ({
        name: (row[0] || "").trim(),
        ratio: parseCsvNumber(row[1]),
        note: (row[2] || "").trim(),
      }))
      .filter((item) => item.name && Number.isFinite(item.ratio) && item.ratio > 0);

    if (parsedTools.length === 0 || parsedMaterials.length === 0) {
      throw new Error("Нет пригодных строк");
    }

    return { tools: parsedTools, materials: parsedMaterials };
  }

  function fillSelect(select, items) {
    const options = items.map((item, index) => {
      const option = document.createElement("option");
      option.value = String(index);
      option.textContent = item.name;
      return option;
    });

    select.replaceChildren(...options);
    select.selectedIndex = 0;
    select.disabled = false;
  }

  function updateReference() {
    if (tools.length === 0 || materials.length === 0) {
      return;
    }

    const tool = tools[Number(toolSelect.value)];
    const material = materials[Number(materialSelect.value)];
    if (!tool || !material) {
      return;
    }

    toolNote.textContent = tool.note;
    materialNote.textContent = material.note;

    /* Длинные названия не помещаются в закрытый список — показываем их в подсказке. */
    toolSelect.title = tool.name;
    materialSelect.title = material.name;

    const speed = tool.speed * material.ratio * (coolant.checked ? 1.2 : 1);
    const valid = Number.isFinite(speed) && speed > 0;

    referenceSpeed = valid ? speed : Number.NaN;
    referenceValue.textContent = valid ? displayFormat.format(speed) : TEXT.empty;
    applyButton.disabled = !valid;
    applyNote.textContent = valid
      ? TEXT.insertPrefix + displayFormat.format(speed) + " м/мин"
      : TEXT.insertUnavailable;
  }

  function showReference(data) {
    tools = data.tools;
    materials = data.materials;

    fillSelect(toolSelect, tools);
    fillSelect(materialSelect, materials);

    coolant.disabled = false;
    referenceStatus.hidden = true;
    referenceError.hidden = true;
    updateReference();
  }

  function showReferenceError() {
    tools = [];
    materials = [];
    referenceSpeed = Number.NaN;

    referenceStatus.hidden = true;
    referenceError.textContent = TEXT.loadError;
    referenceError.hidden = false;

    toolSelect.disabled = true;
    materialSelect.disabled = true;
    coolant.disabled = true;
    applyButton.disabled = true;
    referenceValue.textContent = TEXT.empty;
    applyNote.textContent = TEXT.insertUnavailable;
  }

  function fetchText(url) {
    return fetch(url, { cache: "no-cache" }).then((response) => {
      if (!response.ok) {
        throw new Error("Не удалось загрузить " + url);
      }
      return response.text();
    });
  }

  function loadReferenceData() {
    referenceStatus.textContent = TEXT.loading;
    referenceStatus.hidden = false;

    Promise.all([
      fetchText("../../../assets/apps/speed/data/tool_speed.csv"),
      fetchText("../../../assets/apps/speed/data/material_ratio.csv"),
    ])
      .then(([toolText, materialText]) => {
        showReference(parseReferenceData(toolText, materialText));
      })
      .catch(() => {
        showReferenceError();
      });
  }

  function applyReference() {
    if (!Number.isFinite(referenceSpeed) || referenceSpeed <= 0) {
      return;
    }

    /* Сначала переключаем режим (он перенесёт своё значение), затем кладём
       скорость из справочника: она важнее перенесённой. */
    rpmModeRadio.checked = true;
    applyMode();
    speedInput.value = inputFormat.format(referenceSpeed);
    updateCalculator();

    applyNote.textContent =
      TEXT.insertedPrefix +
      displayFormat.format(referenceSpeed) +
      " м/мин" +
      TEXT.insertedSuffix;
  }

  toolSelect.addEventListener("change", updateReference);
  materialSelect.addEventListener("change", updateReference);
  coolant.addEventListener("change", updateReference);
  applyButton.addEventListener("click", applyReference);

  /* --- Стартовое состояние --- */

  applyMode();
  loadReferenceData();
})();
