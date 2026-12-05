(() => {
  "use strict";

  const SQRT3 = Math.sqrt(3);
  const MAX_SHIMS_COUNT = 30;
  const MAX_UNIQUE_MULTI = 25;

  /* Все сообщения и подписи — в одном объекте для удобства сопровождения и перевода. */
  const TEXT = {
    empty: "—",
    number: "Введите число больше нуля",
    nonNegative: "Введите число не меньше нуля",
    bTooBig: "Ширина кулачка должна быть меньше диаметра D",
    eTooBigPrefix: "С такими данными заготовка не удержится в патроне: эксцентриситет слишком велик для Ø",
    eTooBigLimit: ". Предел для этого способа — меньше ",
    hZeroByWidth: "При заданной ширине кулачка b плоская подкладка на всю ширину даёт смещение больше требуемого уже за счёт вогнутости кулачка. Используйте узкую или круглую прокладку (оставьте поле b пустым).",
    highRatio: "Отношение e / D больше 0,1: зажим менее надёжен — обязательно проверьте биение по ИЧ и снизьте режимы резания.",
    tolTooBig: "Допуск на эксцентриситет не меньше самого эксцентриситета e.",
    eccOutside: "Эксцентрик Ød со смещением e выходит за пределы заготовки ØD (не хватает ",
    eccOutsideSuffix: " мм на сторону).",
    eccLargerThanD: "Диаметр эксцентрика d больше диаметра зажима D — уступ показан от Ød к ØD.",
    revHTooBigPrefix: "Слишком толстая подкладка для Ø",
    revHTooBigSuffix: ": заготовка не удержится в патроне. Максимум для этого способа — меньше ",
    label1Jaw: "Толщина подкладки (под 1 кулачок)",
    label2Jaws: "Толщина подкладки (под каждый из 2 кулачков)",
    formula1Narrow: "h = 1,5·e − (D − √(D² − 3·e²)) / 2",
    formula2Narrow: "h = 1,5·e + (D − √(D² − 3·e²)) / 2",
    formula1Width: "h = 1,5·e − (D − √(D² − (e·√3 − b)²)) / 2",
    formula2WidthSmall: "h = 1,5·e − (D − √(D² − b²)) / 2  (при e·√3 ≤ b)",
    formula2WidthLarge: "h = 1,5·e + (√(D² − b²) − √(D² − (e·√3 − b)²)) / 2",
    revFormulaNarrow: "Точное решение по D и h (приближённо e ≈ h / 1,5)",
    revFormulaWidth: "Точное решение по D, h и ширине кулачка b",
    pickNeedTarget: "Задайте диаметр D и эксцентриситет e в карточке «Толщина подкладки».",
    pickInvalidList: "Введите положительные толщины подкладок через пробел или «;» (например: 0,5; 1; 2).",
    pickTooMany: "Слишком много подкладок: введите не более " + MAX_SHIMS_COUNT + " значений.",
    pickNoValid: "Из указанных подкладок не удалось собрать рабочий пакет для ØD — проверьте толщины или переключите режим наличия.",
    pickNo2Jaws: "Нет парных подкладок одинаковой толщины",
    pick1Name: "Под 1 кулачок",
    pick2Name: "Под 2 кулачка",
    pickInTol: "в допуске",
    pickOutTol: "вне допуска",
    pickJawA: "К1: ",
    pickJawB: " · К2: ",
    pickEachOf2: " × 2 (под каждый кулачок)",
    pickComboPrefix: "Набор: ",
    caption1: "O — ось патрона (ось эксцентрика Ød), O′ — ось заготовки ØD. Подкладка h под одним кулачком выделена цветом.",
    caption2: "O — ось патрона (ось эксцентрика Ød), O′ — ось заготовки ØD. Две одинаковые подкладки h под двумя кулачками выделены цветом.",
  };

  const { readNumber, formatNumber, formatSigned, setHint, setMessage, radioValue, syncShare } = window.Keezuf;

  const byId = (id) => document.getElementById(id);
  const all = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const out = (key) => document.querySelector('[data-out="' + key + '"]');
  const row = (key) => document.querySelector('[data-row="' + key + '"]');
  const alertOf = (key) => document.querySelector('[data-alert="' + key + '"]');
  const warnOf = (key) => document.querySelector('[data-warn="' + key + '"]');
  const sharedOf = (key) => document.querySelector('[data-shared="' + key + '"]');
  const optionOf = (key) => document.querySelector('[data-option="' + key + '"]');

  const num = (value) => formatNumber(value, 3);
  const pct = (value) => formatNumber(value, 1);
  const signedNum = (value) => formatSigned(value, 3);
  const ok = (parsed) => !parsed.empty && !parsed.invalid;

  function setText(key, value) {
    const node = out(key);
    if (node) {
      node.textContent = value;
    }
  }

  const setAlert = (key, message) => setMessage(alertOf(key), message);
  const setWarn = (key, message) => setMessage(warnOf(key), message);

  /* --- Геометрия трёхкулачкового патрона ------------------------------------- */

  /* Максимальный физически удерживаемый эксцентриситет e при диаметре D
     и ширине кулачка b (b = 0 — точечный/узкий контакт). */
  function maxEccentricity(D, b, jaws) {
    if (!(D > 0) || b < 0 || b >= D) {
      return 0;
    }
    if (jaws === 1) {
      return Math.min((D / 2 + b) / SQRT3, D / 2);
    }
    const rad = Math.max(0, 4 * D * D - b * b);
    const limit = (SQRT3 * b + Math.sqrt(rad)) / 4;
    return Math.min(limit, D / 2);
  }

  /* Точная толщина подкладки h по D, e, ширине кулачка b и числу кулачков (1 или 2). */
  function shimThickness(D, e, b, jaws) {
    if (!(D > 0) || !(e > 0) || b < 0 || b >= D) {
      return null;
    }
    if (jaws === 1) {
      const u = e * SQRT3 - b;
      const rad = D * D - u * u;
      if (rad < 0) {
        return null;
      }
      return 1.5 * e - (D - Math.sqrt(rad)) / 2;
    }
    const sTerm = Math.sqrt(D * D - b * b);
    if (e * SQRT3 <= b) {
      return 1.5 * e - (D - sTerm) / 2;
    }
    const u = e * SQRT3 - b;
    const rad = D * D - u * u;
    if (rad < 0) {
      return null;
    }
    return 1.5 * e + (sTerm - Math.sqrt(rad)) / 2;
  }

  /* Максимальная допустимая толщина подкладки для данных D, b, jaws. */
  function maxShimThickness(D, b, jaws) {
    const maxE = maxEccentricity(D, b, jaws);
    if (!(maxE > 1e-6)) {
      return 0;
    }
    const h = shimThickness(D, maxE - 1e-7, b, jaws);
    return h !== null && h > 0 ? h : 0;
  }

  /* Обратная задача: найти e по D, h, b, jaws (бисекция на строго возрастающей функции). */
  function solveEccentricity(D, h, b, jaws) {
    if (!(D > 0) || !(h > 0) || b < 0 || b >= D) {
      return null;
    }
    const maxE = maxEccentricity(D, b, jaws);
    if (!(maxE > 1e-6)) {
      return null;
    }
    const hLo = shimThickness(D, 1e-9, b, jaws);
    const hHi = shimThickness(D, maxE - 1e-7, b, jaws);
    if (hLo === null || hHi === null || h < hLo || h >= hHi) {
      return null;
    }
    let lo = 0;
    let hi = maxE - 1e-7;
    for (let i = 0; i < 64; i += 1) {
      const mid = (lo + hi) / 2;
      const val = shimThickness(D, mid, b, jaws);
      if (val === null || val > h) {
        hi = mid;
      } else {
        lo = mid;
      }
    }
    return (lo + hi) / 2;
  }

  /* --- Карточка 1: Толщина подкладки + контроль по ИЧ ------------------------ */

  const shimInputs = {
    d: byId("shim-d"),
    e: byId("shim-e"),
    b: byId("shim-b"),
    tol: byId("shim-tol"),
    ed: byId("shim-ed"),
  };

  function updateChuckDiagram(jaws, D, e, b, h) {
    const svg = byId("fig-chuck");
    if (!svg) {
      return;
    }
    const g1 = svg.querySelector('[data-mode="1"]');
    const g2 = svg.querySelector('[data-mode="2"]');
    if (g1 && g2) {
      if (jaws === 1) {
        g1.removeAttribute("hidden");
        g2.setAttribute("hidden", "");
      } else {
        g1.setAttribute("hidden", "");
        g2.removeAttribute("hidden");
      }
    }

    const dText = D ? "Ø" + num(D) : "ØD";
    const eText = e ? "e = " + num(e) : "e";
    const bText = b > 0 ? "b = " + num(b) : "b";
    const hText1 = h !== null ? "h = " + num(h) : "h";
    const hText2 = h !== null ? num(h) + " × 2" : "h × 2";

    byId("fig1-d").textContent = dText;
    byId("fig2-d").textContent = dText;
    byId("fig1-e").textContent = eText;
    byId("fig2-e").textContent = eText;
    byId("fig1-b").textContent = bText;
    byId("fig2-b").textContent = bText;
    byId("fig1-h").textContent = hText1;
    byId("fig2-h").textContent = hText2;

    setText("fig-chuck-caption", jaws === 1 ? TEXT.caption1 : TEXT.caption2);

    const aria = h !== null && D && e
      ? "Схема установки в трёхкулачковом патроне: " +
        (jaws === 1 ? "подкладка под 1 кулачок" : "две подкладки под 2 кулачка") +
        " толщиной " + num(h) + " мм для заготовки Ø" + num(D) + " мм и эксцентриситета " + num(e) + " мм"
      : "Схема установки подкладки в трёхкулачковом патроне";
    svg.setAttribute("aria-label", aria);
  }

  function updateShim() {
    const jaws = Number(radioValue("shim-jaws")) === 2 ? 2 : 1;
    const dParsed = readNumber(shimInputs.d);
    const eParsed = readNumber(shimInputs.e);
    const bParsed = readNumber(shimInputs.b, true);
    const tolParsed = readNumber(shimInputs.tol, true);
    const edParsed = readNumber(shimInputs.ed);

    setHint(shimInputs.d, dParsed.invalid ? TEXT.number : "");
    setHint(shimInputs.e, eParsed.invalid ? TEXT.number : "");
    setHint(shimInputs.b, bParsed.invalid ? TEXT.nonNegative : "");
    setHint(shimInputs.tol, tolParsed.invalid ? TEXT.nonNegative : "");
    setHint(shimInputs.ed, edParsed.invalid ? TEXT.number : "");

    setText("shim-label", jaws === 1 ? TEXT.label1Jaw : TEXT.label2Jaws);

    const D = ok(dParsed) ? dParsed.value : null;
    const e = ok(eParsed) ? eParsed.value : null;
    const b = ok(bParsed) ? bParsed.value : 0;
    const tol = ok(tolParsed) ? tolParsed.value : 0;
    const ed = ok(edParsed) ? edParsed.value : null;

    let bError = false;
    if (D !== null && b > 0 && b >= D) {
      setHint(shimInputs.b, TEXT.bTooBig);
      bError = true;
    }

    let h = null;
    let alertMsg = "";
    let warnMsg = "";

    /* Формула в подписи соответствует текущему режиму. */
    let formulaText = jaws === 1 ? TEXT.formula1Narrow : TEXT.formula2Narrow;
    if (b > 0) {
      if (jaws === 1) {
        formulaText = TEXT.formula1Width;
      } else if (e !== null && e * SQRT3 <= b) {
        formulaText = TEXT.formula2WidthSmall;
      } else {
        formulaText = TEXT.formula2WidthLarge;
      }
    }
    setText("shim-formula", formulaText);

    if (D !== null && e !== null && !bError && !bParsed.invalid) {
      const maxE = maxEccentricity(D, b, jaws);
      if (e >= maxE) {
        alertMsg = TEXT.eTooBigPrefix + num(D) + TEXT.eTooBigLimit + num(maxE) + " мм.";
      } else {
        const rawH = shimThickness(D, e, b, jaws);
        if (rawH === null) {
          alertMsg = TEXT.eTooBigPrefix + num(D) + TEXT.eTooBigLimit + num(maxE) + " мм.";
        } else if (rawH <= 0) {
          alertMsg = TEXT.hZeroByWidth;
        } else {
          h = rawH;
          if (e / D > 0.1) {
            warnMsg = TEXT.highRatio;
          }
        }
      }
    }

    setAlert("shim", alertMsg);
    setWarn("shim", warnMsg);

    const approx = e !== null ? 1.5 * e : null;
    setText("shim-h", h !== null ? num(h) : TEXT.empty);
    setText("shim-approx", approx !== null ? num(approx) + " мм" : TEXT.empty);
    setText("shim-corr", h !== null && approx !== null ? signedNum(h - approx) + " мм" : TEXT.empty);
    setText(
      "shim-ratio",
      D !== null && e !== null ? num(e / D) + " (" + pct((e / D) * 100) + " %)" : TEXT.empty
    );

    /* Контроль результата по ИЧ. */
    let checkWarn = "";
    const tirTolRow = row("check-tir-tol");
    const stepRow = row("check-step");

    if (D !== null && e !== null) {
      const tir = 2 * e;
      setText("check-tir", num(tir) + " мм");

      if (tol > 0 && !tolParsed.invalid) {
        if (tol >= e) {
          tirTolRow.hidden = true;
          checkWarn = TEXT.tolTooBig;
        } else {
          tirTolRow.hidden = false;
          setText("check-tir-tol", num(2 * (e - tol)) + " … " + num(2 * (e + tol)) + " мм");
        }
      } else {
        tirTolRow.hidden = true;
      }

      const rMin = D / 2 - e;
      const rMax = D / 2 + e;
      setText("check-rad", num(rMin) + " / " + num(rMax) + " мм");

      if (ed !== null && !edParsed.invalid) {
        stepRow.hidden = false;
        const diffHalf = Math.abs(D - ed) / 2;
        const stepMin = diffHalf - e;
        const stepMax = diffHalf + e;
        if (ed > D) {
          setText("check-step", num(stepMin) + " / " + num(stepMax) + " мм");
          checkWarn = checkWarn || TEXT.eccLargerThanD;
        } else {
          setText("check-step", num(stepMin) + " / " + num(stepMax) + " мм");
          if (stepMin < 0) {
            checkWarn = checkWarn || (TEXT.eccOutside + num(-stepMin) + TEXT.eccOutsideSuffix);
          }
        }
      } else {
        stepRow.hidden = true;
        setText("check-step", TEXT.empty);
      }
    } else {
      setText("check-tir", TEXT.empty);
      setText("check-rad", TEXT.empty);
      setText("check-step", TEXT.empty);
      tirTolRow.hidden = true;
      stepRow.hidden = ed === null;
    }

    setWarn("check", checkWarn);
    updateChuckDiagram(jaws, D, e, bError ? 0 : b, h);

    return D !== null && e !== null && !bError && !bParsed.invalid
      ? { D, e, b, tol: tol > 0 && !tolParsed.invalid && tol < e ? tol : 0 }
      : null;
  }

  /* --- Карточка 2: Эксцентриситет по подкладке + схема ИЧ -------------------- */

  const revInputs = {
    d: byId("rev-d"),
    h: byId("rev-h"),
    b: byId("rev-b"),
  };

  function updateCheckDiagram(D, e) {
    const svg = byId("fig-check");
    if (!svg) {
      return;
    }
    if (D !== null && e !== null) {
      const rMin = D / 2 - e;
      const rMax = D / 2 + e;
      const tir = 2 * e;
      byId("fig-rmax").textContent = "Rмакс " + num(rMax);
      byId("fig-rmin").textContent = "Rмин " + num(rMin);
      byId("fig-rev-e").textContent = "e = " + num(e);
      byId("fig-rev-tir").textContent = "2·e = " + num(tir);
      svg.setAttribute(
        "aria-label",
        "Схема контроля по ИЧ: эксцентриситет " + num(e) + " мм, полное биение " + num(tir) +
          " мм, смещение от оси от " + num(rMin) + " до " + num(rMax) + " мм"
      );
    } else {
      byId("fig-rmax").textContent = "Rмакс";
      byId("fig-rmin").textContent = "Rмин";
      byId("fig-rev-e").textContent = "e";
      byId("fig-rev-tir").textContent = "2·e";
      svg.setAttribute("aria-label", "Схема контроля эксцентрика по индикатору часового типа");
    }
  }

  function updateReverse() {
    const jaws = Number(radioValue("rev-jaws")) === 2 ? 2 : 1;
    const dParsed = readNumber(revInputs.d);
    const hParsed = readNumber(revInputs.h);
    const bParsed = readNumber(revInputs.b, true);

    setHint(revInputs.d, dParsed.invalid ? TEXT.number : "");
    setHint(revInputs.h, hParsed.invalid ? TEXT.number : "");
    setHint(revInputs.b, bParsed.invalid ? TEXT.nonNegative : "");

    const D = ok(dParsed) ? dParsed.value : null;
    const h = ok(hParsed) ? hParsed.value : null;
    const b = ok(bParsed) ? bParsed.value : 0;

    let bError = false;
    if (D !== null && b > 0 && b >= D) {
      setHint(revInputs.b, TEXT.bTooBig);
      bError = true;
    }

    setText("rev-formula", b > 0 ? TEXT.revFormulaWidth : TEXT.revFormulaNarrow);

    let e = null;
    let alertMsg = "";
    let warnMsg = "";

    if (D !== null && h !== null && !bError && !bParsed.invalid) {
      const solved = solveEccentricity(D, h, b, jaws);
      if (solved === null) {
        const maxH = maxShimThickness(D, b, jaws);
        alertMsg = TEXT.revHTooBigPrefix + num(D) + TEXT.revHTooBigSuffix + num(maxH) + " мм.";
      } else {
        e = solved;
        if (e / D > 0.1) {
          warnMsg = TEXT.highRatio;
        }
      }
    }

    setAlert("rev", alertMsg);
    setWarn("rev", warnMsg);

    setText("rev-e", e !== null ? num(e) : TEXT.empty);
    setText("rev-tir", e !== null ? num(2 * e) + " мм" : TEXT.empty);
    setText("rev-rad", e !== null && D !== null ? num(D / 2 - e) + " / " + num(D / 2 + e) + " мм" : TEXT.empty);
    setText("rev-approx", h !== null ? num(h / 1.5) + " мм" : TEXT.empty);
    setText(
      "rev-ratio",
      e !== null && D !== null ? num(e / D) + " (" + pct((e / D) * 100) + " %)" : TEXT.empty
    );

    updateCheckDiagram(D, e);
  }

  /* --- Карточка 3: Подбор из имеющихся подкладок ----------------------------- */

  const pickListInput = byId("pick-list");

  function parseShimList(raw) {
    /* Запятая перед пробелом или концом строки — разделитель списка,
       а запятая внутри числа («0,5») — десятичный разделитель. */
    const normalized = raw
      .replace(/,(?=\s|$)/g, " ")
      .replace(/;/g, " ")
      .trim();

    if (normalized === "") {
      return { empty: true, items: [] };
    }

    const tokens = normalized.split(/\s+/);
    if (tokens.length > MAX_SHIMS_COUNT) {
      return { error: TEXT.pickTooMany };
    }

    const items = [];
    for (let i = 0; i < tokens.length; i += 1) {
      const cleaned = tokens[i].replace(/,/g, ".").replace(/\.$/, "");
      if (!/^\d*\.?\d+$/.test(cleaned)) {
        return { error: TEXT.pickInvalidList };
      }
      const val = Number(cleaned);
      if (!Number.isFinite(val) || val <= 0) {
        return { error: TEXT.pickInvalidList };
      }
      items.push(val);
    }

    items.sort((a, b) => a - b);
    return { items };
  }

  function formatPack(values) {
    return values.map((v) => num(v)).join(" + ");
  }

  function compareCandidates(a, b) {
    if (!a) {
      return 1;
    }
    if (!b) {
      return -1;
    }
    const errDiff = a.absErr - b.absErr;
    if (Math.abs(errDiff) > 1e-4) {
      return errDiff;
    }
    /* При одинаковой точности предпочитаем меньше пластин. */
    if (a.pieces !== b.pieces) {
      return a.pieces - b.pieces;
    }
    return a.jaws - b.jaws;
  }

  /* Генерация всех наборов 1..maxCount из штучного списка (с битовой маской). */
  function generateSingleSubsets(items, maxCount) {
    const subsets = [];
    const n = items.length;
    const chosen = [];

    function walk(start, mask, sum) {
      if (chosen.length > 0) {
        subsets.push({ mask, sum, values: chosen.slice(), count: chosen.length });
      }
      if (chosen.length === maxCount) {
        return;
      }
      for (let i = start; i < n; i += 1) {
        chosen.push(items[i]);
        walk(i + 1, mask | (1 << i), sum + items[i]);
        chosen.pop();
      }
    }

    walk(0, 0, 0);
    return subsets;
  }

  /* Генерация уникальных толщин 1..maxCount с повторениями (режим «с запасом»). */
  function generateMultiPacks(items, maxCount) {
    const unique = [];
    items.forEach((v) => {
      if (unique.length === 0 || Math.abs(v - unique[unique.length - 1]) > 1e-6) {
        unique.push(v);
      }
    });
    const list = unique.slice(0, MAX_UNIQUE_MULTI);
    const bySum = new Map();
    const chosen = [];

    function walk(start, sum) {
      if (chosen.length > 0) {
        const key = Math.round(sum * 10000);
        const existing = bySum.get(key);
        if (!existing || chosen.length < existing.count) {
          bySum.set(key, { sum, values: chosen.slice(), count: chosen.length });
        }
      }
      if (chosen.length === maxCount) {
        return;
      }
      for (let i = start; i < list.length; i += 1) {
        chosen.push(list[i]);
        walk(i, sum + list[i]);
        chosen.pop();
      }
    }

    walk(0, 0);
    return Array.from(bySum.values());
  }

  function findBestOptions(target, items, stockMode, maxCount) {
    const { D, e: targetE, b } = target;
    let best1 = null;
    let best2 = null;

    if (stockMode === "multi") {
      const packs = generateMultiPacks(items, maxCount);
      packs.forEach((pack) => {
        const e1 = solveEccentricity(D, pack.sum, b, 1);
        if (e1 !== null) {
          const cand1 = {
            jaws: 1,
            h: pack.sum,
            e: e1,
            diff: e1 - targetE,
            absErr: Math.abs(e1 - targetE),
            pieces: pack.count,
            comboText: formatPack(pack.values) + " мм",
          };
          if (compareCandidates(cand1, best1) < 0) {
            best1 = cand1;
          }
        }
        const e2 = solveEccentricity(D, pack.sum, b, 2);
        if (e2 !== null) {
          const cand2 = {
            jaws: 2,
            h: pack.sum,
            e: e2,
            diff: e2 - targetE,
            absErr: Math.abs(e2 - targetE),
            pieces: pack.count * 2,
            comboText: formatPack(pack.values) + " мм" + TEXT.pickEachOf2,
          };
          if (compareCandidates(cand2, best2) < 0) {
            best2 = cand2;
          }
        }
      });
      return { best1, best2 };
    }

    /* Режим «по 1 шт»: каждая введённая толщина — одна физическая пластина. */
    const subsets = generateSingleSubsets(items, maxCount);
    const bySumKey = new Map();

    subsets.forEach((sub) => {
      const key = Math.round(sub.sum * 10000);
      if (!bySumKey.has(key)) {
        bySumKey.set(key, []);
      }
      bySumKey.get(key).push(sub);

      const e1 = solveEccentricity(D, sub.sum, b, 1);
      if (e1 !== null) {
        const cand1 = {
          jaws: 1,
          h: sub.sum,
          e: e1,
          diff: e1 - targetE,
          absErr: Math.abs(e1 - targetE),
          pieces: sub.count,
          comboText: formatPack(sub.values) + " мм",
        };
        if (compareCandidates(cand1, best1) < 0) {
          best1 = cand1;
        }
      }
    });

    /* Для 2 кулачков ищем два непересекающихся набора одинаковой суммарной толщины. */
    bySumKey.forEach((group) => {
      if (group.length < 2) {
        return;
      }
      const sum = group[0].sum;
      const e2 = solveEccentricity(D, sum, b, 2);
      if (e2 === null) {
        return;
      }

      const absErr = Math.abs(e2 - targetE);
      if (best2 && absErr > best2.absErr + 1e-4) {
        return;
      }

      /* Сортируем по числу пластин, чтобы сразу найти самый компактный парный набор. */
      group.sort((a, bItem) => a.count - bItem.count);
      let pair = null;
      const cap = Math.min(group.length, 48);
      for (let i = 0; i < cap; i += 1) {
        for (let j = i + 1; j < cap; j += 1) {
          if ((group[i].mask & group[j].mask) === 0) {
            const totalPieces = group[i].count + group[j].count;
            if (!pair || totalPieces < pair.pieces) {
              pair = { a: group[i], b: group[j], pieces: totalPieces };
            }
            break;
          }
        }
      }
      if (!pair) {
        return;
      }

      const textA = formatPack(pair.a.values);
      const textB = formatPack(pair.b.values);
      const comboText =
        textA === textB
          ? textA + " мм" + TEXT.pickEachOf2
          : TEXT.pickJawA + textA + " мм" + TEXT.pickJawB + textB + " мм";

      const cand2 = {
        jaws: 2,
        h: sum,
        e: e2,
        diff: e2 - targetE,
        absErr,
        pieces: pair.pieces,
        comboText,
      };
      if (compareCandidates(cand2, best2) < 0) {
        best2 = cand2;
      }
    });

    return { best1, best2 };
  }

  function fillPickOption(prefix, candidate, emptyReason) {
    if (!candidate) {
      setText(prefix + "-combo", emptyReason || TEXT.empty);
      setText(prefix + "-h", TEXT.empty);
      setText(prefix + "-e", TEXT.empty);
      setText(prefix + "-diff", TEXT.empty);
      setText(prefix + "-tir", TEXT.empty);
      return;
    }
    setText(prefix + "-combo", candidate.comboText);
    setText(prefix + "-h", num(candidate.h) + " мм");
    setText(prefix + "-e", num(candidate.e) + " мм");
    setText(prefix + "-diff", signedNum(candidate.diff) + " мм");
    setText(prefix + "-tir", num(2 * candidate.e) + " мм");
  }

  function updatePicker(target) {
    const parsed = parseShimList(pickListInput.value);
    setHint(pickListInput, parsed.error || "");

    const opt1 = optionOf("1");
    const opt2 = optionOf("2");
    const badge = out("pick-badge");
    opt1.classList.remove("is-best");
    opt2.classList.remove("is-best");
    badge.hidden = true;

    if (!target) {
      sharedOf("pick").textContent = TEXT.pickNeedTarget;
      setText("pick-best-main", TEXT.empty);
      setText("pick-best-combo", TEXT.empty);
      setAlert("pick", "");
      fillPickOption("pick-1", null);
      fillPickOption("pick-2", null);
      return;
    }

    const h1Need = shimThickness(target.D, target.e, target.b, 1);
    const h2Need = shimThickness(target.D, target.e, target.b, 2);
    const parts = [
      "Заготовка Ø" + num(target.D),
      "цель e = " + num(target.e) + " мм",
    ];
    if (target.b > 0) {
      parts.push("b = " + num(target.b) + " мм");
    }
    if (target.tol > 0) {
      parts.push("допуск ±" + num(target.tol) + " мм");
    }
    if (h1Need !== null && h1Need > 0 && target.e < maxEccentricity(target.D, target.b, 1)) {
      parts.push("1 кулачок ≈ " + num(h1Need) + " мм");
    }
    if (h2Need !== null && h2Need > 0 && target.e < maxEccentricity(target.D, target.b, 2)) {
      parts.push("2 кулачка ≈ " + num(h2Need) + " мм");
    }
    sharedOf("pick").textContent = parts.join(" · ");

    if (parsed.empty || parsed.error) {
      setText("pick-best-main", TEXT.empty);
      setText("pick-best-combo", TEXT.empty);
      setAlert("pick", "");
      fillPickOption("pick-1", null);
      fillPickOption("pick-2", null);
      return;
    }

    const stockMode = radioValue("pick-stock") === "multi" ? "multi" : "single";
    const maxCount = Math.min(3, Math.max(1, Number(radioValue("pick-max")) || 3));
    const { best1, best2 } = findBestOptions(target, parsed.items, stockMode, maxCount);

    fillPickOption("pick-1", best1, TEXT.empty);
    fillPickOption("pick-2", best2, stockMode === "single" ? TEXT.pickNo2Jaws : TEXT.empty);

    const winner = compareCandidates(best1, best2) <= 0 ? best1 : best2;
    if (!winner) {
      setText("pick-best-main", TEXT.empty);
      setText("pick-best-combo", TEXT.empty);
      setAlert("pick", TEXT.pickNoValid);
      return;
    }

    setAlert("pick", "");
    const methodName = winner.jaws === 1 ? TEXT.pick1Name : TEXT.pick2Name;
    setText("pick-best-main", methodName + " · " + num(winner.h) + " мм");
    setText(
      "pick-best-combo",
      TEXT.pickComboPrefix + winner.comboText + " → e = " + num(winner.e) + " мм (" + signedNum(winner.diff) + " мм), ИЧ: " + num(2 * winner.e) + " мм"
    );

    (winner.jaws === 1 ? opt1 : opt2).classList.add("is-best");

    if (target.tol > 0) {
      const inTol = winner.absErr <= target.tol + 1e-9;
      badge.textContent = inTol ? TEXT.pickInTol : TEXT.pickOutTol;
      badge.className = "ecc-badge " + (inTol ? "ecc-badge--ok" : "ecc-badge--out");
      badge.hidden = false;
    }
  }

  /* --- Связывание событий ---------------------------------------------------- */

  function updateAll() {
    const target = updateShim();
    updateReverse();
    updatePicker(target);
  }

  all(".field-input").forEach((input) => {
    input.addEventListener("input", () => {
      if (input.dataset.share) {
        syncShare(input);
      }
      updateAll();
    });
  });

  all('input[type="radio"]').forEach((radio) => {
    radio.addEventListener("change", updateAll);
  });

  updateAll();
})();
