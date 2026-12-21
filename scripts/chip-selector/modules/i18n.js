"use strict";
const EN = require("./locales");
const LANGUAGE_KEY = "sifli-selector-language";
function createI18n(storage) {
  let language = "zh";
  try {
    if (storage.getItem(LANGUAGE_KEY) === "en") language = "en";
  } catch {}
  const url = new URL(location.href);
  const preferred = url.searchParams.get("lang");
  if (["en", "zh"].includes(preferred)) language = preferred;
  else if (/\/en\/_static\//.test(url.pathname)) language = "en";
  const originals = new WeakMap();
  const normalize = (s) => s.replace(/\s+/g, " ").trim();
  const entries = Object.entries(EN).sort((a, b) => b[0].length - a[0].length);
  const count = (n, term, plural = term + "s") => `${n} ${n === "1" ? term : plural}`;
  function t(value) {
    const source = String(value ?? "");
    if (language !== "en" || !/[\u4e00-\u9fff]/.test(source)) return source;
    let text = normalize(source);
    if (EN[text]) return EN[text];
    text = text.replace(
      /(DS\d+ V[\d.]+)，订购表第 (\d+) 页（PDF 第 (\d+) 页）。/g,
      (_, version, page, pdf) =>
        `${version}, ordering table p. ${page} (PDF p. ${pdf}).`,
    );
    const patterns = [
      [
        /^(\d+) 个料号匹配 · (\d+) 项筛选条件(.*?) · 最多对比 (\d+) 个料号$/,
        (_, n, f, u, max) =>
          `${count(n, "matching part")} · ${count(f, "active filter")}${u.replace(/ · (\d+) 个系列含待确认项/, (_, k) => ` · ${count(k, "family", "families")} with unknown values`)} · Compare up to ${max} parts`,
      ],
      [
        /^(\d+) 个料号 · 当前显示 (\d+) 项 · 浅蓝色标出差异.*$/,
        (_, n, r) =>
          `${count(n, "part")} · ${count(r, "parameter")} shown · Differences highlighted in light blue · A dash retains its source meaning. Missing fields are marked Unknown.`,
      ],
      [
        /^最多对比 (\d+) 个料号，请先移除一个候选$/,
        (_, n) => `Compare up to ${n} parts. Remove a candidate first.`,
      ],
      [/^已导出 (\d+) 个匹配料号$/, (_, n) => `Exported ${count(n, "matching part")}`],
      [/^全部 (\d+) 个 MCU 系列$/, (_, n) => `All ${n} MCU families`],
      [
        /^DS(\d+) V([\d.]+)，订购表第 (\d+) 页（PDF 第 (\d+) 页）。$/,
        (_, id, v, page, pdf) =>
          `DS${id} V${v}, ordering table p. ${page} (PDF p. ${pdf}).`,
      ],
      [
        /^订购表第 (\d+) 页，PDF 第 (\d+) 页。(.+)。$/,
        (_, page, pdf, status) =>
          `Ordering table p. ${page}, PDF p. ${pdf}. ${t(status)}.`,
      ],
      [
        /^整理日期 (.*?)。(\d+) 个 MCU 系列、(\d+) 个完整料号依据产品索引中各自独立规格书组织。$/,
        (_, date, f, n) =>
          `Compiled on ${date}. ${f} MCU families and ${n} part numbers, organized by their separate datasheets in the product index.`,
      ],
      [
        /^(\d+) 个 MCU 系列、(\d+) 个完整料号，逐项保留规格书版本与订购表页码。$/,
        (_, f, n) =>
          `${f} MCU families and ${n} part numbers, with datasheet versions and ordering-table page references.`,
      ],
      [/^展开 (\d+) 个匹配料号$/, (_, n) => `Show ${count(n, "matching part")}`],
      [/^查看 (.+) 详情$/, (_, part) => `View details for ${part}`],
      [/^将 (.+) 加入对比$/, (_, part) => `Add ${part} to comparison`],
      [/^移除 (.+) 筛选$/, (_, label) => `Remove ${t(label)} filter`],
      [
        /^移除(.+) · 可见 (\d+) 款$/,
        (_, label, n) => `Remove ${t(label)} · ${count(n, "family", "families")} available`,
      ],
    ];
    for (const [pattern, replacement] of patterns)
      if (pattern.test(text)) return text.replace(pattern, replacement);
    text = text
      .replace(/(\d+) 个料号匹配/g, (_, n) => count(n, "matching part"))
      .replace(/(\d+) 个料号/g, (_, n) => count(n, "part"))
      .replace(/(\d+) 个匹配/g, "$1 matching")
      .replace(/^1 系列$/g, "1 family")
      .replace(/(\d+) 系列/g, "$1 families")
      .replace(/每档 /g, "Step ")
      .replace(/· 条件 /g, "· Filters ");
    for (const [zh, en] of entries) text = text.split(zh).join(en);
    return text
      .replace(/，/g, ", ")
      .replace(/。/g, ". ")
      .replace(/、/g, ", ")
      .replace(/（/g, " (")
      .replace(/）/g, ")");
  }
  function apply(root = document) {
    function update(node, key, value, write) {
      let record = originals.get(node);
      if (!record) {
        record = {};
        originals.set(node, record);
      }
      if (!record[key] || value !== record[key].last)
        record[key] = { source: value };
      const next = t(record[key].source);
      if (next !== value) write(next);
      record[key].last = next;
    }
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      if (
        node.parentElement?.closest("script,style,textarea,[data-no-translate]")
      )
        continue;
      const textNode = node;
      update(textNode, "text", textNode.nodeValue, (v) => {
        textNode.nodeValue = v;
      });
    }
    for (const element of root.querySelectorAll(
      '[placeholder],[title],[aria-label],[aria-valuetext],[data-label],meta[name="description"]',
    )) {
      for (const key of [
        "placeholder",
        "title",
        "aria-label",
        "aria-valuetext",
        "data-label",
        ...(element.matches("meta") ? ["content"] : []),
      ]) {
        if (element.hasAttribute(key))
          update(element, key, element.getAttribute(key), (v) =>
            element.setAttribute(key, v),
          );
      }
    }
    document.documentElement.lang = language === "en" ? "en" : "zh-CN";
    for (const button of document.querySelectorAll("[data-language]"))
      button.setAttribute(
        "aria-pressed",
        String(button.dataset.language === language),
      );
  }
  function setLanguage(value) {
    language = value === "en" ? "en" : "zh";
    if (location.protocol !== "file:" || preferred) {
      const current = new URL(location.href);
      current.searchParams.set("lang", language);
      try { history.replaceState(null, "", current.href); } catch {}
    }
    try {
      storage.setItem(LANGUAGE_KEY, language);
    } catch {}
  }
  return {
    t,
    apply,
    setLanguage,
    get language() {
      return language;
    },
  };
}
module.exports = { createI18n };
