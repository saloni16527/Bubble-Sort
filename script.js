"use strict";

const byId = (id) => document.getElementById(id);
const ui = {
  values: byId("values"), order: byId("order"), speed: byId("speed"),
  bars: byId("bars"), log: byId("log"), status: byId("status"),
  progress: byId("progress"), comparisons: byId("comparisons"),
  swaps: byId("swaps"), passes: byId("passes"), count: byId("count"),
  start: byId("start"), random: byId("random"), reset: byId("reset"),
  step: byId("step"), play: byId("play"), pause: byId("pause")
};

let original = [];
let array = [];
let steps = [];
let stepIndex = 0;
let timer = null;
let finished = false;
let counters = { comparisons: 0, swaps: 0, passes: 0 };

function parseValues() {
  const parts = ui.values.value.trim().split(",");
  if (!ui.values.value.trim() || parts.length > 50 ||
      parts.some(part => !/^\s*[-+]?\d+\s*$/.test(part))) {
    throw new Error("Enter 1–50 whole numbers separated by commas.");
  }
  const values = parts.map(part => Number(part.trim()));
  if (values.some(value => !Number.isSafeInteger(value))) {
    throw new Error("Please use integers within the safe number range.");
  }
  return values;
}

function renderBars(highlight = [], sortedFrom = Infinity, swapping = false) {
  ui.bars.replaceChildren();
  const maxValue = Math.max(1, ...array.map(value => Math.abs(value)));
  array.forEach((value, index) => {
    const wrap = document.createElement("div");
    wrap.className = "barwrap";
    const label = document.createElement("span");
    label.className = "barvalue";
    label.textContent = value;
    const bar = document.createElement("div");
    bar.className = "bar";
    bar.style.height = `${Math.max(3, Math.abs(value) / maxValue * 190)}px`;
    if (index >= sortedFrom) bar.classList.add("sorted");
    if (highlight.includes(index)) bar.classList.add(swapping ? "swap" : "compare");
    wrap.append(label, bar);
    ui.bars.append(wrap);
  });
  ui.count.textContent = array.length;
}

function updateCounters() {
  ui.comparisons.textContent = counters.comparisons;
  ui.swaps.textContent = counters.swaps;
  ui.passes.textContent = counters.passes;
}

function prepareSteps() {
  const work = [...original];
  const ascending = ui.order.value === "asc";
  const result = [];
  let comparisons = 0, swaps = 0, passes = 0;

  for (let i = 0; i < work.length - 1; i++) {
    let swapped = false;
    passes++;
    for (let j = 0; j < work.length - i - 1; j++) {
      const before = [...work];
      comparisons++;
      const shouldSwap = ascending ? work[j] > work[j + 1] : work[j] < work[j + 1];
      if (shouldSwap) {
        [work[j], work[j + 1]] = [work[j + 1], work[j]];
        swaps++;
        swapped = true;
      }
      result.push({
        array: [...work], before, left: j, right: j + 1,
        swap: shouldSwap, comparisons, swaps, passes,
        sortedFrom: work.length - i, type: "comparison"
      });
    }
    result.push({
      array: [...work], comparisons, swaps, passes,
      sortedFrom: work.length - i - 1, type: "pass"
    });
    if (!swapped) {
      result.push({
        array: [...work], comparisons, swaps, passes,
        sortedFrom: 0, type: "early-stop"
      });
      break;
    }
  }
  if (result.length === 0 || result[result.length - 1].type !== "early-stop") {
    result.push({ array: [...work], comparisons, swaps, passes, sortedFrom: 0, type: "complete" });
  }
  return result;
}

function setControlState(isPlaying = false) {
  ui.step.disabled = finished || steps.length === 0 || isPlaying;
  ui.play.disabled = finished || steps.length === 0 || isPlaying;
  ui.pause.disabled = !isPlaying;
}

function stopPlayback() {
  if (timer !== null) {
    clearInterval(timer);
    timer = null;
  }
  setControlState(false);
}

