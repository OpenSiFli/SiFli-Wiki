import { icons } from './icons.mjs'

const ink = '#103558', text = '#304e68', blue = '#006f9b', wire = '#1488aa'
const soft = '#f5f9fc', edge = '#bcd0df', pale = '#e9f6fc', white = '#ffffff'
const amber = '#99520e', supply = '#c27525', cream = '#fff8ec'
const labels = {
  board: '开发板系统框图|Development board block diagram',
  chip: '芯片系统框图|Chip block diagram',
  module: '模组系统框图|Module block diagram',
}

export function translated(pair, lang) {
  const [zh, en = zh] = pair.split('|')
  return lang === 'en' ? en : zh
}

function escape(value) {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
}

// Absolute coordinates and embedded primitives keep the exported file portable
// across browsers, publishing tools and the Wiki image viewer.
export function render(product, lang) {
  const p = product
  const isMCU = p.type === 'chip' && !p.inputs
  const height = isMCU ? 1228 : 800
  const t = value => translated(value, lang)
  const output = []
  const add = line => output.push(line)
  function box(x, y, w, h, fill = soft, stroke = edge, r = 10, extra = '') {
    add(`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" stroke="${stroke}" stroke-width="1.6"${extra}/>`)
  }
  function line(d, color = wire, width = 2.4) {
    add(`<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}"/>`)
  }
  function dot(x, y, color = wire) {
    add(`<circle cx="${x}" cy="${y}" r="4.5" fill="${color}"/>`)
  }
  function icon(key, x, y, size = 32, color = blue) {
    if (!icons[key]) throw Error('Unknown icon: ' + key)
    add(`<path d="${icons[key]}" transform="translate(${x} ${y}) scale(${size / 24})" stroke="${color}" stroke-width="1.7" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`)
  }
  function label(x, y, value, size = 21, weight = 400, color = text, anchor = 'middle') {
    add(`<text x="${x}" y="${y}" font-size="${size}" font-weight="${weight}" fill="${color}" text-anchor="${anchor}">${escape(t(value))}</text>`)
  }
  function arrow(x1, x2, y, dir, color = wire) {
    if (!['both', 'left', 'right'].includes(dir)) throw Error('Unknown direction: ' + dir)
    line(`M${x1} ${y}H${x2}`, color)
    if (dir !== 'right') add(`<path d="M${x1} ${y}l12 -6v12Z" fill="${color}"/>`)
    if (dir !== 'left') add(`<path d="M${x2} ${y}l-12 -6v12Z" fill="${color}"/>`)
  }
  function connection(x1, x2, y, bus, dir, leftSide = false) {
    if (!['in', 'out', 'both'].includes(dir)) throw Error('Unknown connection: ' + dir)
    const toRight = { in: leftSide, out: !leftSide }
    const direction = dir === 'both' ? 'both' : toRight[dir] ? 'right' : 'left'
    arrow(x1 + 1, x2 - 1, y + 9, direction)
    label((x1 + x2) / 2, y - 6, bus, 18, 600, blue)
  }
  function header() {
    const name = t(p.name) + (p.variant ? '  ·  ' + t(p.variant) : '')
    const title = name + '   ' + t(labels[p.type])
    add(`<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="${height}" viewBox="0 0 1280 ${height}" role="img" aria-labelledby="title description" xml:lang="${lang === 'zh' ? 'zh-CN' : 'en'}">`)
    add(`<title id="title">${escape(title)}</title>`)
    add(`<desc id="description">${escape(isMCU ? [p.hp.map(c => c.name).join(' + '), p.lp.name, t(p.controller), t(p.phy), p.source].join(' · ') : t(p.note))}</desc>`)
    add('<g font-family="Arial, Helvetica, Microsoft YaHei, PingFang SC, Noto Sans CJK SC, sans-serif">')
    box(0, 0, 1280, height, white, 'none', 0)
    box(32, 27, 7, 37, '#13afcc', 'none', 2)
    label(56, 58, name, 35, 700, ink, 'start')
    if (isMCU) label(995, 54, p.ram + ' KB SRAM', 22, 600, text, 'end')
    label(1248, 54, labels[p.type], 23, 600, blue, 'end')
    line('M32 84H1248', edge, 1.5)
  }
  function core(x, y, w, h) {
    const cx = x + w / 2
    const cap = h > 400 ? 110 : 92
    box(x, y, w, h, pale, wire, 12)
    box(x, y, w, cap - 10, ink, ink, 12)
    box(x, y + cap - 24, w, 24, ink, ink, 0)
    label(cx, y + cap / 2 - 2, p.core, 29, 700, white)
    label(cx, y + cap / 2 + 30, p.subtitle, 21, 400, '#c1f1ff')
    const row = (h - cap) / p.specs.length
    p.specs.forEach(([key, value], i) => {
      const cy = y + cap + (i + 0.5) * row
      if (i) line(`M${x + 22} ${cy - row / 2}h${w - 44}`, '#bdd9e7', 1.4)
      label(cx, cy - 7, key, 18, 600, blue)
      label(cx, cy + 22, value, 22, 600, ink)
    })
  }
  function peripheral(x, y, w, h, [key, name, detail]) {
    const cy = y + h / 2
    box(x, y, w, h)
    icon(key, x + 17, cy - 16)
    label(x + 64, cy - 5, name, 23, 700, ink, 'start')
    label(x + 64, cy + 23, detail, 19, 400, text, 'start')
  }
  function board() {
    core(468, 110, 344, 488)
    for (const [i, side] of [p.left, p.right].entries()) {
      side.forEach((item, row) => {
        const y = 110 + row * 101
        peripheral(i ? 936 : 32, y, 312, 84, item)
        const start = i ? 812 : 344
        connection(start, start + 124, y + 42, item[3], item[4], i === 0)
      })
    }
    // A branch source (fork) or the common load (merge) sits in the middle.
    const mode = p.powerMode ?? 'chain'
    const order = { chain: [0, 1, 2], fork: [1, 0, 2], merge: [0, 2, 1] }[mode]
    icon('power', 32, 610, 25, amber)
    label(65, 631, '供电路径|Power path', 20, 700, amber, 'start')
    order.forEach((index, i) => {
      const [name, detail] = p.power[index]
      const x = [32, 468, 904][i]
      box(x, 645, 344, 84, cream, '#e5c090')
      label(x + 172, 682, name, 23, 700, amber)
      label(x + 172, 711, detail, 20)
    })
    arrow(377, 467, 687, mode === 'fork' ? 'left' : 'right', supply)
    arrow(813, 903, 687, mode === 'merge' ? 'left' : 'right', supply)
  }
  function block(x, y, [key, name, first, second]) {
    const power = key === 'power'
    box(x, y, 289, 156, power ? cream : soft, power ? '#e5c090' : edge)
    icon(key, x + 18, y + 17, 29, power ? amber : blue)
    label(x + 60, y + 40, name, 23, 700, power ? amber : ink, 'start')
    line(`M${x + 18} ${y + 60}h253`, power ? '#e5c090' : edge, 1.3)
    label(x + 144.5, y + 97, first, 21, 600, text)
    label(x + 144.5, y + 129, second, 20)
  }
  // An unlabelled rail represents logical groups, not a physical bus or pinout.
  function rail(points, y) {
    line(`M${Math.min(...points)} ${y}H${Math.max(...points)}`)
    for (const x of points) dot(x, y)
  }
  // Subsystem boundaries show which resources belong together. The bottom
  // panels give totals across the chip, so they do not imply bus ownership.
  function chip() {
    const teal = '#006e70', lpWire = '#20918e', lpEdge = '#95cfc8'
    function domain(x, w, title, sub, bg, border, color) {
      box(x, 106, w, 584, bg, border, 13)
      label(x + 18, 144, title, 24, 700, color, 'start')
      if (sub) label(x + w - 18, 143, sub, 20, 600, color, 'end')
    }
    function info(x, y, w, h, key, title, rows, fill = soft, border = edge, color = blue) {
      box(x, y, w, h, fill, border)
      icon(key, x + 17, y + 14, 27, color)
      label(x + 55, y + 36, title, 23, 700, color, 'start')
      line(`M${x + 17} ${y + 54}h${w - 34}`, border, 1.3)
      const dy = (h - 69) / rows.length
      rows.forEach((row, i) => label(x + 18, Math.round(y + 65 + (i + .5) * dy), row, 20, 400, text, 'start'))
    }
    function processor(x, w, core, color) {
      const cx = x + w / 2
      box(x, 162, w, 150, color, 'none')
      icon('cpu', x + 18, 179, 29, '#93e4ed')
      label(x + 58, 204, core.name, 28, 700, white, 'start')
      const limit = typeof core.mhz === 'number' ? t('最高 |Up to ') : ''
      label(x + w - 18, 202, limit + core.mhz + ' MHz', 22, 600, white, 'end')
      if (w > 500) {
        line(`M${cx} 219v76`, '#527594', 1.4)
        core.features.forEach((value, i) => {
          label(cx + (i < 2 ? -188 : 188), i % 2 ? 282 : 244, value, 21, 500, white)
        })
      } else {
        const dy = 92 / core.features.length
        core.features.forEach((value, i) => label(cx, Math.round(219 + (i + .5) * dy), value, dy < 25 ? 19 : 20, 500, white))
      }
    }
    add('<g id="hpsys">')
    domain(32, 790, 'HPSYS  ·  高性能子系统|HPSYS  ·  High-performance system',
      p.shared, pale, '#91c7de', ink)
    p.hp.forEach((core, i) => processor(48 + 386 * i, p.hp.length === 1 ? 758 : 372, core, ink))
    // Use parallel branches so graphics and display never appear downstream of DMA or crypto.
    const centers = p.hp.length === 1 ? [427] : [234, 620]
    for (const x of centers) line(`M${x} 312V327`)
    line('M234 341V327H620V341 M427 327V410 M234 423V410H620V423')
    dot(427, 327)
    dot(427, 410)
    p.engines.forEach((value, i) => {
      const x = 48 + i * 386
      box(x, 341, 372, 56, white, '#9bc9dc', 8)
      label(x + 186, 376, value, 20, 600, blue)
    })
    info(48, 423, 372, 250, 'gpu', '硬件图形加速|Graphics acceleration', p.graphics, white)
    info(434, 423, 372, 250, 'display', p.camera ? '显示与摄像|Display & camera' : '显示接口|Display interfaces', p.display, white)
    add('</g>')
    arrow(823, 855, 237, 'both')
    add('<g id="lpsys">')
    domain(856, 392, 'LPSYS  ·  低功耗子系统|LPSYS  ·  Low-power system', '', '#e9f8f5', lpEdge, teal)
    processor(872, 360, p.lp, teal)
    add('<g id="bluetooth">')
    line('M1052 312V329 M1052 387V404', lpWire)
    box(872, 329, 360, 58, white, lpEdge, 8)
    label(1052, 366, p.controller, 21, 700, teal)
    box(872, 404, 360, 64, white, lpEdge, 8)
    label(1052, 431, p.phy, 21, 700, teal)
    label(1052, 456, p.modes, 19, 500, teal)
    // Keep the controller and radio within LPSYS, without any shared rail.
    icon('radio', 891, 479, 25, teal)
    label(1073, 500, p.rf[0], 21, 700, teal)
    line('M887 513H1217', lpEdge, 1.4)
    p.rf.slice(1).forEach((s, i) => label(1052, 542 + 29 * i, s, 20))
    add('</g></g>')
    info(32, 710, 392, 256, 'storage', '存储与扩展|Memory & expansion', p.memory)
    info(444, 710, 392, 256, 'port', '外围接口|Peripheral interfaces', p.io)
    info(856, 710, 392, 256, 'clock', '定时器|Timers', p.timers)
    info(32, 986, 392, 166, 'sensor', '模拟外设|Analog peripherals', p.analog)
    info(444, 986, 392, 166, 'audio', p.audioTitle || '音频|Audio', p.audio)
    info(856, 986, 392, 166, 'power', '电源管理|Power management', p.power, cream, '#e5c090', amber)
    line('M32 1172H1248', edge, 1.5)
    label(32, 1205, p.package, 20, 600, text, 'start')
    if (p.detail) label(640, 1205, p.detail, 20, 500, text)
    label(1248, 1205, p.source, 19, 400, text, 'end')
  }
  function moduleDiagram() {
    box(32, 111, 1216, 430, white, wire, 14, ' stroke-dasharray="9 6"')
    box(53, 99, 182, 25, white, 'none')
    label(144, 118, '模组内部|Inside module', 21, 700, blue)
    core(60, 144, 452, 369)
    p.parts.forEach((item, i) => {
      const y = 144 + i * 129
      peripheral(688, y, 532, 111, item)
      connection(512, 688, y + 55.5, item[3], item[4])
    })
    const xs = [176.5, 485.5, 794.5, 1103.5]
    line('M286 513V580')
    rail(xs, 580)
    p.ports.forEach((item, i) => {
      line(`M${xs[i]} 580V615`)
      peripheral(xs[i] - 144.5, 615, 289, 106, item)
    })
    box(724, 93, 496, 36, cream, 'none', 7)
    icon(p.supply[0], 740, 98, 25, amber)
    label(988, 118, t(p.supply[1]) + '   ·   ' + t(p.supply[2]), 20, 600, amber)
  }
  function pmic() {
    const inputs = [226, 640, 1054]
    p.inputs.forEach((item, i) => {
      const x = inputs[i]
      peripheral(x - 194, 110, 388, 108, item)
      line(`M${x} 218V283`)
      dot(x, 278)
    })
    box(32, 284, 1216, 148, ink, 'none')
    icon('cpu', 344, 318, 42, '#76dfef')
    label(663, 350, 'SF30147   ·   电源管理与控制|SF30147   ·   Power management', 32, 700, white)
    label(640, 396, 'WLCSP25   ·   2.03 × 2.03 mm', 24, 600, '#c6f4ff')
    p.outputs.forEach((item, i) => {
      const x = 176.5 + i * 309
      line(`M${x} 432V517`, supply)
      add(`<path d="M${x} 524l-7 -14h14Z" fill="${supply}"/>`)
      block(x - 144.5, 525, item)
    })
  }
  header()
  if (p.type === 'board') board()
  else if (p.type === 'module') moduleDiagram()
  else if (p.inputs) pmic()
  else chip()
  if (!isMCU) {
    line('M32 749H1248', edge, 1.5)
    icon('info', 32, 763, 22)
    label(65, 781, p.note, 19, 400, text, 'start')
  }
  add('</g>\n</svg>\n')
  return output.join('\n')
}
