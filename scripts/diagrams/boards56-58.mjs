// Board guides in source/zh_CN/board/sf32lb5[678]x and board/devkit_guide.md.
// The LCD boards use different USB speeds, SD buses and regulator topologies.
const crystals = ['晶体|Crystals', '48 MHz · 32.768 kHz']
const dualUsb = ['双 USB Type-C|Dual USB Type-C', '任一接口供电 · 5 V|5 V from either port']
const dualSerial = ['debug', '串口调试|Serial debug', 'USB Type-C · 双路串口|USB Type-C · Dual UART', 'UART1 / 4', 'both']
const debug57 = ['debug', '串口调试|Serial debug', 'USB Type-C · CH343P', 'UART', 'both']
const moduleFlash = ['模组存储|Module flash', '16 MB NOR / 128 MB NAND']
const panel = ['display', '显示与触控|Display & touch', '40P FPC · RGB888', 'DPI + I²C', 'both']
const buttons = ['keys', '按键与复位|Buttons and reset', '电源键 · 功能键 · 复位键|Power · Function · Reset', 'GPIO / RST', 'in']

// Both 57 Core boards route USB FS to J1 and analog audio to J2.
const coreRight = [
  debug57,
  ['usb', '原生 USB|Native USB', 'J1 · PA35 / PA36', 'USB 2.0 FS', 'both'],
  ['audio', '音频扩展|Audio expansion', '外接麦克风和功放|External mic and amp', 'ADC / DAC', 'both'],
  ['led', 'RGB 指示灯|RGB LED', 'WS2812B', 'PA32', 'out'],
  ['keys', '双按键|Two buttons', 'KEY1 长按 10 秒复位|Hold KEY1 10 s to reset', 'PA34 / PA33', 'in'],
]

