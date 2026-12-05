"use strict";

const cards = Array.from(document.querySelectorAll("[data-card]"));
const steps = document.querySelector("#steps");
const stepLabel = document.querySelector("#step-label");
const editionControl = document.querySelector("#edition");
const previous = document.querySelector("#previous");
const next = document.querySelector("#next");
const loading = document.querySelector("#loading");
const downloadStatus = document.querySelector("#download-status");
const formatCount = new Intl.NumberFormat("en-US").format;
const formatShare = new Intl.NumberFormat("en-US", {
  style: "percent",
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
}).format;
const stepNames = ["Cover", "AI in the program", "Top themes", "Session examples", "Recap"];
const isLocalFile = window.location.protocol === "file:";

let current = -1;
let selectedYear;
let values;

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function showCard(index, { navigate = false, focus = false } = {}) {
  if (index < 0 || index >= cards.length || index === current) return;

  const card = cards[index];
  current = index;
  cards.forEach((item) => {
    item.hidden = item !== card;
    item.classList.toggle("is-entering", item === card && focus);
  });
  Array.from(steps.children).forEach((button, step) => {
    button.classList.toggle("is-past", step < index);
    if (step === index) button.setAttribute("aria-current", "step");
    else button.removeAttribute("aria-current");
  });
  stepLabel.textContent = `${index + 1} / ${cards.length} · ${stepNames[index]}`;
  previous.disabled = index === 0;
  next.textContent = index === cards.length - 1 ? "Replay ↻" : "Next →";
  downloadStatus.textContent = "";

  if (navigate) {
    const fragment = isLocalFile ? `${selectedYear}/${card.dataset.card}` : card.dataset.card;
    window.history.pushState(null, "", `#${fragment}`);
  }
  if (focus) {
    card.querySelector("h1, h2").focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }
}

function connectNavigation(editions) {
  function readLocation(focus) {
    const url = new URL(window.location.href);
    const [first, second] = url.hash.slice(1).split("/");
    const year = second ? first : url.searchParams.get("year");
    const slug = second ?? first;
    const edition = editions.find((item) => item.year === Number(year)) ?? editions.at(-1);
    if (selectedYear !== edition.year) {
      selectedYear = edition.year;
      editionControl.value = edition.year;
      values = renderEdition(edition, editions.filter((item) => item.year <= edition.year));
      downloadStatus.textContent = "";
    }
    const index = cards.findIndex((card) => card.dataset.card === slug);
    if (index >= 0 || !slug || current < 0) showCard(Math.max(0, index), { focus });
  }

  for (const edition of [...editions].reverse()) {
    editionControl.add(new Option(edition.year, edition.year));
  }
  editionControl.addEventListener("change", () => {
    const url = new URL(window.location.href);
    if (isLocalFile) url.hash = `${editionControl.value}/${cards[current].dataset.card}`;
    else url.searchParams.set("year", editionControl.value);
    window.history.pushState(null, "", url);
    readLocation(false);
  });

  stepNames.forEach((name, index) => {
    const button = element("button");
    button.type = "button";
    button.setAttribute("aria-label", `Card ${index + 1} of ${cards.length}. ${name}`);
    button.addEventListener("click", () => showCard(index, { navigate: true, focus: true }));
    steps.append(button);
  });

  const move = (direction) => showCard(current + direction, { navigate: true, focus: true });
  document.querySelector("#start").addEventListener("click", () => move(1));
  previous.addEventListener("click", () => move(-1));
  next.addEventListener("click", () => {
    if (current === cards.length - 1) showCard(0, { navigate: true, focus: true });
    else move(1);
  });
  window.addEventListener("hashchange", () => readLocation(true));
  window.addEventListener("popstate", () => readLocation(true));
  document.addEventListener("keydown", (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.target.closest?.("select, input, textarea, [contenteditable]")) return;
    const direction = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (!direction) return;
    event.preventDefault();
    move(direction);
  });
  connectSwipe(move);
  document.querySelector(".edition-control").hidden = false;
  document.querySelector(".story-progress").hidden = false;
  document.querySelector(".story-nav").hidden = false;
  readLocation(false);
}

function connectSwipe(move) {
  let start;
  const story = document.querySelector("#story");
  story.addEventListener("pointerdown", (event) => {
    if (event.pointerType !== "touch" || !event.isPrimary || !event.target.closest(".card")) return;
    if (!event.target.closest("a, button")) start = { x: event.clientX, y: event.clientY };
  });
  story.addEventListener("pointercancel", () => { start = undefined; });
  story.addEventListener("pointerup", (event) => {
    if (!start || event.pointerType !== "touch" || !event.isPrimary) return;
    const deltaX = event.clientX - start.x;
    const deltaY = event.clientY - start.y;
    start = undefined;
    if (Math.abs(deltaX) >= 56 && Math.abs(deltaX) > 1.5 * Math.abs(deltaY)) move(deltaX < 0 ? 1 : -1);
  });
}

function renderTrend(years) {
  const bars = document.querySelector("#year-bars");
  bars.replaceChildren();
  const largestShare = Math.max(...years.map((year) => year.ai_share));
  const chartMax = Math.max(Math.ceil(largestShare * 10 + 1) / 10, .1);
  bars.style.setProperty("--year-count", years.length);

  for (const year of years) {
    const item = element("li");
    const space = element("div", "bar-space");
    const fill = element("div", "bar-fill");
    const share = year.ai_share;
    fill.style.setProperty("--bar-height", `${100 * share / chartMax}%`);
    fill.append(element("span", "bar-label", formatShare(share)));
    space.append(fill);
    item.append(element("span", "bar-year", year.year), space);
    bars.append(item);
  }
}

