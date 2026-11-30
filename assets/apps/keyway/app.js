(() => {
  "use strict";

  const NS = "http://www.w3.org/2000/svg";

  const EMPTY = "—";
  const NUMBER = "Введите число больше нуля";
  const DEVIATION = "Число со знаком: −0,7 или +0,3";
  const SIGN = "Поставьте знак: −0,7 или +0,7";
  const ORDER = "Верхнее отклонение меньше нижнего";
  const MILL_BIG = "Фреза должна быть меньше вала";
  const DEPTH_DEEP = "С такими данными паз не получается: глубина больше радиуса вала. Уменьшите глубину или припуск.";
  const DEPTH_SMALL = "С такими данными паз не получается: фактический диаметр слишком мал для этой глубины. Проверьте диаметры.";
  const LENGTH_SHORT = "С такими данными фрезеровать нечего: длина паза не больше диаметра фрезы.";
  const LENGTH_TOL = "С таким допуском длина паза становится не больше диаметра фрезы.";
  const NO_CENTER = "Диаметры вала и фрезы — в карточке «Центр вала».";

  const format = new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 3 });

  const byId = (id) => document.getElementById(id);
  const all = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const out = (key) => document.querySelector('[data-out="' + key + '"]');
  const row = (key) => document.querySelector('[data-row="' + key + '"]');
  const alertOf = (key) => document.querySelector('[data-alert="' + key + '"]');
  const figureOf = (key) => document.querySelector('[data-figure="' + key + '"]');
  const sharedOf = (key) => document.querySelector('[data-shared="' + key + '"]');

  const num = (value) => format.format(value);
  const ok = (parsed) => !parsed.empty && !parsed.invalid;
  const rangeText = (from, to) => {
    const first = num(from);
    const last = num(to);
    return first === last ? first : first + " … " + last;
  };

  const readNumber = window.Keezuf.readNumber;
  const readSigned = window.Keezuf.readSigned;

  /* --- Поля и подсказки ------------------------------------------------------ */

  function setHint(input, message) {
    const hintId = input.getAttribute("aria-describedby");
    const hint = hintId ? byId(hintId) : null;
    if (hint) {
      hint.textContent = message;
      hint.hidden = !message;
    }
    if (message) {
      input.setAttribute("aria-invalid", "true");
    } else {
      input.removeAttribute("aria-invalid");
    }
  }

  function setText(key, value) {
    const node = out(key);
    if (node) {
      node.textContent = value;
    }
  }

  function setAlert(key, message) {
    const node = alertOf(key);
    if (!node) {
      return;
    }
    node.textContent = message;
    node.hidden = !message;
  }

  /* Отклонение без знака нельзя понять однозначно: −0,7 и +0,7 — разные допуски. */
  function signProblem(input, parsed) {
    if (parsed.empty || parsed.invalid || parsed.value === 0) {
      return "";
    }
    const raw = input.value.replace(/[\s\u00a0\u202f]/g, "");
    return /^[+\-−–—]/.test(raw) ? "" : SIGN;
  }

  /* --- Карточка «Центр вала» ------------------------------------------------- */

  const centerInput = {
    drawing: byId("center-drawing"),
    actual: byId("center-actual"),
    mill: byId("center-mill"),
  };

  function updateCenter() {
    const drawing = readNumber(centerInput.drawing);
    const actual = readNumber(centerInput.actual);
    const mill = readNumber(centerInput.mill);

    setHint(centerInput.drawing, drawing.invalid ? NUMBER : "");
    setHint(centerInput.actual, actual.invalid ? NUMBER : "");
    setHint(centerInput.mill, mill.invalid ? NUMBER : "");

    const note = byId("center-note");
    note.hidden = true;

    let data = null;

    if (ok(drawing) && ok(actual) && ok(mill)) {
      if (mill.value >= actual.value) {
        setHint(centerInput.mill, MILL_BIG);
      } else {
        const stock = actual.value - drawing.value;
        data = {
          drawing: drawing.value,
          actual: actual.value,
          mill: mill.value,
          stock: stock,
          stockSide: stock / 2,
          move: (actual.value + mill.value) / 2,
        };
        if (stock < 0) {
          note.textContent = "Фактический диаметр меньше чертёжного — припуск отрицательный.";
          note.hidden = false;
        }
      }
    }

    setText("center-move", data ? num(data.move) : EMPTY);
    setText("center-stock", data ? num(data.stock) + " мм" : EMPTY);
    setText("center-stock-side", data ? num(data.stockSide) + " мм" : EMPTY);

    drawInto("center", data, drawCenter);
    return data;
  }

  /* --- Карточка «Глубина паза» ----------------------------------------------- */

  function updateDepth(centerData) {
    const depthInput = byId("depth-value");
    const allowanceInput = byId("depth-allowance");
    const depth = readNumber(depthInput);
    const allowance = readNumber(allowanceInput, true);

    setHint(depthInput, depth.invalid ? NUMBER : "");
    setHint(allowanceInput, allowance.invalid ? "Припуск — число не меньше нуля" : "");
    sharedOf("depth").textContent = centerData ? sharedText(centerData) : NO_CENTER;

    let cut = null;
    let limit = null;
    let message = "";

    if (centerData && ok(depth) && (allowance.empty || ok(allowance))) {
      cut = depth.value + centerData.stockSide;
      if (cut >= centerData.actual / 2) {
        message = DEPTH_DEEP;
        cut = null;
      } else if (cut <= 0) {
        message = DEPTH_SMALL;
        cut = null;
      } else if (ok(allowance) && allowance.value > 0) {
        limit = depth.value + allowance.value + centerData.stockSide;
      }
    }

    setText("depth-cut", cut === null ? EMPTY : num(cut));
    setText("depth-stock", centerData ? num(centerData.stockSide) + " мм" : EMPTY);
    setAlert("depth", message);

    const limitRow = row("depth-limit");
    limitRow.hidden = limit === null;
    setText("depth-limit", limit === null ? EMPTY : num(limit) + " мм");

    drawInto(
      "depth",
      centerData && cut !== null
        ? { actual: centerData.actual, mill: centerData.mill, cut: cut }
        : null,
      drawDepth
    );
  }

  /* --- Карточка «Длина паза» ------------------------------------------------- */

  function updateLength(centerData) {
    const lengthInput = byId("length-value");
    const lowInput = byId("length-low");
    const highInput = byId("length-high");
    const length = readNumber(lengthInput);
    const low = readSigned(lowInput);
    const high = readSigned(highInput);

    setHint(lengthInput, length.invalid ? NUMBER : "");

    let lowMessage = low.invalid ? DEVIATION : signProblem(lowInput, low);
    let highMessage = high.invalid ? DEVIATION : signProblem(highInput, high);
    const lowValue = ok(low) ? low.value : 0;
    const highValue = ok(high) ? high.value : 0;

    if (!lowMessage && !highMessage && lowValue > highValue) {
      highMessage = ORDER;
    }

    setHint(lowInput, lowMessage);
    setHint(highInput, highMessage);
    sharedOf("length").textContent = centerData ? sharedText(centerData) : NO_CENTER;

    let travel = null;
    let travelText = EMPTY;
    let limitsText = EMPTY;
    let message = "";

    if (centerData && ok(length) && !lowMessage && !highMessage) {
      if (length.value <= centerData.mill) {
        message = LENGTH_SHORT;
      } else if (length.value + lowValue <= centerData.mill) {
        message = LENGTH_TOL;
      } else {
        const minLength = length.value + lowValue;
        const maxLength = length.value + highValue;
        travel = length.value - centerData.mill;
        travelText =
          lowValue === highValue ? num(travel) : rangeText(minLength - centerData.mill, maxLength - centerData.mill);
        limitsText =
          lowValue === highValue ? num(minLength) + " мм" : rangeText(minLength, maxLength) + " мм";
      }
    }

    setText("length-travel", travel === null ? EMPTY : travelText);
    setText("length-limits", travel === null ? EMPTY : limitsText);
    setAlert("length", message);

    drawInto(
      "length",
      centerData && travel !== null
        ? { length: length.value, mill: centerData.mill, actual: centerData.actual }
        : null,
      drawLength
    );
  }

  function sharedText(data) {
    return "Вал Ø" + num(data.actual) + " · чертёж Ø" + num(data.drawing) + " · фреза Ø" + num(data.mill);
  }

  /* --- Схемы ----------------------------------------------------------------- */

  function clearNode(node) {
    while (node.firstChild) {
      node.removeChild(node.firstChild);
    }
  }

  function el(tag, attrs, parent) {
    const node = document.createElementNS(NS, tag);
    Object.keys(attrs).forEach((name) => node.setAttribute(name, attrs[name]));
    if (parent) {
      parent.appendChild(node);
    }
    return node;
  }

  const coord = (value) => Math.round(value * 10) / 10;

  function line(parent, className, x1, y1, x2, y2) {
    return el(
      "line",
      { class: className, x1: coord(x1), y1: coord(y1), x2: coord(x2), y2: coord(y2) },
      parent
    );
  }

  function textNode(parent, className, x, y, content, anchor = "middle") {
    const node = el("text", { class: className, x: coord(x), y: coord(y), "text-anchor": anchor }, parent);
    node.textContent = content;
    return node;
  }

  /* Стрелка-«галочка»: остриё в точке, крылья назад по линии. */
  function arrow(tipX, tipY, ux, uy, size = 7) {
    const backX = tipX - ux * size;
    const backY = tipY - uy * size;
    const wingX = -uy * size * 0.42;
    const wingY = ux * size * 0.42;
    return (
      "M" + coord(backX + wingX) + " " + coord(backY + wingY) +
      "L" + coord(tipX) + " " + coord(tipY) +
      "L" + coord(backX - wingX) + " " + coord(backY - wingY)
    );
  }

  /* Сечение вала с пазом: дуга снизу, стенки и дно паза. */
  function partPath(radius, halfWidth, depth) {
    const cornerY = -Math.sqrt(Math.max(0, radius * radius - halfWidth * halfWidth));
    const bottomY = -radius + depth;
    return (
      "M" + coord(halfWidth) + " " + coord(cornerY) +
      "A" + coord(radius) + " " + coord(radius) + " 0 1 1 " + coord(-halfWidth) + " " + coord(cornerY) +
      "L" + coord(-halfWidth) + " " + coord(bottomY) +
      "L" + coord(halfWidth) + " " + coord(bottomY) +
      "Z"
    );
  }

  const FRAME_RATIO = 1.15;

  function fit(svg, minWidth = 300) {
    let box = null;
    try {
      box = svg.getBBox();
    } catch (error) {
      box = null;
    }
    if (!box || !(box.width > 0) || !(box.height > 0)) {
      svg.setAttribute("viewBox", "0 0 320 280");
      return;
    }
    let width = Math.max(box.width + 18, minWidth);
    let height = Math.max(box.height + 18, width / FRAME_RATIO);
    width = Math.max(width, height * FRAME_RATIO);
    const x = box.x + box.width / 2 - width / 2;
    const y = box.y + box.height / 2 - height / 2;
    svg.setAttribute("viewBox", [x, y, width, height].map(coord).join(" "));
  }

  function drawInto(key, data, draw) {
    const figure = figureOf(key);
    if (!figure) {
      return;
    }
    const svg = figure.querySelector("svg");
    if (!data) {
      figure.hidden = true;
      return;
    }
    figure.hidden = false;
    draw(svg, data);
    fit(svg);
  }

  /* Схема «центр вала»: фреза стоит сбоку от вала, размер — до оси. */
  function drawCenter(svg, data) {
    clearNode(svg);

    const R = 100;
    const scale = R / (data.actual / 2);
    const millR = (data.mill / 2) * scale;
    const millX = -(R + millR);
    const millTop = -1.05 * R;
    const millBottom = 0.55 * R;
    const yDim = -(R + 45);

    /* Паз на сечении показываем условно: важен не его размер, а положение вала. */
    const halfW = millR;
    const sagitta = R - Math.sqrt(Math.max(0, R * R - halfW * halfW));
    const hasNotch = sagitta + 8 <= 0.86 * R;
    if (hasNotch) {
      el("path", { class: "f-part", d: partPath(R, halfW, Math.max(0.34 * R, sagitta + 8)) }, svg);
    } else {
      el("circle", { class: "f-part", cx: 0, cy: 0, r: R }, svg);
    }

    line(svg, "f-axis", -R, 0, R + 26, 0);
    line(svg, "f-axis", 0, yDim - 8, 0, R + 24);
    el("circle", { class: "f-center", cx: 0, cy: 0, r: 2 }, svg);

    /* Фреза — вид сбоку: длинный прямоугольник, стоящий у края вала. */
    el(
      "rect",
      {
        class: "k-tool",
        x: coord(millX - millR),
        y: coord(millTop),
        width: coord(2 * millR),
        height: coord(millBottom - millTop),
      },
      svg
    );
    line(svg, "f-axis", millX, millBottom, millX, yDim - 6);

    /* Перемещение от касания до оси. */
    line(svg, "f-dim f-dim--a", millX, yDim, 0, yDim);
    el("path", { class: "f-arrow f-arrow--a", d: arrow(millX, yDim, -1, 0) }, svg);
    el("path", { class: "f-arrow f-arrow--a", d: arrow(0, yDim, 1, 0) }, svg);
    textNode(svg, "f-chord-text f-chord-text--a k-value", millX / 2, yDim - 9, num(data.move));

    /* Диаметр фрезы — размерной линией, как диаметр вала в карточке глубины. */
    const millDimY = millBottom + 28;
    line(svg, "f-ext f-ext--solid", millX - millR, millBottom, millX - millR, millDimY + 8);
    line(svg, "f-ext f-ext--solid", millX + millR, millBottom, millX + millR, millDimY + 8);
    line(svg, "f-dim", millX - millR, millDimY, millX + millR, millDimY);
    el("path", { class: "f-arrow f-arrow--muted", d: arrow(millX - millR, millDimY, -1, 0) }, svg);
    el("path", { class: "f-arrow f-arrow--muted", d: arrow(millX + millR, millDimY, 1, 0) }, svg);
    textNode(svg, "k-label", millX, millDimY + 22, "Ø" + num(data.mill));

    /* Диаметр вала — так же, как в карточке глубины. */
    const shaftDimY = R + 34;
    line(svg, "f-ext f-ext--solid", -R, 0, -R, shaftDimY + 8);
    line(svg, "f-ext f-ext--solid", R, 0, R, shaftDimY + 8);
    line(svg, "f-dim", -R, shaftDimY, R, shaftDimY);
    el("path", { class: "f-arrow f-arrow--muted", d: arrow(-R, shaftDimY, -1, 0) }, svg);
    el("path", { class: "f-arrow f-arrow--muted", d: arrow(R, shaftDimY, 1, 0) }, svg);
    textNode(svg, "k-label", 0, shaftDimY + 22, "Ø" + num(data.actual));

    svg.setAttribute(
      "aria-label",
      "Схема: фреза Ø" + num(data.mill) + " касается края шейки вала Ø" + num(data.actual) +
        "; перемещение до оси " + num(data.move) + " мм"
    );
  }

  /* Схема «глубина паза»: сечение с пазом и размер от поверхности вала. */
  function drawDepth(svg, data) {
    clearNode(svg);

    const R = 100;
    const scale = R / (data.actual / 2);
    const halfW = (data.mill / 2) * scale;
    const depth = data.cut * scale;
    const bottomY = -R + depth;
    const cornerY = -Math.sqrt(Math.max(0, R * R - halfW * halfW));

    el("path", { class: "f-part", d: partPath(R, halfW, depth) }, svg);
    line(svg, "f-axis", -(R + 24), 0, R + 24, 0);
    line(svg, "f-axis", 0, -(R + 22), 0, R + 22);
    el("circle", { class: "f-center", cx: 0, cy: 0, r: 2 }, svg);

    /* Срезанную поверхность вала продолжаем дугой до оси: от неё и берём глубину. */
    el(
      "path",
      {
        class: "f-ext f-ext--solid",
        d:
          "M" + coord(halfW) + " " + coord(cornerY) +
          "A" + coord(R) + " " + coord(R) + " 0 0 0 0 " + coord(-R),
      },
      svg
    );

    const xDim = Math.max(halfW + 40, 44);
    /* Уровень поверхности — от оси, а не от кромки паза. */
    line(svg, "f-ext f-ext--solid", 0, -R, xDim + 8, -R);
    line(svg, "f-ext f-ext--solid", halfW, bottomY, xDim + 8, bottomY);

    /* Узкий размер — стрелки снаружи, иначе они не помещаются в промежутке. */
    const narrow = depth < 24;
    const dimTop = narrow ? -R - 10 : -R;
    const dimBottom = narrow ? bottomY + 10 : bottomY;
    line(svg, "f-dim f-dim--a", xDim, dimTop, xDim, dimBottom);
    el("path", { class: "f-arrow f-arrow--a", d: arrow(xDim, -R, 0, narrow ? 1 : -1) }, svg);
    el("path", { class: "f-arrow f-arrow--a", d: arrow(xDim, bottomY, 0, narrow ? -1 : 1) }, svg);
    textNode(
      svg,
      "f-chord-text f-chord-text--a k-value",
      xDim + 12,
      (bottomY - R) / 2 + 5,
      num(data.cut),
      "start"
    );

    const yDim = R + 34;
    line(svg, "f-ext f-ext--solid", -R, 0, -R, yDim + 8);
    line(svg, "f-ext f-ext--solid", R, 0, R, yDim + 8);
    line(svg, "f-dim", -R, yDim, R, yDim);
    el("path", { class: "f-arrow f-arrow--muted", d: arrow(-R, yDim, -1, 0) }, svg);
    el("path", { class: "f-arrow f-arrow--muted", d: arrow(R, yDim, 1, 0) }, svg);
    textNode(svg, "k-label", 0, yDim + 22, "Ø" + num(data.actual));

    svg.setAttribute(
      "aria-label",
      "Схема: паз глубиной " + num(data.cut) + " мм от фактической поверхности вала Ø" +
        num(data.actual) + " мм"
    );
  }

  /* Схема «длина паза»: вид сверху, обрыв детали и размеры вдоль паза. */
  function drawLength(svg, data) {
    clearNode(svg);

    const scale = Math.min(230 / data.length, 150 / data.actual);
    const halfLength = (data.length * scale) / 2;
    const halfMill = (data.mill * scale) / 2;
    const R = (data.actual * scale) / 2;
    const left = -halfLength - 46;
    const right = halfLength + 46;
    const halfTravel = (data.length - data.mill) * scale / 2;
    const slotLeft = -halfLength + halfMill;
    const slotRight = halfLength - halfMill;

    /* Волны обрыва: сверху вниз — обводка обеих кромок; заливка слева идёт
       снизу вверх по тем же сегментам, поэтому фон и линия совпадают. */
    const span = (2 * R) / 4;
    const waveSteps = [];
    let waveY = -R;
    for (let index = 0; index < 4; index += 1) {
      const dir = index % 2 === 0 ? 1 : -1;
      waveSteps.push({
        y0: waveY,
        c1: waveY + span * 0.4,
        c2: waveY + span * 0.6,
        y1: waveY + span,
        dir: dir,
      });
      waveY += span;
    }

    const waveDown = (x) =>
      waveSteps
        .map((step) =>
          "C" + coord(x + step.dir * 6) + " " + coord(step.c1) +
          " " + coord(x + step.dir * 6) + " " + coord(step.c2) +
          " " + coord(x) + " " + coord(step.y1)
        )
        .join("");
    const waveUp = (x) =>
      waveSteps
        .map((step) => step)
        .reverse()
        .map((step) =>
          "C" + coord(x + step.dir * 6) + " " + coord(step.c2) +
          " " + coord(x + step.dir * 6) + " " + coord(step.c1) +
          " " + coord(x) + " " + coord(step.y0)
        )
        .join("");

    /* Тело детали заливается по тому же контуру с обрывом: фон не выглядывает за волны. */
    el(
      "path",
      {
        class: "k-body",
        d:
          "M" + coord(left) + " " + coord(-R) +
          "L" + coord(right) + " " + coord(-R) +
          waveDown(right) +
          "L" + coord(left) + " " + coord(R) +
          waveUp(left) +
          "Z",
      },
      svg
    );
    line(svg, "k-edge", left, -R, right, -R);
    line(svg, "k-edge", left, R, right, R);
    el("path", { class: "k-break", d: "M" + coord(left) + " " + coord(-R) + waveDown(left) }, svg);
    el("path", { class: "k-break", d: "M" + coord(right) + " " + coord(-R) + waveDown(right) }, svg);

    const slot =
      "M" + coord(slotLeft) + " " + coord(-halfMill) +
      "L" + coord(slotRight) + " " + coord(-halfMill) +
      "A" + coord(halfMill) + " " + coord(halfMill) + " 0 0 1 " +
      coord(slotRight) + " " + coord(halfMill) +
      "L" + coord(slotLeft) + " " + coord(halfMill) +
      "A" + coord(halfMill) + " " + coord(halfMill) + " 0 0 1 " +
      coord(slotLeft) + " " + coord(-halfMill) +
      "Z";
    el("path", { class: "k-slot", d: slot }, svg);

    line(svg, "f-axis", left, 0, right, 0);
    [-halfTravel, halfTravel].forEach((x) => {
      line(svg, "f-axis", x - 6, 0, x + 6, 0);
      line(svg, "f-axis", x, -6, x, 6);
    });

    /* Длина паза — сверху, длина фрезерования — снизу. */
    const lengthY = -R - 34;
    line(svg, "f-ext f-ext--solid", -halfLength, 0, -halfLength, lengthY - 6);
    line(svg, "f-ext f-ext--solid", halfLength, 0, halfLength, lengthY - 6);
    line(svg, "f-dim", -halfLength, lengthY, halfLength, lengthY);
    el("path", { class: "f-arrow f-arrow--muted", d: arrow(-halfLength, lengthY, -1, 0) }, svg);
    el("path", { class: "f-arrow f-arrow--muted", d: arrow(halfLength, lengthY, 1, 0) }, svg);
    textNode(svg, "k-label", 0, lengthY - 8, num(data.length));

    const travelY = R + 30;
    line(svg, "f-ext f-ext--solid", -halfTravel, 0, -halfTravel, travelY + 6);
    line(svg, "f-ext f-ext--solid", halfTravel, 0, halfTravel, travelY + 6);
    line(svg, "f-dim f-dim--a", -halfTravel, travelY, halfTravel, travelY);
    el("path", { class: "f-arrow f-arrow--a", d: arrow(-halfTravel, travelY, -1, 0) }, svg);
    el("path", { class: "f-arrow f-arrow--a", d: arrow(halfTravel, travelY, 1, 0) }, svg);
    textNode(
      svg,
      "f-chord-text f-chord-text--a k-value",
      0,
      travelY + 22,
      num(data.length - data.mill)
    );

    svg.setAttribute(
      "aria-label",
      "Схема: паз длиной " + num(data.length) + " мм, фрезерование " +
        num(data.length - data.mill) + " мм между центрами фрезы"
    );
  }

  /* --- Связывание ------------------------------------------------------------ */

  function updateAll() {
    const centerData = updateCenter();
    updateDepth(centerData);
    updateLength(centerData);
  }

  all(".field-input").forEach((input) => {
    input.addEventListener("input", updateAll);
  });

  updateAll();
})();
