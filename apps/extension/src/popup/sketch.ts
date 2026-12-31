// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

type RoughOptions = {
  stroke?: string;
  strokeWidth?: number;
  fill?: string;
  fillStyle?: string;
  fillWeight?: number;
  hachureGap?: number;
  roughness?: number;
  bowing?: number;
  seed?: number;
};

type RoughSVG = {
  rectangle(x: number, y: number, width: number, height: number, options?: RoughOptions): SVGGElement;
  ellipse(x: number, y: number, width: number, height: number, options?: RoughOptions): SVGGElement;
  circle(x: number, y: number, diameter: number, options?: RoughOptions): SVGGElement;
  line(x1: number, y1: number, x2: number, y2: number, options?: RoughOptions): SVGGElement;
  polygon(points: Array<[number, number]>, options?: RoughOptions): SVGGElement;
  path(d: string, options?: RoughOptions): SVGGElement;
  arc(
    x: number,
    y: number,
    width: number,
    height: number,
    start: number,
    stop: number,
    closed?: boolean,
    options?: RoughOptions
  ): SVGGElement;
};

type RoughStatic = {
  svg(svg: SVGSVGElement): RoughSVG;
};

declare const rough: RoughStatic | undefined;

const INK = "#2b2418";
const PAPER = "#fff8ea";
const ORANGE = "#e07a3d";
const MINT = "#7eae6a";
const BLUSH = "#f0b39a";
const SKY = "#9ec4e6";
const SUN = "#f3d36a";
const FUR = "#f0c39a";

function library(): RoughStatic | null {
  return typeof rough === "undefined" ? null : rough;
}

