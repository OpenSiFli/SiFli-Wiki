// Silicon-level resources use DS feature lists and ordering tables.
// Subsystem membership follows the bus maps in chapter 1. Counts in the
// lower panels are chip totals, independent of which core can access them.
const watch = '2 × WDT (24 bit)  ·  1 × IWDT'
function timers(gp, basic, advanced, low, pwm = false) {
  return [
    `${gp} × 16-bit GPTIM  ·  通用|${gp} × 16-bit GPTIM  ·  General`,
    `${basic} × 32-bit BTIM  ·  基本|${basic} × 32-bit BTIM  ·  Basic`,
    ...(advanced ? [`${advanced} × 32-bit ATIM  ·  高级|${advanced} × 32-bit ATIM  ·  Advanced`] : []),
    `${low} × 24-bit LPTIM  ·  低功耗|${low} × 24-bit LPTIM  ·  Low power`,
    pwm ? '1 × RTC  ·  1 × PWM' : '1 × RTC', watch,
  ]
}
const dual = '双模蓝牙控制器|Dual-mode Bluetooth controller'
const sensitivity = '灵敏度  BLE 1 Mbps  −100 dBm|Sensitivity  BLE 1 Mbps  −100 dBm'
const modes = 'BR / EDR2 / EDR3  +  BLE'
const radio = (peak, tx, edr = '−95.5', br = '−96.3') => ({
  controller: dual, phy: '双模蓝牙 PHY|Dual-mode Bluetooth PHY', modes,
  rf: [
    'Bluetooth 6.3  ·  LE Audio',
    sensitivity,
    `BR   ${br} dBm   ·   EDR2   ${edr} dBm`,
    `RX (BR)   ${peak}`, 'TX (EDR2/3)   +13 dBm',
    `TX (BR / BLE)   +${tx} dBm`,
  ],
})
const spi = 'SPI / Dual SPI / Quad SPI'
const flash = '外挂 QSPI NOR / NAND|External QSPI NOR / NAND'
const sd = '外挂 SD-NAND / eMMC|External SD NAND / eMMC'
const decrypt = 'Flash 实时解密|On-the-fly flash decryption'
const security = 'AES  ·  HASH  ·  CRC  ·  TRNG'
const rotate = '实时旋转 0.1° / 60 fps|Rotation 0.1° / 60 fps'
const scale = '实时缩放与镜像|Real-time scaling and mirroring'
const turbo = 'TurboPixel 帧缓存压缩与解压|TurboPixel frame buffer codec'
const layers = '4 图层 α 混叠 + 背景层|4 layers + background · α blending'
const sar = '1 × 12-bit SAR ADC  ·  8 通道|1 × 12-bit SAR ADC  ·  8 channels'
const temp = '1 × 温度传感器|1 × Temperature sensor'
const fs = '1 × USB 2.0 FS  ·  主机 / 设备|1 × USB 2.0 FS  ·  Host / Device'
const extSD = '2 × SD / SDIO / eMMC'
const data = '通用 DMA  ·  extDMA  ·  PTC|DMA  ·  extDMA  ·  PTC'
const audio52 = ['1 × 24-bit ADC  ·  SNR 99 dB', '1 × 24-bit DAC  ·  SNR 109 dB']
const cache32 = '32 KB I-Cache  ·  16 KB D-Cache'
const cache16 = '16 KB I-Cache  ·  8 KB D-Cache'
const cpu = (name, mhz, features) => ({ name, mhz, features })
const m33 = 'Arm Cortex-M33  ·  STAR-MC1'
const retention = kb => `${kb} KB 保持型 SRAM|${kb} KB Retention SRAM`
const low24 = kb => cpu('LCPU', 24, [m33, retention(kb)])
const performance = (kb, retained) => cpu('HCPU', 240, [
  m33, cache32, 'FPU  ·  MPU',
  retained === kb ? retention(kb) : `${kb} KB SRAM  ·  ${retained} KB 保持|${kb} KB SRAM  ·  ${retained} KB retained`,
])
// The revised 52 data sheets linked in docs/product-index.rst update BT to
// 6.3. See DS5201-EN 2.5.7 and DS5202-EN 0.2.7, Fig. 0-1 and section 1.1.
function series52(battery) {
  return {
    id: 'sf32lb52x-' + (battery ? 'bat' : 'ext'),
    name: battery ? 'SF32LB52x' : 'SF32LB52X',
    variant: battery ? '锂电池供电|Li-ion supply' : '稳压供电|Regulated supply',
    source: battery ? 'DS5201-EN V2.5.7' : 'DS5202-EN V0.2.7',
    package: 'QFN68L  ·  7 × 7 mm',
    ram: 576, hp: [performance(512, 512)], lp: low24(64),
    engines: [data, security],
    graphics: [
      'ePicasso 2.0  ·  2D / 2.5D GPU',
      '512 × 512  ·  240 MHz',
      '2 个叠加图层 + 背景层  ·  α 混叠|2 layers + background · α blending',
      rotate, scale,
      'eZip 2.0 无损解码  ·  eZip-A|eZip 2.0 lossless decode  ·  eZip-A',
    ],
    display: [
      '1 × 独立 LCD 控制器|1 × Independent LCD controller',
      spi, 'DBI 8080  ·  8 bit',
      'aRGB8565  ·  aRGB8888', 'L8  ·  A8 / A4 / A2  ·  YUV',
      '息屏常显  ·  最高 60 fps|Always-on display  ·  Up to 60 fps',
    ],
    ...radio(battery ? '2.4 mA @ 3.8 V' : '2.4 mA @ 3.3 V', 19),
    memory: [
      battery ? 'SiP  ·  1 MB QSPI NOR' : 'SiP  ·  1 / 4 MB QSPI NOR',
      '或 4 / 8 / 16 MB OPI PSRAM|or 4 / 8 / 16 MB OPI PSRAM',
      'NOR 96 MHz  ·  PSRAM 144 MHz', flash, sd, decrypt,
    ],
    io: [
      '3 × UART  ·  4 × I²C  ·  2 × SPI',
      '1 × I²S  ·  1 × PDM', '1 × SD / SDIO / eMMC',
      '1 × MPI (QSPI)  ·  QPI PSRAM', fs,
      battery ? '44 GPIO' : '最多 45 个 GPIO|Up to 45 GPIOs',
    ],
    timers: timers(2, 2, 1, 2),
    analog: [sar, temp, '电池电压检测  ·  VBATS|Battery voltage sense  ·  VBATS'],
    audio: [...audio52, '8–48 kHz  ·  MICBIAS 1.4–2.8 V'],
    power: battery
      ? ['VBAT 3.2–4.7 V  ·  VBUS 4.6–5.5 V', 'Buck  ·  2 × 3.3 V / 150 mA LDO', '560 mA 锂电池线性充电器|560 mA linear Li-ion charger']
      : ['52B / E / G / J  ·  3.3 V', '52D  ·  1.8 V', 'Buck  ·  低功耗 LDO|Buck  ·  Low-power LDO'],
  }
}

