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
  const sourceName = (p) => p.part?.wiki
    ? "Wiki 补充"
    : `${p.datasheet.code} V${p.datasheet.version} · ${p.datasheet.status}`;
  function capacity(n, unit = getState().filters.memoryUnit) {
    return n == null
      ? "待确认"
      : format(n / (unit === "MB" ? 8 : 1)) + " " + unit;
  }
  function voltageLabel(part) {
    return !part.voltage
      ? "待确认"
      : part.voltage[0] === part.voltage[1]
        ? part.voltage[0] + " V"
        : part.voltage.join("–") + " V";
  }

  return { esc, icon, format, sourceName, capacity, voltageLabel };
}
module.exports = { createFormat };