function seedFor(value: string): number {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function clear(svg: SVGSVGElement): void {
  while (svg.firstChild !== null) {
    svg.removeChild(svg.firstChild);
  }
}

function append(svg: SVGSVGElement, node: SVGGElement): void {
  svg.appendChild(node);
}

function mood(): string {
  return document.body.dataset.mood ?? "active";
}

function frameFill(element: HTMLElement): string {
  if (element.classList.contains("tab") && element.getAttribute("aria-selected") === "true") {
    return ORANGE;
  }
  if (element.id === "pause") {
    return SUN;
  }
  if (element.id === "toggle") {
    return mood() === "off" ? MINT : BLUSH;
  }
  if (element.dataset.ink === "hero") {
    if (mood() === "off") {
      return "#f3d0c4";
    }
    if (mood() === "paused") {
      return "#f7e7a8";
    }
    if (mood() === "allowlisted") {
      return "#d7e7f6";
    }
    return "#dceccf";
  }
  if (element.classList.contains("field")) {
    return "#fffdf6";
  }
  return PAPER;
}

function paintFrame(element: HTMLElement): void {
  const api = library();
  if (api === null) {
    return;
  }
  const width = Math.max(element.offsetWidth, 8);
  const height = Math.max(element.offsetHeight, 8);
  let layer = element.querySelector<SVGSVGElement>(":scope > svg.ink-layer");
  if (layer === null) {
    layer = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    layer.classList.add("ink-layer");
    layer.setAttribute("aria-hidden", "true");
    element.prepend(layer);
  }
  layer.setAttribute("viewBox", `0 0 ${width + 6} ${height + 6}`);
  clear(layer);
  const drawing = api.svg(layer);
  const key = element.id || element.dataset.ink || element.tagName;
  append(
    layer,
    drawing.rectangle(3, 3, width, height, {
      stroke: INK,
      strokeWidth: 1.7,
      fill: frameFill(element),
      fillStyle: "solid",
      roughness: 1.15,
      bowing: 1.4,
      seed: seedFor(key)
    })
  );
}

function paintDoodles(): void {
  const api = library();
  const svg = document.getElementById("doodles");
  if (api === null || !(svg instanceof SVGSVGElement)) {
    return;
  }
  const sheet = svg.parentElement;
  const width = Math.max(sheet?.clientWidth ?? 400, 320);
  const height = Math.max(sheet?.scrollHeight ?? 520, 420);
  svg.style.width = `${width}px`;
  svg.style.height = `${height}px`;
  svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
  clear(svg);
  const drawing = api.svg(svg);
  append(
    svg,
    drawing.rectangle(8, 8, width - 16, height - 16, {
      stroke: INK,
      strokeWidth: 2,
      roughness: 1.35,
      bowing: 1.6,
      seed: 17
    })
  );
  append(svg, drawing.circle(24, height - 20, 14, { stroke: ORANGE, strokeWidth: 1.6, roughness: 1.2, seed: 21 }));
  append(svg, drawing.circle(width - 26, 28, 12, { stroke: SKY, strokeWidth: 1.6, roughness: 1.2, seed: 22 }));
  append(
    svg,
    drawing.path(`M${width - 46} ${height - 18} q 8 -12 16 -2 q 7 10 16 -2`, {
      stroke: MINT,
      strokeWidth: 1.8,
      roughness: 1.1,
      seed: 23
    })
  );
  append(svg, drawing.line(width - 78, 22, width - 66, 14, { stroke: SUN, strokeWidth: 2, seed: 24 }));
  append(svg, drawing.line(width - 78, 22, width - 68, 32, { stroke: SUN, strokeWidth: 2, seed: 25 }));
}

function paintMascot(): void {
  const api = library();
  const svg = document.getElementById("mascot");
  if (api === null || !(svg instanceof SVGSVGElement)) {
    return;
  }
  clear(svg);
  const drawing = api.svg(svg);
  const current = mood();
  append(
    svg,
    drawing.polygon(
      [
        [28, 38],
        [40, 8],
        [54, 36]
      ],
      { stroke: INK, strokeWidth: 1.8, fill: FUR, fillStyle: "solid", roughness: 1.05, seed: 31 }
    )
  );
  append(
    svg,
    drawing.polygon(
      [
        [66, 36],
        [82, 8],
        [94, 40]
      ],
      { stroke: INK, strokeWidth: 1.8, fill: FUR, fillStyle: "solid", roughness: 1.05, seed: 32 }
    )
  );
  append(
    svg,
    drawing.polygon(
      [
        [34, 34],
        [41, 16],
        [50, 34]
      ],
      { stroke: "none", fill: BLUSH, fillStyle: "solid", roughness: 0.8, seed: 33 }
    )
  );
  append(
    svg,
    drawing.polygon(
      [
        [72, 34],
        [81, 16],
        [88, 36]
      ],
      { stroke: "none", fill: BLUSH, fillStyle: "solid", roughness: 0.8, seed: 34 }
    )
  );
  append(
    svg,
    drawing.ellipse(60, 64, 78, 70, {
      stroke: INK,
      strokeWidth: 2,
      fill: FUR,
      fillStyle: "solid",
      roughness: 1.1,
      seed: 35
    })
  );
  if (current === "paused" || current === "off") {
    append(svg, drawing.arc(44, 58, 16, 10, Math.PI * 1.05, Math.PI * 1.95, false, { stroke: INK, strokeWidth: 1.8, seed: 36 }));
    append(svg, drawing.arc(76, 58, 16, 10, Math.PI * 1.05, Math.PI * 1.95, false, { stroke: INK, strokeWidth: 1.8, seed: 37 }));
  } else {
    append(svg, drawing.circle(44, 58, 10, { stroke: INK, strokeWidth: 1.6, fill: "#fffaf2", fillStyle: "solid", seed: 36 }));
    append(svg, drawing.circle(76, 58, 10, { stroke: INK, strokeWidth: 1.6, fill: "#fffaf2", fillStyle: "solid", seed: 37 }));
    append(svg, drawing.circle(45, 59, 4.5, { stroke: "none", fill: INK, fillStyle: "solid", seed: 38 }));
    append(svg, drawing.circle(77, 59, 4.5, { stroke: "none", fill: INK, fillStyle: "solid", seed: 39 }));
  }
  append(svg, drawing.ellipse(60, 74, 12, 8, { stroke: INK, strokeWidth: 1.4, fill: "#e08a78", fillStyle: "solid", seed: 40 }));
  if (current === "active") {
    append(
      svg,
      drawing.ellipse(60, 90, 22, 18, {
        stroke: INK,
        strokeWidth: 1.7,
        fill: "#c4534a",
        fillStyle: "solid",
        roughness: 0.9,
        seed: 41
      })
    );
  } else if (current === "allowlisted") {
    append(svg, drawing.arc(60, 88, 24, 14, 0.15, Math.PI - 0.15, false, { stroke: INK, strokeWidth: 1.8, seed: 41 }));
  } else {
    append(svg, drawing.arc(60, 86, 18, 10, 0.2, Math.PI - 0.2, false, { stroke: INK, strokeWidth: 1.8, seed: 41 }));
  }
  append(svg, drawing.line(18, 70, 40, 74, { stroke: INK, strokeWidth: 1.3, seed: 42 }));
  append(svg, drawing.line(18, 78, 40, 78, { stroke: INK, strokeWidth: 1.3, seed: 43 }));
  append(svg, drawing.line(80, 74, 102, 70, { stroke: INK, strokeWidth: 1.3, seed: 44 }));
  append(svg, drawing.line(80, 78, 102, 78, { stroke: INK, strokeWidth: 1.3, seed: 45 }));
  if (current === "paused") {
    append(svg, drawing.path("M92 28 q 8 -2 6 6 q 8 -2 6 6", { stroke: SKY, strokeWidth: 1.6, seed: 46 }));
  }
  if (current === "off") {
    append(svg, drawing.line(40, 50, 50, 64, { stroke: "#a33b32", strokeWidth: 2, seed: 47 }));
    append(svg, drawing.line(50, 50, 40, 64, { stroke: "#a33b32", strokeWidth: 2, seed: 48 }));
  }
}

let scheduled = false;

export function paintPopup(): void {
  paintDoodles();
  paintMascot();
  for (const element of Array.from(document.querySelectorAll<HTMLElement>(".ink"))) {
    if (element.closest("[hidden]") !== null) {
      continue;
    }
    paintFrame(element);
  }
  paintDoodles();
}

export function schedulePopupSketch(): void {
  if (scheduled) {
    return;
  }
  scheduled = true;
  requestAnimationFrame(() => {
    scheduled = false;
    paintPopup();
  });
}

export function watchPopupSketch(): void {
  window.addEventListener("resize", schedulePopupSketch);
  const observer = new ResizeObserver(schedulePopupSketch);
  observer.observe(document.body);
}