const series55 = {
  id: 'sf32lb55x', name: 'SF32LB55x', variant: '双核 MCU|Dual-core MCU',
  source: 'DS5501 V1.7.2', package: 'QFN68L  ·  BGA125 / 145 / 169',
  // Section 1.3: the dedicated TCM is separate from the 1312 KB SRAM.
  ram: 1312, hp: [performance(1088, 64)],
  lp: cpu('LCPU', 48, [m33, cache16, '224 KB SRAM  ·  FPU / MPU', 'Sensor Hub  ·  DMA2  ·  LCDC2']),
  detail: '专用 TCM  ·  HCPU 64 KB  +  LCPU 32 KB|Dedicated TCM  ·  HCPU 64 KB  +  LCPU 32 KB',
  engines: ['DMA1  ·  extDMA  ·  PTC', 'NNACC  ·  1.92 GOPS'],
  graphics: [
    'ePicasso  ·  2D / 2.5D GPU', layers,
    '功能层 640²  ·  通用层 1024²|640² function  ·  1024² general',
    rotate, '缩放 / 镜像  ·  eZip 无损解码|Scale / mirror  ·  eZip lossless', turbo,
  ],
  display: [
    'LCDC1  ·  MIPI DSI 1 / 2 Lane', spi, 'DBI 8080  ·  DPI / RGB',
    'JDI 串行 / 并行|Serial / parallel JDI',
    'aRGB8565  ·  aRGB8888', 'RGB565  ·  RGB888',
  ],
  controller: '低功耗蓝牙控制器|Bluetooth LE controller',
  phy: '低功耗蓝牙 PHY|Bluetooth LE PHY', modes: 'LE 1M / 2M / Coded',
  rf: ['Bluetooth LE 5.2', '125 / 500 kbps  ·  1 / 2 Mbps', sensitivity,
    'RX   2.0 mA @ 3.3 V', 'TX   2.6 mA @ 0 dBm', '最大发射功率   +10 dBm|Max. TX power   +10 dBm'],
  memory: ['SiP  ·  1 / 4 MB QSPI NOR', 'SiP  ·  4 / 8 / 16 MB OPI PSRAM',
    '557  ·  2 MB QPI PSRAM', '外挂 QSPI / OPI PSRAM|External QSPI / OPI PSRAM', flash, sd, decrypt],
  io: ['5 × UART  ·  6 × I²C  ·  4 × SPI', '2 × I²S  ·  2 × PDM', extSD,
    '4 × QSPI  ·  1 × DDR OPI', '1 × USB 2.0 FS  ·  设备模式|1 × USB 2.0 FS  ·  Device', '最多 119 个 GPIO|Up to 119 GPIOs'],
  timers: timers(5, 4, 0, 3),
  analog: ['1 × 10-bit SAR ADC  ·  8 通道|1 × 10-bit SAR ADC  ·  8 channels',
    '1 × 16-bit ΣΔ ADC  ·  551 除外|1 × 16-bit ΣΔ ADC  ·  Except 551',
    '2 × 比较器  ·  1 × 温度传感器|2 × Comparator  ·  1 × Temp. sensor'],
  audio: ['2 × I²S  ·  2 × PDM', 'PDM → PCM  ·  16 / 24 bit', '单声道 / 立体声  ·  8–48 kHz|Mono / stereo  ·  8–48 kHz'],
  audioTitle: '数字音频|Digital audio',
  power: ['1.7–3.6 V  ·  Buck + LDO', 'RTC 休眠  ·  600 nA|RTC standby  ·  600 nA', '引脚唤醒  ·  280 nA|Pin wake-up  ·  280 nA'],
}

