import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
import { strict as assert } from 'node:assert'
import boards52 from './boards52.mjs'
import boards56to58 from './boards56-58.mjs'
import chips from './chips.mjs'
import modules from './modules.mjs'
import { render, translated } from './render.mjs'

// These two products are listed on the official website without a dedicated
// product guide in the Wiki. The EPD connections follow the SCH_V1.2 diagram.
// https://www.sifli.com/zh/products/devkits/sf32lb57-devkit-epd
const epd = {
  id: 'sf32lb57-devkit-epd', name: 'SF32LB57-DevKit-EPD',
  core: 'SF32LB57GYD7N6', subtitle: 'Cortex-M33 · 240 MHz',
  specs: [
    ['片上内存|On-chip RAM', '592 KB SRAM'],
    ['合封存储|SiP memory', '16 MB PSRAM + 16 MB NOR'],
    ['无线|Wireless', '经典蓝牙 + BLE|Classic Bluetooth + BLE'],
    ['晶体|Crystals', '48 MHz · 32.768 kHz'],
  ],
  left: [
    ['display', '4.7 英寸墨水屏|4.7″ e-paper', '34P · 684 × 1216', '8-bit EPD', 'out'],
    ['touch', '电容触控|Capacitive touch', '多点触控 · 0x07|Multi-touch · 0x07', 'I²C', 'both'],
    ['led', '冷暖前光|Front light', 'AW99703 · 0x36', 'I²C', 'both'],
    ['sd', 'TF 卡槽|TF card slot', 'MicroSD · 4 bit', 'SDIO', 'both'],
    ['sensor', '三轴加速度计|Accelerometer', 'SC7A20H · 0x19', 'I²C', 'both'],
  ],
  right: [
    ['debug', '调试与数据|Debug and data', 'USB Type-C · CH343P', 'UART / USB', 'both'],
    ['wifi', '双频 Wi-Fi 6|Dual-band Wi-Fi 6', '2.4 GHz / 5 GHz', 'SDIO', 'both'],
    ['audio', '音频输入输出|Audio I/O', '双数字麦 · NS4150B|Dual mics · NS4150B', 'PDM / DAC', 'both'],
    ['power', '墨水屏电源|EPD power', 'TPS65185 · 0x68', 'I²C', 'both'],
    ['keys', '实体按键|Buttons', '三路分压键|3 analog buttons', 'GPADC', 'in'],
  ],
  power: [
    ['USB Type-C', '5 V · LP4056HSPF'],
    ['锂电池|Li-ion battery', 'VBAT'],
    ['系统电源|System supply', 'ETA3426D2G · 3.3 V'],
  ],
  note: 'E0470A03 屏幕支持 16 级灰度，冷暖双色前光由 AW99703 独立调光。|The E0470A03 supports 16 gray levels. The AW99703 controls the cool and warm front light.',
}

// https://www.sifli.com/zh/products/chips/sf30147
const pmic = {
  id: 'sf30147', name: 'SF30147',
  inputs: [
    ['battery', '输入电源|Input supply', 'AVDD / PVDD · 2.8–5.5 V'],
    ['port', '双线控制接口|Control interface', 'TWI_DIO · TWI_CLK'],
    ['power', '降压使能|Buck enable', 'EN_BUCK'],
  ],
  outputs: [
    ['power', '降压转换器|Buck converter', '1 × Buck · 1.8 V', '500 mA'],
    ['power', '线性稳压器|LDO regulators', '4 × LDO · 2.65–3.4 V', '4 × 100 mA'],
    ['power', '高压负载开关|HV switches', '2 × HVSW · VIN', '2 × 150 mA'],
    ['power', '低压负载开关|LV switches', '5 × LVSW · 1.8 V', '3 × 150 + 2 × 100 mA'],
  ],
  note: '图中电流为各路最大负载电流。LDO 输出电压可按 50 mV 步长调节。|Currents are maximum loads per output. LDO voltages are adjustable in 50 mV steps.',
}

const groups = {
  board: [...boards52, ...boards56to58, epd],
  chip: [...chips, pmic],
  module: modules,
}
const root = new URL('../../', import.meta.url)
const check = process.argv.includes('--check')
const products = []
const ids = new Set()

function save(path, data) {
  const file = new URL(path, root)
  const old = existsSync(file) && readFileSync(file, 'utf8').replaceAll('\r\n', '\n')
  if (check) assert.equal(data === old, true, 'Missing or stale diagram: ' + path)
  else if (old !== data) {
    mkdirSync(new URL('.', file), { recursive: true })
    writeFileSync(file, data)
  }
}

for (const [type, records] of Object.entries(groups)) {
  for (const p of records) {
    const { id } = p
    assert.match(id, /^[a-z0-9-]+$/)
    assert(!ids.has(id), 'Duplicate ID: ' + id)
    ids.add(id)
    const shape = type === 'board' ? { specs: 4, left: 5, right: 5, power: 3 }
      : type === 'module' ? { specs: 4, parts: 3, ports: 4 }
      : p.inputs ? { inputs: 3, outputs: 4 }
      : { engines: 2, graphics: 6, display: 6, rf: 6, io: 6, analog: 3, audio: 3, power: 3 }
    if (type === 'chip' && !p.inputs) {
      assert.deepEqual(p.hp.map(c => c.name), p.hp.length === 2 ? ['HCPU', 'ACPU'] : ['HCPU'])
      assert.equal(p.lp.name, 'LCPU')
      assert(p.controller && p.phy && p.modes && p.source && p.ram && p.package, id)
      assert([5, 6].includes(p.timers.length) && [6, 7].includes(p.memory.length), id)
      for (const core of [...p.hp, p.lp]) {
        assert(core.mhz && [2, 3, 4].includes(core.features.length), id + ' ' + core.name)
      }
    }
    for (const [field, n] of Object.entries(shape)) assert.equal(p[field].length, n, id + ' ' + field)
    const product = { id, type }
    for (const lang of ['zh', 'en']) {
      const svg = render({ ...p, type }, lang)
      assert(!/undefined|NaN|\|/.test(svg), id)
      if (lang === 'en') assert(!/\p{Script=Han}/u.test(svg), id)
      save(`source/${lang === 'zh' ? 'zh_CN' : lang}/diagrams/${id}.svg`, svg)
      product[lang] = translated(p.name, lang) + (p.variant ? ' · ' + translated(p.variant, lang) : '')
      product[lang + 'Svg'] = svg
    }
    products.push(product)
  }
}
if (!check) {
  const template = readFileSync(new URL('./gallery.html', import.meta.url), 'utf8')
  const json = JSON.stringify(products).replaceAll('<', '\\u003c')
  save('AI-Doc/系统框图/SiFli-系统框图.html', template.replace('/*PRODUCTS*/[]', () => json))
}
console.log(`${check ? 'Checked' : 'Generated'} ${products.length * 2} SVGs: ${products.length} products, 2 languages.`)
