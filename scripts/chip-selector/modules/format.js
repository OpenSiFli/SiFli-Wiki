"use strict";
function createFormat(getState) {
  const esc = (value) =>
    String(value ?? "").replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c],
    );
  const icon = (name) =>
    `<svg class="icon" aria-hidden="true"><use href="#i-${name}"/></svg>`;
  const format = (n) => Number(n).toLocaleString("en-US");
  const sourceName = (p) => `${p.seriesName ?? p.name} 系列芯片规格书和用户手册`;
  function capacity(n, unit = getState().filters.memoryUnit) {
    return format((n ?? 0) / (unit === "MB" ? 8 : 1)) + " " + unit;
  }
  function voltageLabel(part) {
    return !part.voltage
      ? "—"
      : part.voltage[0] === part.voltage[1]
        ? part.voltage[0] + " V"
        : part.voltage.join("–") + " V";
  }

  function countLabel(value) {
    return [].concat(value).map(n => n ?? 0).join(" / ");
  }

  return { esc, icon, format, sourceName, capacity, voltageLabel, countLabel };
}
module.exports = { createFormat };