const series56 = {
  id: 'sf32lb56x', name: 'SF32LB56x', variant: '双核 MCU|Dual-core MCU',
  source: 'DS5601 V1.9.4', package: 'QFN68L  ·  WBBGA175',
  ram: 960, hp: [performance(800, 128)],
  lp: cpu('LCPU', 96, [m33, cache16, '160 KB SRAM  ·  FPU / MPU', 'Sensor Hub  ·  DMA2  ·  CORDIC']),
  engines: ['DMA1  ·  extDMA  ·  PTC', 'NNACC  ·  FFT / FIR  ·  CORDIC'],
  graphics: [
    'ePicasso 2.0  ·  2D / 2.5D GPU', '1024 × 1024  ·  4 层 + 背景|1024 × 1024  ·  4 layers + backdrop',
    rotate, scale, 'eZip 2.0 无损解码  ·  eZip-A|eZip 2.0 lossless decode  ·  eZip-A', turbo,
  ],
  display: [
    '1 × LCDC  ·  AOD', spi, 'DBI 8080  ·  DPI RGB 24 bit',
    'JDI 串行 / 并行  ·  EPD 8 bit|Serial / parallel JDI  ·  8-bit EPD',
    'aRGB8565  ·  aRGB8888', 'L8  ·  A8 / A4  ·  YUV',
  ],
  ...radio('2.2 mA @ 3.3 V', 19),
  memory: ['SiP  ·  512 KB / 1 MB QSPI NOR', 'SiP  ·  4 / 8 / 12 / 16 MB OPI PSRAM',
    'MPI1 / 2 / 3 / 5', flash, sd, decrypt],
  io: ['6 × UART  ·  7 × I²C  ·  4 × SPI', '1 × CAN  ·  1 × ISO 7816',
    '1 × I²S  ·  2 × PDM', extSD, fs, '44 / 120 GPIO  ·  QFN / BGA'],
  timers: timers(5, 4, 1, 3),
  analog: [sar, '2 × 电压比较器|2 × Voltage comparator', temp],
  audio: [...audio52, 'SRC  ·  EQ  ·  MICBIAS'],
  power: ['1.7–3.6 V  ·  Buck + LDO', 'RTC 休眠  ·  600 nA|RTC standby  ·  600 nA', '引脚唤醒  ·  300 nA|Pin wake-up  ·  300 nA'],
}

