(() => {
  "use strict";

  const EMPTY_VALUE = "—";
  const NUMBER_MESSAGE = "Введите число больше нуля";
  const RANGE_MESSAGE = "Угол должен быть больше 0 и меньше ";
  const DMS_MESSAGE = "Минуты и секунды — целые от 0 до 59";
  const ALERT_MESSAGE = "Конус с такими данными не получается: второй диаметр выходит за ноль. Уменьшите угол или длину.";

  const formatters = new Map();

  function formatNumber(value, digits) {
    if (!formatters.has(digits)) {
      formatters.set(
        digits,
        new Intl.NumberFormat("ru-RU", { maximumFractionDigits: digits })
      );
    }
    return formatters.get(digits).format(value);
  }

  /* Градусы в привычную запись градусы-минуты-секунды. */
  function formatDms(value) {
    const total = Math.round(value * 3600);
    const deg = Math.floor(total / 3600);
    const min = Math.floor((total % 3600) / 60);
    const sec = total % 60;
    return deg + "° " + min + "′ " + sec + "″";
  }

  const byId = (id) => document.getElementById(id);
  const all = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const round = (value) => Math.round(value * 10) / 10;

  function radioValue(name) {
    const checked = document.querySelector('input[name="' + name + '"]:checked');
    return checked ? checked.value : "";
  }

  /* Числа вводят с запятой и пробелами между разрядами — принимаем оба варианта.
     Незаконченный ввод («12,») не считается ошибкой, пока не появилась цифра после разделителя. */
  const readNumber = window.Keezuf.readNumber;

  function showHint(hint, message, inputs = []) {
    hint.textContent = message;
    hint.hidden = !message;

    inputs.forEach((input) => {
      if (message) {
        input.setAttribute("aria-invalid", "true");
      } else {
        input.removeAttribute("aria-invalid");
      }
    });
  }

  const field = (inputId, hintId) => ({
    input: byId(inputId),
    hint: byId(hintId),
  });

  const degrees = (radians) => (radians * 180) / Math.PI;
  const radians = (value) => (value * Math.PI) / 180;

  /* --- Направление конуса: влияет только на схемы --- */
  let direction = "left";

  /* --- Схема конуса --- */
  const VIEW = {
    width: 320,
    axisY: 78,
  };

  function verticalDim(x, top, bottom) {
    return "M" + round(x) + " " + round(top) + "L" + round(x) + " " + round(bottom);
  }

  function horizontalDim(y, from, to) {
    return "M" + round(from) + " " + round(y) + "L" + round(to) + " " + round(y);
  }

  /* Выноска от кромки детали к размерной линии. */
  function extension(fromX, fromY, toX, toY) {
    return "M" + round(fromX) + " " + round(fromY) + "L" + round(toX) + " " + round(toY);
  }

  /* Стрелка-«галочка»: остриё в точке, крылья — назад по линии. */
  function arrow(tipX, tipY, ux, uy, size = 7) {
    const backX = tipX - ux * size;
    const backY = tipY - uy * size;
    const wingX = -uy * size * 0.4;
    const wingY = ux * size * 0.4;
    return (
      "M" + round(backX + wingX) + " " + round(backY + wingY) +
      "L" + round(tipX) + " " + round(tipY) +
      "L" + round(backX - wingX) + " " + round(backY - wingY)
    );
  }

  /* Строит схему по размерам: важен только масштаб, пропорции и угол сохраняются. */
  function renderCone(svg, big, small, length, accent, angleRef, angleKind) {
    /* Схема собрана из элементов с data-el: если разметка разошлась с кодом,
       тихо выходим, чтобы не ловить TypeError на пустом элементе. */
    const required = [
      "shape", "axis",
      "ext-small", "ext-big", "ext-length", "ext-angle",
      "dim-small", "dim-big", "dim-length",
      "angle", "arrows-small", "arrows-big", "arrows-length", "arrows-arc",
      "label-big", "label-small", "label-length", "label-alpha",
    ];
    if (required.some((name) => !svg.querySelector('[data-el="' + name + '"]'))) {
      return false;
    }

    /* Геометрия рисуется крупно, а кадр в конце подгоняется под содержимое:
       поэтому схема занимает всю ширину карточки, а подписи остаются мелкими. */
    const scale = 260 / Math.max(big, length);
    const heightBig = (big * scale) / 2;
    const heightSmall = (small * scale) / 2;
    const lengthPx = length * scale;

    const x0 = VIEW.width / 2 - lengthPx / 2;
    const x1 = x0 + lengthPx;

    const flip = direction === "left";
    const screenX0 = flip ? VIEW.width - x0 : x0;
    const screenX1 = flip ? VIEW.width - x1 : x1;
    const topSmall = VIEW.axisY - heightSmall;
    const bottomSmall = VIEW.axisY + heightSmall;
    const topBig = VIEW.axisY - heightBig;
    const bottomBig = VIEW.axisY + heightBig;
    /* Размер длины — ниже самой широкой части конуса. */
    const bottomY = bottomBig + 16;

    const shape = svg.querySelector('[data-el="shape"]');
    shape.setAttribute(
      "points",
      [
        [screenX0, topSmall],
        [screenX1, topBig],
        [screenX1, bottomBig],
        [screenX0, bottomSmall],
      ]
        .map(([x, y]) => round(x) + "," + round(y))
        .join(" ")
    );

    const axis = svg.querySelector('[data-el="axis"]');
    axis.setAttribute("x1", round(screenX0 + (flip ? 6 : -6)));
    axis.setAttribute("y1", VIEW.axisY);
    axis.setAttribute("x2", round(screenX1 + (flip ? -6 : 6)));
    axis.setAttribute("y2", VIEW.axisY);

    const dimSmallX = screenX0 + (flip ? 15 : -15);
    const dimBigX = screenX1 + (flip ? -15 : 15);
    const outSmall = flip ? 6 : -6;
    const outBig = flip ? -6 : 6;
    const alongSign = screenX0 > screenX1 ? 1 : -1;
    /* Остриё не доходит до выносной линии: так стрелка не выходит за размерную. */
    const inset = 1;

    svg
      .querySelector('[data-el="dim-small"]')
      .setAttribute("d", verticalDim(dimSmallX, topSmall + inset, bottomSmall - inset));
    svg
      .querySelector('[data-el="dim-big"]')
      .setAttribute("d", verticalDim(dimBigX, topBig + inset, bottomBig - inset));
    svg
      .querySelector('[data-el="dim-length"]')
      .setAttribute(
        "d",
        horizontalDim(bottomY, screenX0 - alongSign * inset, screenX1 + alongSign * inset)
      );

    svg
      .querySelector('[data-el="ext-small"]')
      .setAttribute(
        "d",
        extension(screenX0, topSmall, dimSmallX + outSmall, topSmall) +
          extension(screenX0, bottomSmall, dimSmallX + outSmall, bottomSmall)
      );
    svg
      .querySelector('[data-el="ext-big"]')
      .setAttribute(
        "d",
        extension(screenX1, topBig, dimBigX + outBig, topBig) +
          extension(screenX1, bottomBig, dimBigX + outBig, bottomBig)
      );
    svg
      .querySelector('[data-el="ext-length"]')
      .setAttribute(
        "d",
        extension(screenX0, bottomSmall, screenX0, bottomY + 6) +
          extension(screenX1, bottomBig, screenX1, bottomY + 6)
      );

    const labelSmall = svg.querySelector('[data-el="label-small"]');
    labelSmall.setAttribute("x", round(screenX0 + (flip ? 23 : -23)));
    labelSmall.setAttribute("y", VIEW.axisY + 4);
    labelSmall.setAttribute("text-anchor", flip ? "start" : "end");

    const labelBig = svg.querySelector('[data-el="label-big"]');
    labelBig.setAttribute("x", round(screenX1 + (flip ? -23 : 23)));
    labelBig.setAttribute("y", VIEW.axisY + 4);
    labelBig.setAttribute("text-anchor", flip ? "end" : "start");

    const labelLength = svg.querySelector('[data-el="label-length"]');
    labelLength.setAttribute("x", round((screenX0 + screenX1) / 2));
    labelLength.setAttribute("y", bottomY - 8);
    labelLength.setAttribute("text-anchor", "middle");

    /* Дуга угла. «От оси» — между осью и образующей у середины схемы.
       «От торца» — между торцом и образующей: у малого торца, с выноской,
       проведённой от торца вверх, — в неё упирается вторая стрелка. */
    const tan = (big - small) / (2 * length);
    const halfAngle = Math.atan(tan);
    const apexDistance = heightSmall / tan;
    const radius = apexDistance + lengthPx / 2;
    const apexX = screenX0 + (flip ? apexDistance : -apexDistance);
    const side = flip ? -1 : 1;

    const extAngle = svg.querySelector('[data-el="ext-angle"]');
    const labelAlpha = svg.querySelector('[data-el="label-alpha"]');
    const anglePath = svg.querySelector('[data-el="angle"]');

    let arcStart;
    let arcEnd;
    let arcMid;
    let arcCenter;
    let arcSweep;
    let arcStartDir;
    let arcEndDir;
    let labelShift;

    if (angleKind === "full") {
      /* Общий угол — дуга между верхней и нижней образующими, у середины схемы. */
      const arcRadius = radius / 1.2;
      const reach = { x: side * radius * Math.cos(halfAngle), y: radius * Math.sin(halfAngle) };

      arcStart = { x: apexX + reach.x, y: VIEW.axisY - reach.y };
      arcEnd = { x: apexX + reach.x, y: VIEW.axisY + reach.y };
      arcMid = { x: apexX + side * radius, y: VIEW.axisY };
      arcCenter = { x: apexX, y: VIEW.axisY };
      arcSweep = flip ? 0 : 1;
      arcStartDir = { x: -side * Math.sin(halfAngle), y: -Math.cos(halfAngle) };
      arcEndDir = { x: -side * Math.sin(halfAngle), y: Math.cos(halfAngle) };
      /* Подпись — рядом с дугой, но не на ней: сдвиг от вершины и вверх от оси. */
      labelShift = { x: side * 18, y: -14 };

      anglePath.setAttribute(
        "d",
        "M" + round(arcStart.x) + " " + round(arcStart.y) +
          "A" + round(arcRadius) + " " + round(arcRadius) + " 0 0 " + arcSweep + " " +
          round(arcEnd.x) + " " + round(arcEnd.y)
      );

      extAngle.setAttribute("d", "");
    } else if (angleRef === "face") {
      /* Угол между торцом и образующей: дуга у верхнего угла малого торца. */
      const vertex = { x: screenX0, y: topSmall };
      const leg = Math.hypot(screenX1 - screenX0, topBig - topSmall) || 1;
      const generatrix = { x: (screenX1 - screenX0) / leg, y: (topBig - topSmall) / leg };
      /* Дуга доходит до середины образующей, поэтому радиус — половина образующей. */
      const arcRadius = leg / 2;
      const thetaStart = Math.PI / 2;
      const thetaEnd = Math.atan2(-generatrix.y, generatrix.x);
      const midAngle = (thetaStart + thetaEnd) / 2;
      const step = thetaEnd > thetaStart ? 1 : -1;
      const tangent = (theta) => ({ x: -Math.sin(theta), y: -Math.cos(theta) });

      arcStart = {
        x: vertex.x + arcRadius * Math.cos(thetaStart),
        y: vertex.y - arcRadius * Math.sin(thetaStart),
      };
      arcEnd = {
        x: vertex.x + arcRadius * Math.cos(thetaEnd),
        y: vertex.y - arcRadius * Math.sin(thetaEnd),
      };
      arcMid = {
        x: vertex.x + arcRadius * Math.cos(midAngle),
        y: vertex.y - arcRadius * Math.sin(midAngle),
      };
      arcCenter = vertex;
      arcSweep = step > 0 ? 0 : 1;
      arcStartDir = { x: -step * tangent(thetaStart).x, y: -step * tangent(thetaStart).y };
      arcEndDir = { x: step * tangent(thetaEnd).x, y: step * tangent(thetaEnd).y };

      anglePath.setAttribute(
        "d",
        "M" + round(arcStart.x) + " " + round(arcStart.y) +
          "A" + round(arcRadius) + " " + round(arcRadius) + " 0 0 " + arcSweep + " " +
          round(arcEnd.x) + " " + round(arcEnd.y)
      );

      /* Выноска от торца вверх. */
      extAngle.setAttribute("d", extension(vertex.x, vertex.y, vertex.x, vertex.y - arcRadius - 6));
    } else {
      /* Угол от оси: дуга от оси до образующей, радиус — до середины конуса. */
      const arcRadius = radius / 1.2;

      arcStart = { x: apexX + side * radius, y: VIEW.axisY };
      arcEnd = {
        x: apexX + side * radius * Math.cos(halfAngle),
        y: VIEW.axisY - radius * Math.sin(halfAngle),
      };
      arcMid = {
        x: apexX + side * radius * Math.cos(halfAngle / 2),
        y: VIEW.axisY - radius * Math.sin(halfAngle / 2),
      };
      arcCenter = { x: apexX, y: VIEW.axisY };
      arcSweep = flip ? 1 : 0;
      arcStartDir = { x: 0, y: 1 };
      arcEndDir = { x: -side * Math.sin(halfAngle), y: -Math.cos(halfAngle) };

      anglePath.setAttribute(
        "d",
        "M" + round(arcStart.x) + " " + round(arcStart.y) +
          "A" + round(arcRadius) + " " + round(arcRadius) + " 0 0 " + arcSweep + " " +
          round(arcEnd.x) + " " + round(arcEnd.y)
      );

      extAngle.setAttribute("d", "");
    }

    /* Подпись — обозначение того угла, который показывает дуга:
       на сторону от оси — α, от торца — 90° − α, общий — 2α. */
    const faceArc = angleKind !== "full" && angleRef === "face";
    labelAlpha.textContent = angleKind === "full" ? "2α" : faceArc ? "90° − α" : "α";

    /* У общего угла — над осью, у остальных — снаружи дуги по её радиусу. */
    if (labelShift) {
      labelAlpha.setAttribute("x", round(arcMid.x + labelShift.x));
      labelAlpha.setAttribute("y", round(arcMid.y + labelShift.y));
    } else {
      const radial = { x: arcMid.x - arcCenter.x, y: arcMid.y - arcCenter.y };
      const radialLength = Math.hypot(radial.x, radial.y) || 1;
      labelAlpha.setAttribute("x", round(arcMid.x + (radial.x / radialLength) * 14));
      labelAlpha.setAttribute("y", round(arcMid.y + (radial.y / radialLength) * 14 + 4));
    }
    /* Длинную подпись у дуги от торца прижимаем к ней и отпускаем в свободную сторону. */
    labelAlpha.setAttribute("text-anchor", faceArc ? (flip ? "end" : "start") : "middle");

    /* Стрелки: размерные и две на дуге угла — как в схеме шага. */
    const arcArrow = 7.5;
    const smallArrows = [
      arrow(dimSmallX, topSmall + inset, 0, -1),
      arrow(dimSmallX, bottomSmall - inset, 0, 1),
    ].join("");
    const bigArrows = [
      arrow(dimBigX, topBig + inset, 0, -1),
      arrow(dimBigX, bottomBig - inset, 0, 1),
    ].join("");
    const lengthArrows = [
      arrow(screenX0 - alongSign * inset, bottomY, alongSign, 0),
      arrow(screenX1 + alongSign * inset, bottomY, -alongSign, 0),
    ].join("");
    /* Короткая дуга — стрелкам тесно: ставим их снаружи, остриём внутрь. */
    const arcChord = Math.hypot(arcEnd.x - arcStart.x, arcEnd.y - arcStart.y);
    if (arcChord < arcArrow * 3) {
      arcStartDir = { x: -arcStartDir.x, y: -arcStartDir.y };
      arcEndDir = { x: -arcEndDir.x, y: -arcEndDir.y };
    }
    const arcArrows = [
      arrow(arcStart.x, arcStart.y, arcStartDir.x, arcStartDir.y, arcArrow),
      arrow(arcEnd.x, arcEnd.y, arcEndDir.x, arcEndDir.y, arcArrow),
    ].join("");

    svg.querySelector('[data-el="arrows-small"]').setAttribute("d", smallArrows);
    svg.querySelector('[data-el="arrows-big"]').setAttribute("d", bigArrows);
    svg.querySelector('[data-el="arrows-length"]').setAttribute("d", lengthArrows);
    svg.querySelector('[data-el="arrows-arc"]').setAttribute("d", arcArrows);

    /* Акцент — на размерной линии и стрелках посчитанного размера. */
    const accentTargets =
      {
        angle: ["angle", "arrows-arc"],
        small: ["dim-small", "arrows-small"],
        big: ["dim-big", "arrows-big"],
        length: ["dim-length", "arrows-length"],
      }[accent] || [];
    [
      "angle",
      "dim-small",
      "dim-big",
      "dim-length",
      "arrows-small",
      "arrows-big",
      "arrows-length",
      "arrows-arc",
    ].forEach((el) => {
      svg.querySelector('[data-el="' + el + '"]').classList.toggle("is-accent", accentTargets.includes(el));
    });

    /* Кадр — постоянной пропорции: окно схемы всегда максимальной высоты,
       даже если конус длинный и рисунок получился широким и низким.
       Содержимое ставим по центру кадра. */
    let box = null;
    try {
      box = svg.getBBox();
    } catch (error) {
      box = null;
    }
    if (!box || !(box.width > 0) || !(box.height > 0)) {
      /* Схема без раскладки (например, в скрытом блоке) — запасной кадр. */
      svg.setAttribute("viewBox", "0 0 300 375");
      return true;
    }
    const FRAME_RATIO = 0.8;
    let viewW = Math.max(box.width + 16, 300);
    let viewH = Math.max(box.height + 16, viewW / FRAME_RATIO);
    viewW = Math.max(viewW, viewH * FRAME_RATIO);
    const viewX = box.x + box.width / 2 - viewW / 2;
    const viewY = box.y + box.height / 2 - viewH / 2;
    svg.setAttribute("viewBox", [round(viewX), round(viewY), round(viewW), round(viewH)].join(" "));
    return true;
  }

  function figureOf(key) {
    const svg = document.querySelector('[data-cone="' + key + '"]');
    return svg ? svg.closest("[data-figure]") : null;
  }

  function drawCone(key, big, small, length, accent, angleRef, angleKind) {
    const figure = figureOf(key);
    const svg = figure ? figure.querySelector("svg") : null;
    if (!figure || !svg) {
      return;
    }
    if (!(big > 0 && small > 0 && length > 0 && big > small)) {
      figure.hidden = true;
      return;
    }
    /* Рисуем на видимой схеме: иначе getBBox() вернёт нули. */
    figure.hidden = false;
    if (!renderCone(svg, big, small, length, accent, angleRef, angleKind)) {
      figure.hidden = true;
    }
  }

  function hideCone(key) {
    const figure = figureOf(key);
    if (figure) {
      figure.hidden = true;
    }
  }

  /* --- Угол: разбор формата ввода --- */

  /* Возвращает половину угла при вершине (угол на сторону от оси) или пусто. */
  function readAngle(prefix) {
    const mode = radioValue(prefix + "-angle-mode");

    if (mode === "taper") {
      const numerator = byId(prefix + "-taper-num");
      const denominator = byId(prefix + "-taper");
      const hint = byId("hint-" + prefix + "-taper");

      const top = readNumber(numerator);
      const bottom = readNumber(denominator);
      const broken = top.invalid || bottom.invalid;

      showHint(hint, broken ? NUMBER_MESSAGE : "", [numerator, denominator]);
      if (broken || top.empty || bottom.empty) {
        return { empty: true };
      }
      /* Конусность X : Y — это (D − d) / L = X / Y = 2 · tan α. */
      return { half: degrees(Math.atan(top.value / (2 * bottom.value))) };
    }

    const kind = radioValue(prefix + "-angle-kind");
    const reference = radioValue(prefix + "-angle-ref");
    const limit = kind === "full" ? 180 : 90;

    let given;
    let hint;
    let inputs;

    if (mode === "dms") {
      hint = byId("hint-" + prefix + "-angle-dms");
      inputs = [
        byId(prefix + "-angle-deg"),
        byId(prefix + "-angle-min"),
        byId(prefix + "-angle-sec"),
      ];

      const values = inputs.map((input) => readNumber(input, true));
      const broken = values.some((parsed) => parsed.invalid);
      const outOfRange = values
        .slice(1)
        .some((parsed) => !parsed.empty && parsed.value >= 60);

      showHint(hint, broken ? NUMBER_MESSAGE : outOfRange ? DMS_MESSAGE : "", inputs);
      if (broken || outOfRange) {
        return { empty: true };
      }

      given =
        (values[0].value || 0) +
        (values[1].value || 0) / 60 +
        (values[2].value || 0) / 3600;
    } else {
      const angle = field(prefix + "-angle", "hint-" + prefix + "-angle");
      hint = angle.hint;
      inputs = [angle.input];

      const parsed = readNumber(angle.input);
      showHint(hint, parsed.invalid ? NUMBER_MESSAGE : "", inputs);
      if (parsed.invalid || parsed.empty) {
        return { empty: true };
      }
      given = parsed.value;
    }

    if (given >= limit) {
      showHint(hint, RANGE_MESSAGE + limit + "°", inputs);
      return { empty: true };
    }

    /* «Общий» — это всегда полный угол между образующими, отсчёт на него не влияет.
       «На сторону» — угол между осью и образующей, его отсчёт как раз и задаёт. */
    const half = kind === "full" ? given / 2 : reference === "face" ? 90 - given : given;
    return half > 0 ? { half } : { empty: true };
  }

  /* Показывает блок ввода под выбранный формат угла. */
  function syncAngleMode(prefix) {
    const card = document.querySelector('[data-card="' + prefix + '"]');
    if (!card) {
      return;
    }
    const mode = radioValue(prefix + "-angle-mode");
    all("[data-angle-block]", card).forEach((block) => {
      const kind = block.dataset.angleBlock;
      block.hidden = kind === "variants" ? mode === "taper" : kind !== mode;
    });
  }

  /* --- Карточка «угол по размерам» --- */

  function gcd(first, second) {
    let left = Math.abs(first);
    let right = Math.abs(second);
    while (right) {
      const rest = left % right;
      left = right;
      right = rest;
    }
    return left;
  }

  /* Конусность на экране — тоже отношение X : Y, как и ввод: (D − d) : L
     сокращаем, пока числа остаются небольшими. Так 7 : 24 и 2 : 5 читаются
     как привычные обозначения, а «81 : 200» из округлённых размеров — нет. */
  const RATIO_LIMIT = 100;

  function taperRatio(difference, length) {
    /* Множитель убирает запятые: 20,25 : 50 → 2025 : 5000 → 81 : 200. */
    for (const factor of [1, 10, 100, 1000]) {
      const top = Math.round(difference * factor);
      const bottom = Math.round(length * factor);

      const exact =
        Math.abs(difference * factor - top) < 1e-6 &&
        Math.abs(length * factor - bottom) < 1e-6;

      if (!exact || top < 1) {
        continue;
      }

      const divisor = gcd(top, bottom);
      const simpleTop = top / divisor;
      const simpleBottom = bottom / divisor;

      if (simpleTop > RATIO_LIMIT || simpleBottom > RATIO_LIMIT) {
        return null;
      }
      return simpleTop + " : " + simpleBottom;
    }
    return null;
  }

  const cardA = {
    big: field("a-big", "hint-a-big"),
    small: field("a-small", "hint-a-small"),
    length: field("a-length", "hint-a-length"),
    half: document.querySelector('[data-output="a-half"] [data-value]'),
    full: document.querySelector('[data-out="a-full"]'),
    face: document.querySelector('[data-out="a-face"]'),
    taper: document.querySelector('[data-out="a-taper"]'),
    slope: document.querySelector('[data-out="a-slope"]'),
    dms: document.querySelector('[data-out="a-dms"]'),
  };

  function updateCardA() {
    const big = readNumber(cardA.big.input);
    const small = readNumber(cardA.small.input);
    const length = readNumber(cardA.length.input);

    showHint(cardA.big.hint, big.invalid ? NUMBER_MESSAGE : "", [cardA.big.input]);
    showHint(cardA.length.hint, length.invalid ? NUMBER_MESSAGE : "", [cardA.length.input]);

    let smallMessage = small.invalid ? NUMBER_MESSAGE : "";
    if (!smallMessage && big.value && small.value && small.value >= big.value) {
      smallMessage = "Меньший диаметр должен быть меньше большего";
    }
    showHint(cardA.small.hint, smallMessage, [cardA.small.input]);

    if (!big.value || !small.value || !length.value || smallMessage) {
      cardA.half.textContent = EMPTY_VALUE;
      cardA.full.textContent = EMPTY_VALUE;
      cardA.face.textContent = EMPTY_VALUE;
      cardA.taper.textContent = EMPTY_VALUE;
      cardA.slope.textContent = EMPTY_VALUE;
      cardA.dms.textContent = EMPTY_VALUE;
      hideCone("a");
      return;
    }

    const half = degrees(Math.atan((big.value - small.value) / (2 * length.value)));
    const taper = (big.value - small.value) / length.value;
    const ratio = taperRatio(big.value - small.value, length.value);

    cardA.half.textContent = formatNumber(half, 2) + "°";
    cardA.full.textContent = formatNumber(2 * half, 2) + "°";
    cardA.face.textContent = formatNumber(90 - half, 2) + "°";
    cardA.taper.textContent = ratio || "1 : " + formatNumber(1 / taper, 2);
    cardA.slope.textContent = formatNumber(taper * 50, 1) + " %";
    cardA.dms.textContent = formatDms(half);

    drawCone("a", big.value, small.value, length.value, "angle", "axis", "side");
  }

  /* --- Карточка «диаметр по углу» --- */
  const cardB = {
    diameter: field("b-diameter", "hint-b-diameter"),
    length: field("b-length", "hint-b-length"),
    label: document.querySelector('[data-label="b"]'),
    alert: document.querySelector('[data-alert="b"]'),
    value: document.querySelector('[data-output="b-diameter"] [data-value]'),
    half: document.querySelector('[data-out="b-half"]'),
    sideLabel: document.querySelector('[data-side-label="b"]'),
    full: document.querySelector('[data-out="b-full"]'),
    dms: document.querySelector('[data-out="b-dms"]'),
  };

  function updateCardB() {
    const known = readNumber(cardB.diameter.input);
    const length = readNumber(cardB.length.input);

    showHint(cardB.diameter.hint, known.invalid ? NUMBER_MESSAGE : "", [cardB.diameter.input]);
    showHint(cardB.length.hint, length.invalid ? NUMBER_MESSAGE : "", [cardB.length.input]);

    const angle = readAngle("b");
    /* В общем режиме «на сторону» показываем по выбранному отсчёту: от оси или от торца. */
    const sideFromFace =
      radioValue("b-angle-kind") === "full" && radioValue("b-angle-ref") === "face";
    cardB.sideLabel.textContent = sideFromFace ? "Угол на сторону от торца" : "Угол на сторону от оси";
    cardB.alert.hidden = true;

    if (!angle.half || !known.value || !length.value) {
      cardB.value.textContent = EMPTY_VALUE;
      cardB.half.textContent = EMPTY_VALUE;
      cardB.full.textContent = EMPTY_VALUE;
      cardB.dms.textContent = EMPTY_VALUE;
      hideCone("b");
      return;
    }

    const knownIsBig = radioValue("b-known") !== "small";

    /* Акцент — на том диаметре, который посчитан. */
    const labelBig = document.querySelector('[data-cone="b"] [data-el="label-big"]');
    const labelSmall = document.querySelector('[data-cone="b"] [data-el="label-small"]');
    labelBig.classList.toggle("is-accent", !knownIsBig);
    labelSmall.classList.toggle("is-accent", knownIsBig);

    const tan = Math.tan(radians(angle.half));
    const other = knownIsBig
      ? known.value - 2 * length.value * tan
      : known.value + 2 * length.value * tan;

    cardB.label.textContent = knownIsBig ? "Меньший диаметр d" : "Больший диаметр D";
    const sideAngle = sideFromFace ? 90 - angle.half : angle.half;
    cardB.half.textContent = formatNumber(sideAngle, 2) + "°";
    cardB.full.textContent = formatNumber(2 * angle.half, 2) + "°";
    cardB.dms.textContent = formatDms(sideAngle);

    if (!(other > 0)) {
      cardB.value.textContent = EMPTY_VALUE;
      cardB.alert.textContent = ALERT_MESSAGE;
      cardB.alert.hidden = false;
      hideCone("b");
      return;
    }

    cardB.value.textContent = formatNumber(other, 2);
    drawCone(
      "b",
      knownIsBig ? known.value : other,
      knownIsBig ? other : known.value,
      length.value,
      knownIsBig ? "small" : "big",
      radioValue("b-angle-ref"),
      radioValue("b-angle-kind")
    );
  }

  /* --- Карточка «длина по диаметрам и углу» --- */
  const cardC = {
    big: field("c-big", "hint-c-big"),
    small: field("c-small", "hint-c-small"),
    value: document.querySelector('[data-output="c-length"] [data-value]'),
    half: document.querySelector('[data-out="c-half"]'),
    sideLabel: document.querySelector('[data-side-label="c"]'),
    full: document.querySelector('[data-out="c-full"]'),
    dms: document.querySelector('[data-out="c-dms"]'),
  };

  function updateCardC() {
    const big = readNumber(cardC.big.input);
    const small = readNumber(cardC.small.input);

    showHint(cardC.big.hint, big.invalid ? NUMBER_MESSAGE : "", [cardC.big.input]);

    let smallMessage = small.invalid ? NUMBER_MESSAGE : "";
    if (!smallMessage && big.value && small.value && small.value >= big.value) {
      smallMessage = "Меньший диаметр должен быть меньше большего";
    }
    showHint(cardC.small.hint, smallMessage, [cardC.small.input]);

    const angle = readAngle("c");
    /* В общем режиме «на сторону» показываем по выбранному отсчёту: от оси или от торца. */
    const sideFromFace =
      radioValue("c-angle-kind") === "full" && radioValue("c-angle-ref") === "face";
    cardC.sideLabel.textContent = sideFromFace ? "Угол на сторону от торца" : "Угол на сторону от оси";

    if (!big.value || !small.value || !angle.half || smallMessage) {
      cardC.value.textContent = EMPTY_VALUE;
      cardC.half.textContent = EMPTY_VALUE;
      cardC.full.textContent = EMPTY_VALUE;
      cardC.dms.textContent = EMPTY_VALUE;
      hideCone("c");
      return;
    }

    const length = (big.value - small.value) / (2 * Math.tan(radians(angle.half)));

    const sideAngle = sideFromFace ? 90 - angle.half : angle.half;
    cardC.half.textContent = formatNumber(sideAngle, 2) + "°";
    cardC.full.textContent = formatNumber(2 * angle.half, 2) + "°";
    cardC.dms.textContent = formatDms(sideAngle);
    cardC.value.textContent = formatNumber(length, 2);

    drawCone("c", big.value, small.value, length, "length", radioValue("c-angle-ref"), radioValue("c-angle-kind"));
  }

  /* --- Связывание --- */
  ["a-big", "a-small", "a-length"].forEach((id) => {
    byId(id).addEventListener("input", updateCardA);
  });

  ["b-angle", "b-angle-deg", "b-angle-min", "b-angle-sec", "b-taper-num", "b-taper", "b-diameter", "b-length"].forEach((id) => {
    byId(id).addEventListener("input", updateCardB);
  });

  ["c-angle", "c-angle-deg", "c-angle-min", "c-angle-sec", "c-taper-num", "c-taper", "c-big", "c-small"].forEach((id) => {
    byId(id).addEventListener("input", updateCardC);
  });

  all('input[type="radio"]').forEach((radio) => {
    radio.addEventListener("change", (event) => {
      const name = event.target.name;

      if (name === "cone-dir") {
        direction = event.target.value === "right" ? "right" : "left";
        updateCardA();
        updateCardB();
        updateCardC();
        return;
      }

      const prefix = name.charAt(0);
      if (prefix !== "b" && prefix !== "c") {
        return;
      }
      syncAngleMode(prefix);
      if (prefix === "b") {
        updateCardB();
      } else {
        updateCardC();
      }
    });
  });

  syncAngleMode("b");
  syncAngleMode("c");
  updateCardA();
  updateCardB();
  updateCardC();
})();