function renderThemes(themes) {
  const ranking = document.querySelector("#theme-ranking");
  const examples = document.querySelector("#session-list");
  ranking.replaceChildren();
  examples.replaceChildren();

  for (const theme of themes) {
    const item = element("li");
    const rank = element("span", "rank", theme.rank);
    rank.setAttribute("aria-hidden", "true");
    const count = element("span", "theme-count");
    count.append(element("strong", "", formatCount(theme.records)), "records");
    item.append(rank, element("span", "theme-name", theme.theme), count);
    ranking.append(item);

    if (!theme.example) continue;
    const example = element("li");
    example.append(element("span", "session-theme", theme.theme), element("p", "session-title", theme.example));
    examples.append(example);
  }
}

function drawWrappedText(context, text, x, y, width, lineHeight) {
  let line = "";
  for (const word of text.split(/\s+/)) {
    const candidate = line ? `${line} ${word}` : word;
    if (line && context.measureText(candidate).width > width) {
      context.fillText(line, x, y);
      y += lineHeight;
      line = word;
    } else {
      line = candidate;
    }
  }
  context.fillText(line, x, y);
}

function downloadRecap(values) {
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1080;
  const context = canvas.getContext("2d");
  if (!context) {
    downloadStatus.textContent = "The recap image couldn’t be created in this browser.";
    return;
  }

  const css = getComputedStyle(document.documentElement);
  const color = (name) => css.getPropertyValue(name).trim();
  context.fillStyle = color("--lavender");
  context.fillRect(0, 0, 1080, 1080);
  context.fillStyle = color("--violet");
  context.fillRect(86, 86, 948, 948);
  context.fillStyle = color("--ink");
  context.fillRect(66, 66, 948, 948);
  context.fillStyle = color("--paper");
  context.font = "bold 43px Segoe UI, sans-serif";
  context.fillText("SIOP Wrapped", 128, 167);
  context.font = "28px monospace";
  context.fillText(`THE AI EDITION / ${values.year}`, 128, 223);
  context.fillStyle = color("--lime");
  context.font = "bold 209px Segoe UI, sans-serif";
  context.fillText(values.share, 112, 470);
  context.fillStyle = color("--paper");
  context.font = "bold 46px Segoe UI, sans-serif";
  context.fillText(`AI-related in ${values.year}`, 128, 545);
  context.font = "34px Segoe UI, sans-serif";
  context.fillText(`${values.ai} of ${values.total} collected program records`, 128, 604);
  context.fillStyle = color("--lavender");
  context.fillRect(128, 668, 824, 2);
  context.font = "28px monospace";
  context.fillText("LEADING AI THEME", 128, 727);
  context.fillStyle = color("--paper");
  context.font = "bold 53px Segoe UI, sans-serif";
  drawWrappedText(context, values.topTheme, 128, 798, 824, 59);
  context.fillStyle = color("--lavender");
  context.font = "25px Segoe UI, sans-serif";
  context.fillText("Independent analysis of public SIOP conference records", 128, 953);

  canvas.toBlob((blob) => {
    if (!blob) {
      downloadStatus.textContent = "The recap image couldn’t be created in this browser.";
      return;
    }
    const url = URL.createObjectURL(blob);
    const link = element("a");
    link.href = url;
    link.download = `siop-wrapped-${values.year}.png`;
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
    if (current === cards.length - 1 && selectedYear === values.year) {
      downloadStatus.textContent = "Your recap image is ready.";
    }
  }, "image/png");
}

function renderEdition(edition, years) {
  const editionValues = {
    year: edition.year,
    share: formatShare(edition.ai_share),
    ai: formatCount(edition.ai_records),
    total: formatCount(edition.total_records),
    topTheme: edition.themes[0]?.theme ?? "No theme recorded",
  };
  document.querySelectorAll("[data-value]").forEach((node) => {
    node.textContent = editionValues[node.dataset.value];
  });

  const comparison = document.querySelector("#comparison");
  comparison.hidden = edition.previous_year === null;
  if (!comparison.hidden) {
    const change = Math.abs(edition.change_pp).toFixed(1);
    const direction = edition.change_pp < 0 ? "lower" : "higher";
    comparison.textContent = change === "0.0"
      ? `About the same share as ${edition.previous_year}.`
      : `${change} percentage points ${direction} than ${edition.previous_year}.`;
  }

  renderTrend(years);
  renderThemes(edition.themes);
  return editionValues;
}

async function loadRecap() {
  try {
    const { editions } = await readRecapData();
    if (!editions.length) throw new Error("The recap contains no editions");
    document.querySelector("#download").addEventListener("click", () => downloadRecap(values));
    connectNavigation(editions);
    loading.hidden = true;
  } catch (error) {
    loading.textContent = "The saved conference data couldn’t be loaded. ";
    const explorer = element("a", "", "Return to the AI Explorer.");
    explorer.href = "index.html";
    loading.append(explorer);
    console.error(error);
  }
}

async function readRecapData() {
  const embeddedData = document.querySelector("#wrapped-data");
  if (embeddedData) return JSON.parse(embeddedData.textContent);

  const response = await fetch("data/siop_wrapped.json");
  if (!response.ok) throw new Error(`Analysis request returned ${response.status}`);
  return response.json();
}

loadRecap();