function series57(battery) {
  return {
    id: 'sf32lb57x-' + (battery ? 'bat' : 'ext'),
    name: battery ? 'SF32LB57x' : 'SF32LB57X',
    variant: battery ? '锂电池供电|Li-ion supply' : '3.3 V 供电|3.3 V supply',
    source: battery ? 'DS5701 V0.2.3' : 'DS5702 V0.2.3',
    package: battery ? 'QFN68H  ·  QFN80H  ·  BGA112' : 'QFN68L  ·  QFN80L  ·  BGA112',
    ram: 592,
    hp: [cpu('HCPU', 240, [m33, cache32, 'FPU  ·  MPU']), cpu('ACPU', 240, [m33, cache16, 'FPU  ·  MPU'])],
    shared: '共享 512 KB SRAM|512 KB shared SRAM',
    lp: low24(80),
    engines: ['GPDMA  ·  PTM  ·  FreeIO', 'eShield  ·  AES / HASH / CRC / TRNG'],
    camera: true,
    graphics: [
      'ePicasso 3.0  ·  2D / 2.5D GPU',
      '2048 × 2048  ·  多图层混叠 + 背景层|2048 × 2048  ·  Layers + background',
      rotate, '缩放 / 投影 / 镜像|Scaling / projection / mirroring',
      'eZip 3.0 无损解码  ·  eZip-A|eZip 3.0 lossless decode  ·  eZip-A',
      'JPEG / MJPEG 解码|JPEG / MJPEG decode',
    ],
    display: [
      '1 × LCDC  ·  AOD  ·  JDI', spi,
      'DBI 8080  ·  DPI RGB 24 bit',
      'EPD 8 / 16 bit', '1 × DCMI  ·  DVP 16 bit',
      '摄像头 SPI / DSPI / QSPI|Camera SPI / DSPI / QSPI',
    ],
    ...radio(battery ? '2.0 mA @ 3.8 V' : '3.0 mA @ 3.3 V', 17, '−95', '−96'),
    modes: modes + ' / LE LR',
    memory: ['3 × MPI  ·  SiP / 外挂|3 × MPI  ·  SiP / External',
      'SiP  ·  OPI PSRAM 156 MHz', 'SiP  ·  QSPI NOR 104 MHz', flash, sd, decrypt],
    io: ['3 × UART  ·  4 × I²C  ·  2 × SPI', '2 × CAN 2.0B  ·  1 Mbps',
      '2 × I²S  ·  2 × PDM', extSD, fs, '最多 58 GPIO + 6 GPO / MPI|Up to 58 GPIOs + 6 GPOs / MPI'],
    timers: timers(2, 4, 2, 2, true),
    analog: ['1 × 12-bit SAR ADC  ·  12 通道|1 × 12-bit SAR ADC  ·  12 channels',
      '11 单端输入 / 5 差分对|11 single-ended / 5 differential', temp],
    audio: ['2 × 24-bit ADC  ·  SNR 97 dB', '1 × 24-bit DAC  ·  SNR 109 dB', '8–96 kHz  ·  MICBIAS 1.4–2.8 V'],
    power: battery
      ? ['VBAT 3.0–4.7 V  ·  VBUS 4.5–5.5 V', 'Buck  ·  2 × 3.3 V / 150 mA LDO', '400 mA 锂电池线性充电器|400 mA linear Li-ion charger']
      : ['PVDD 2.97–3.63 V', 'Buck  ·  2 × 3.3 V / 150 mA LDO', '关机电流  1 μA @ 3.3 V|Shutdown  1 μA @ 3.3 V'],
  }
}