function finishSorting() {
  stopPlayback();
  finished = true;
  ui.status.textContent = "COMPLETE";
  ui.progress.style.width = "100%";
  ui.log.innerHTML = `<b>Sorting complete.</b> Final array: ${array.join(", ")}<br>
    Comparisons: ${counters.comparisons} · Swaps: ${counters.swaps} · Passes: ${counters.passes}`;
  renderBars([], 0);
  setControlState(false);
}

function applyNextStep() {
  if (stepIndex >= steps.length) {
    finishSorting();
    return;
  }
  const current = steps[stepIndex++];
  array = [...current.array];
  counters = {
    comparisons: current.comparisons,
    swaps: current.swaps,
    passes: current.passes
  };
  updateCounters();
  const isComparison = current.type === "comparison";
  renderBars(isComparison ? [current.left, current.right] : [], current.sortedFrom, current.swap);
  ui.progress.style.width = `${(stepIndex / steps.length) * 100}%`;

  if (current.type === "comparison") {
    const first = current.before[current.left];
    const second = current.before[current.right];
    ui.status.textContent = `PASS ${current.passes}`;
    ui.log.innerHTML = `<b>Comparison ${current.comparisons}:</b> ${first} and ${second} — ${
      current.swap ? "wrong order; values swapped." : "already in order; no swap."
    }`;
  } else if (current.type === "pass") {
    ui.status.textContent = `PASS ${current.passes} DONE`;
    ui.log.innerHTML = `<b>Pass ${current.passes} complete.</b> Current array: ${array.join(", ")}`;
  } else if (current.type === "early-stop") {
    ui.status.textContent = "EARLY STOP";
    ui.log.innerHTML = "<b>Early stop.</b> No swaps were needed in the pass, so the array is sorted.";
  } else {
    finishSorting();
    return;
  }

  if (stepIndex >= steps.length) finishSorting();
}

function startSorting() {
  stopPlayback();
  try {
    original = parseValues();
  } catch (error) {
    ui.log.innerHTML = `<b>Input error:</b> ${error.message}`;
    return;
  }
  array = [...original];
  steps = prepareSteps();
  stepIndex = 0;
  finished = false;
  counters = { comparisons: 0, swaps: 0, passes: 0 };
  updateCounters();
  ui.progress.style.width = "0%";
  ui.status.textContent = "IN PROGRESS";
  ui.log.innerHTML = "<b>Sorting started.</b> Follow each comparison in the live chart.";
  renderBars();
  setControlState(false);
  startPlayback();
}

function startPlayback() {
  if (finished || steps.length === 0 || timer !== null) return;
  setControlState(true);
  timer = setInterval(() => {
    applyNextStep();
    if (finished) stopPlayback();
  }, Number(ui.speed.value));
}

function resetArray() {
  stopPlayback();
  try {
    original = parseValues();
  } catch (error) {
    ui.log.innerHTML = `<b>Input error:</b> ${error.message}`;
    return;
  }
  array = [...original];
  steps = [];
  stepIndex = 0;
  finished = false;
  counters = { comparisons: 0, swaps: 0, passes: 0 };
  updateCounters();
  ui.progress.style.width = "0%";
  ui.status.textContent = "READY";
  ui.log.innerHTML = "<b>Array reset.</b> Press Start sorting when ready.";
  renderBars();
  setControlState(false);
}

ui.start.addEventListener("click", startSorting);
ui.step.addEventListener("click", () => {
  stopPlayback();
  applyNextStep();
});
ui.play.addEventListener("click", startPlayback);
ui.pause.addEventListener("click", stopPlayback);
ui.reset.addEventListener("click", resetArray);
ui.random.addEventListener("click", () => {
  ui.values.value = Array.from({ length: 8 }, () => Math.floor(Math.random() * 90) + 10).join(", ");
  resetArray();
});
ui.values.addEventListener("keydown", event => {
  if (event.key === "Enter") startSorting();
});

resetArray();