export default [
  {
    id: 'sf32lb56-devkit-lcd',
    name: 'SF32LB56-DevKit-LCD',
    core: 'SF32LB56-MOD',
    subtitle: 'SF32LB566VCB36',
    specs: [
      ['合封内存|In-package RAM', '8 + 4 MB OPI-PSRAM'],
      ['启动存储|Boot flash', '1 MB QSPI NOR'],
      moduleFlash,
      crystals,
    ],
    left: [
      panel,
      ['debug', '调试排针|Debug header', '4P · 2.54 mm', 'SWD', 'both'],
      ['sd', 'TF 卡槽|TF card slot', 'MicroSD · 4 bit', 'SDIO1', 'both'],
      ['port', '扩展排针|Expansion header', '40P · QSPI / 8080', 'GPIO', 'both'],
      ['radio', '蓝牙天线|Bluetooth antenna', '板载 PCB 天线或 IPEX|PCB antenna or IPEX', 'RF', 'both'],
    ],
    right: [
      dualSerial,
      ['usb', '原生 USB|Native USB', 'USB Type-C · PA17 / PA18', 'USB 2.0 FS', 'both'],
      ['mic', '板载麦克风|Onboard mic', '模拟 MEMS 麦克风|Analog MEMS mic', 'ADC', 'in'],
      ['speaker', '扬声器接口|Speaker output', '板载 D 类功放|Onboard Class-D amp', 'DAC', 'out'],
      buttons,
    ],
    power: [
      dualUsb,
      ['主电源 LDO|Main LDO', 'VDD_3V3 · 3.3 V'],
      ['存储器 LDO|Memory LDO', 'VDD_1V8 · 1.8 V'],
    ],
    note: 'N16R12N1 配备 16 MB NOR，A128R12N1 配备 128 MB NAND。|The N16R12N1 has 16 MB of NOR. The A128R12N1 has 128 MB of NAND.',
  },
  {
    id: 'sf32lb57-devkit-lcd',
    name: 'SF32LB57-DevKit-LCD',
    core: 'SF32LB57-MOD-WD',
    subtitle: 'SF32LB57X · 240 MHz',
    specs: [
      ['片上内存|On-chip RAM', '592 KB SRAM'],
      ['存储|Memory', 'QSPI NOR · 可选 PSRAM|QSPI NOR · Optional PSRAM'],
      ['无线|Wireless', 'Wi-Fi 6 · AIC8800D40LS-N'],
      ['晶体|Crystals', '48 MHz · 40 MHz'],
    ],
    left: [
      ['display', '显示与触控|Display & touch', 'FPC1 · 40P · RGB888', 'DPI + I²C', 'both'],
      ['camera', '摄像头接口|Camera connector', 'FPC4 · 24P · DVP', 'DCMI + I²C', 'both'],
      ['sd', 'TF 卡槽|TF card slot', 'J6 · MicroSD · 1 bit', 'SDIO', 'both'],
      ['port', '扩展排针|Expansion header', 'J3 · 40P · SPI / UART', 'GPIO / SWD', 'both'],
      ['radio', '天线接口|Antenna', 'IPEX · Wi-Fi / 蓝牙|IPEX · Wi-Fi / Bluetooth', 'RF', 'both'],
    ],
    right: [
      debug57,
      ['usb', '原生 USB|Native USB', 'USB Type-C · PA35 / PA36', 'USB 2.0 FS', 'both'],
      ['audio', '音频输入输出|Audio I/O', '双数字麦 · 功放接 J7|Dual mics · Amp to J7', 'PDM / DAC', 'both'],
      ['led', 'IO 扩展与灯控|I/O and LEDs', 'AW9523B · LED1–3', 'I²C', 'both'],
      ['keys', '按键与复位|Buttons and reset', '三路分压键 · 复位键|3 analog keys · Reset', 'GPADC / RST', 'in'],
    ],
    powerMode: 'fork',
    power: [
      dualUsb,
      ['U4 · ETA3425D2G', '主电源 · 3.3 V|Main supply · 3.3 V'],
      ['U7 · ETA3425D2G', 'Wi-Fi · 3.3 V'],
    ],
    note: 'DVP 与 RGB888、Wi-Fi 或 TF 卡复用部分引脚。搭配专用排线可同时使用 DVP 和 RGB565。|DVP shares pins with RGB888 and Wi-Fi or TF. Use the RGB565 cable to run the display and DVP together.',
  },
  {
    id: 'sf32lb57-devkit-core-3p3',
    name: 'SF32LB57-DevKit-Core-3p3',
    core: 'SF32LB57X',
    subtitle: 'SF32LB57ZUN3N6 / ZUN7N6',
    specs: [
      ['N1', '合封 1 MB NOR|1 MB NOR in package'],
      ['N16', '合封 16 MB NOR|16 MB NOR in package'],
      ['无线|Wireless', '双模蓝牙|Dual-mode Bluetooth'],
      crystals,
    ],
    left: [
      ['display', '显示与触控|Display & touch', '16P FPC · 0.5 mm', 'QSPI + I²C', 'both'],
      ['storage', '外置存储焊位|Storage footprint', '预留 · 未装配|Unpopulated', 'MPI3 / SD1', 'both'],
      ['port', '扩展排针|Expansion headers', '2 × 24P · 37 GPIO', 'GPIO', 'both'],
      ['debug', '调试接口|Debug interface', 'J1 · PA43 / PA44', 'SWD', 'both'],
      ['radio', '蓝牙天线|Bluetooth antenna', '板载天线 · I-PEX 座|PCB antenna · I-PEX', 'RF', 'both'],
    ],
    right: coreRight,
    powerMode: 'merge',
    power: [
      ['USB Type-C / 5 V', 'ETA5055 · 5 V → 3.3 V'],
      ['3.3 V 排针|3.3 V pin', '外部稳压输入|Regulated input'],
      ['供电跳线|Power jumpers', 'MCU 功耗测量|MCU current measurement'],
    ],
    note: 'USB Type-C 用于下载与调试。外部供电时拔下 USB，可选 5 V 或 3.3 V 排针。|Use USB Type-C for serial debug. Disconnect USB before powering the board from a 5 V or 3.3 V pin.',
  },
  {
    id: 'sf32lb57-devkit-core-v',
    name: 'SF32LB57-DevKit-Core-V',
    core: 'SF32LB57x / X',
    subtitle: 'BGA112 · Cortex-M33',
    specs: [
      ['合封闪存|NOR flash', '1 / 8 / 16 / 32 MB'],
      ['OPI-PSRAM', '部分型号 · 16 / 32 MB|Optional · 16 / 32 MB'],
      ['无线|Wireless', '双模蓝牙|Dual-mode Bluetooth'],
      crystals,
    ],
    left: [
      ['display', '显示与触控|Display & touch', 'J2 排针 · 无 FPC 座|J2 header · No FPC socket', 'QSPI + I²C', 'both'],
      ['sensor', '六轴传感器|6-axis IMU', 'U10 · LSM6DS3TR-C', 'I²C', 'both'],
      ['storage', '外置存储焊位|Storage footprint', 'U4 预留 · 未装配|U4 · Unpopulated', 'MPI3 / SD1', 'both'],
      ['port', '扩展排针|Expansion headers', '2 × 24P · 37 GPIO', 'GPIO / SWD', 'both'],
      ['radio', '蓝牙天线|Bluetooth antenna', '板载 L6 · 预留 SMA1|L6 · SMA1 footprint', 'RF', 'both'],
    ],
    right: coreRight,
    powerMode: 'fork',
    power: [
      ['USB Type-C / J2-24', '任选一路输入 5 V|5 V from either input'],
      ['H5 · U7 / U8', 'Buck · 3.3 V / 4.0 V'],
      ['H10 · U6 / U9', 'LDO · 3.3 V / 1.8 V'],
    ],
    note: '按供电系列成对设置 H1 与 H12。使用 J2-24 外接 5 V 时，请断开 USB 供电。|Set H1 and H12 together for the fitted MCU. Disconnect USB before applying 5 V to J2-24.',
  },
  {
    id: 'sf32lb58-devkit-lcd',
    name: 'SF32LB58-DevKit-LCD',
    core: 'SF32LB58-MOD',
    subtitle: 'SF32LB586VDD36 · V1.0.1',
    specs: [
      ['合封内存|In-package RAM', '16 + 16 MB HPI-PSRAM'],
      ['启动存储|Boot flash', '1 MB QSPI NOR'],
      moduleFlash,
      crystals,
    ],
    left: [
      ['display', 'MIPI 显示与触控|MIPI LCD & touch', '30P FPC · 2 lanes', 'DSI + I²C', 'both'],
      panel,
      ['sd', 'TF 卡槽|TF card slot', 'MicroSD · 4 bit', 'SDIO2', 'both'],
      ['port', '扩展排针|Expansion headers', '2 × 40P · QSPI / CAN', 'GPIO / SWD', 'both'],
      ['radio', '天线接口|Antenna', 'IPEX', 'RF', 'both'],
    ],
    right: [
      dualSerial,
      ['usb', '原生 USB|Native USB', 'USB Type-C', 'USB 2.0 HS', 'both'],
      ['mic', '麦克风输入|Mic input', '双路输入 · 板载单麦|2 inputs · 1 onboard mic', 'ADC', 'in'],
      ['speaker', '立体声输出|Stereo output', '双路 D 类功放接排针|Dual Class-D amps', 'DAC', 'out'],
      buttons,
    ],
    powerMode: 'fork',
    power: [
      dualUsb,
      ['Buck 1', 'VDD_3V3 · 3.3 V'],
      ['Buck 2', 'VDD_1V8 · 1.8 V'],
    ],
    note: 'CAN 需外接收发器。Wi-Fi 模组通过排针外接 SDIO。PDM 与 RGB 显示复用引脚。|CAN needs a transceiver. SDIO Wi-Fi uses an external module. PDM shares pins with the RGB display.',
  },
]