const cache16x2 = '16 KB I-Cache  ·  16 KB D-Cache'
const series58 = {
  id: 'sf32lb58x', name: 'SF32LB58x', variant: '三核 MCU|Triple-core MCU',
  source: 'DS5801 V1.8.9', package: 'BGA256  ·  8.5 × 6.5 mm',
  detail: '3 × ' + m33,
  ram: 3744,
  hp: [
    cpu('HCPU', 240, ['32 KB I-Cache  ·  32 KB D-Cache', '2176 KB SRAM  ·  FPU / MPU', 'CORDIC  ·  NN']),
    cpu('ACPU', 240, [cache16x2, '512 KB SRAM  ·  FPU / MPU', 'CORDIC  ·  FFT / FIR']),
  ],
  lp: cpu('LCPU', '8 / 48 / 96', [cache16x2, '1056 KB SRAM  ·  FPU / MPU  ·  NN', 'NNACC2  ·  CORDIC  ·  FFT / FIR', 'Sensor Hub  ·  LCDC2 (SPI / JDI)']),
  engines: ['DMA  ·  extDMA  ·  PTC  ·  NNACC1', security],
  graphics: ['ePicasso 2.0  ·  2D / 2.5D GPU', 'GCNanoUltraV  ·  矢量图形|GCNanoUltraV  ·  Vector graphics',
    '1024 × 1024  ·  缩放 / 镜像|1024 × 1024  ·  Scale / mirror', rotate, turbo,
    'eZip 2.0 解码  ·  JPEG 编解码|eZip 2.0 decode  ·  JPEG codec'],
  display: ['LCDC1  ·  2-lane MIPI DSI', 'DSI 命令模式 / 视频模式|DSI command / video modes',
    'DBI 8080  ·  DPI / RGB', spi, 'JDI 串行 / 并行|Serial / parallel JDI',
    '息屏常显|Always-on display'],
  ...radio('2.2 mA @ 3.3 V', 17),
  modes: modes + ' / LE LR',
  memory: ['5 × MPI  ·  SiP / 外挂|5 × MPI  ·  SiP / External',
    'SiP  ·  2 × OPI / HPI PSRAM', 'SiP  ·  1 / 4 MB QSPI NOR', flash,
    '外挂 QPI PSRAM / eMMC|External QPI PSRAM / eMMC', decrypt],
  io: ['6 × UART  ·  7 × I²C  ·  4 × SPI', '2 × CAN 2.0B  ·  3 × I²S  ·  2 × PDM', extSD,
    '1 × USB 2.0 HS  ·  主机 / 设备|1 × USB 2.0 HS  ·  Host / Device',
    '154 GPIO  ·  94 HP + 60 LP', '6 × AON GPO'],
  timers: timers(5, 4, 2, 3),
  analog: [sar, '1 × 16-bit ΣΔ ADC  ·  5 通道|1 × 16-bit ΣΔ ADC  ·  5 channels',
    '3 × 比较器  ·  1 × 温度传感器|3 × Comparator  ·  1 × Temp. sensor'],
  audio: ['2 × 24-bit ADC  ·  SNR 99 dB', '2 × 24-bit DAC  ·  SNR 109 dB', 'SRC  ·  EQ  ·  Mixer'],
  power: ['1.7–3.6 V  ·  2 × Buck  ·  3 × LDO', 'RTC 休眠  ·  700 nA|RTC standby  ·  700 nA', '引脚唤醒  ·  300 nA|Pin wake-up  ·  300 nA'],
}

export default [series52(false), series52(true), series55, series56, series57(false), series57(true), series58]
