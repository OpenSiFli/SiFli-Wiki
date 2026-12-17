// source/zh_CN/board/sf32lb52x/ and source/zh_CN/silicon/模组型号指南.md
const crystals = ['晶体|Crystals', '48 MHz · 32.768 kHz']
const radio = ['无线|Wireless', '双模蓝牙|Dual-mode Bluetooth']
const n16r8 = {
  core: 'SF32LB52-MOD-1',
  subtitle: 'SF32LB525UC6 · N16R8',
  specs: [
    ['处理器|Processor', 'Cortex-M33 · STAR-MC1'],
    ['存储|Memory', '8 MB PSRAM + 16 MB NOR'],
    radio,
    crystals,
  ],
}
const tf = ['sd', 'TF 卡槽|TF card slot', 'MicroSD', 'SPI1', 'both']
const mic = ['mic', '板载麦克风|Onboard mic', '模拟 MEMS 麦克风|Analog MEMS mic', 'ADC', 'in']
const speaker = ['speaker', '扬声器接口|Speaker output', '板载 D 类功放|Onboard Class-D amp', 'DAC', 'out']
const ch340 = ['debug', '串口调试|Serial debug', 'USB Type-C · CH340N', 'UART', 'both']

// Nano and Core route microphone inputs and DAC outputs to external circuits.
const panel = ['display', '显示与触控|Display & touch', '16P FPC · 0.5 mm', 'QSPI + I²C', 'both']
const flash = ['storage', '板载 Flash|Onboard flash', '16 MB NOR · 仅 R 型|16 MB NOR · R models only', 'QSPI', 'both']
const extMic = ['mic', '外接麦克风|External mic', '模拟或数字输入|Analog or digital input', 'ADC / PDM', 'in']
const extAmp = ['audio', '音频输出|Audio output', '需外接差分功放|External amp required', 'DAC', 'out']
const buttons = ['keys', '双按键|Two buttons', 'KEY1 长按 10 秒复位|Hold KEY1 10 s to reset', 'PA34 / PA33', 'in']
const usbPower = ['USB Type-C / 5 V', '5 V 输入经 LDO 转 3.3 V|LDO · 5 V to 3.3 V']
const pinPower = ['3.3 V 引脚|3.3 V pin', '外部稳压输入|Regulated input']

export default [
  {
    id: 'sf32lb52-devkit-lcd',
    name: 'SF32LB52-DevKit-LCD',
    ...n16r8,
    left: [
      ['display', '显示与触控|Display & touch', '22P FPC · QSPI / 8080', 'LCD + I²C', 'both'],
      ['led', '背光驱动|Backlight driver', '白光 LED|White LED', 'PWM', 'out'],
      tf,
      ['port', '扩展排针|Expansion header', '树莓派接口 · 2 × 20P|Raspberry Pi · 2 × 20P', 'GPIO', 'both'],
      ['led', 'RGB 指示灯|RGB LED', '板载三色 LED|Onboard RGB LED', 'PA32', 'out'],
    ],
    right: [
      ['debug', '串口调试|Serial debug', 'USB Type-C · CH343P', 'USART1', 'both'],
      ['usb', '原生 USB|Native USB', 'USB Type-C · PA35 / PA36', 'USB 2.0 FS', 'both'],
      mic,
      speaker,
      ['keys', '功能与复位|Buttons', '功能键 · HOME 长按复位|KEY · Hold HOME to reset', 'PA11 / PA34', 'in'],
    ],
    powerMode: 'merge',
    power: [
      ['双 USB Type-C|Dual USB Type-C', '任一接口均可供电|5 V from either port'],
      ['锂电池|Li-ion battery', 'ETA9640P 充电与升压|ETA9640P charger and boost'],
      ['板载稳压|Board regulators', 'VSYS · VDD_3V3'],
    ],
    note: '图示为 MOD-1 的 N16R8 配置。不同板次的模组及电源电路有所差异。|The MOD-1 N16R8 is shown. Module and power circuits vary by board revision.',
  },
  {
    id: 'sf32lb52-devkit-nano',
    name: 'SF32LB52-DevKit-Nano',
    core: 'SF32LB52X',
    subtitle: 'SF32LB52BU56 / SF32LB52JUD6',
    specs: [
      ['N4', '合封 4 MB NOR|4 MB NOR in package'],
      ['R16N16', '合封 16 MB PSRAM|16 MB PSRAM in package'],
      radio,
      crystals,
    ],
    left: [
      panel,
      flash,
      ['port', '扩展接口|Expansion I/O', 'LCC 17 路 · LGA 13 路|17 on LCC · 13 on LGA', 'GPIO', 'both'],
      ['radio', '蓝牙天线|Bluetooth antenna', '板载 PCB 天线|Onboard PCB antenna', 'RF', 'both'],
      ['led', '双指示灯|Two LEDs', '低电平点亮|Active low', 'PA31 / PA32', 'out'],
    ],
    right: [
      ch340,
      ['usb', '原生 USB|Native USB', 'LCC 半孔 · PA35 / PA36|LCC pins · PA35 / PA36', 'USB 2.0 FS', 'both'],
      extMic,
      extAmp,
      buttons,
    ],
    powerMode: 'merge',
    power: [
      usbPower,
      pinPower,
      ['电源开关|Power switch', 'CH340N · RTS# 复位|CH340N · RTS# reset'],
    ],
    note: 'N4 使用合封 NOR。R16N16 使用合封 PSRAM 和板载 16 MB NOR。|N4 uses in-package NOR. R16N16 pairs in-package PSRAM with 16 MB of onboard NOR.',
  },
  {
    id: 'sf32lb52-huangshan',
    name: '立创·黄山派  (SF32LB52-DevKit-ULP)|Huangshan Pi (SF32LB52-DevKit-ULP)',
    ...n16r8,
    left: [
      ['display', '显示与触控|Display & touch', '1.85″ AMOLED · 390 × 450', 'QSPI + I²C', 'both'],
      ['sensor', '传感器|Sensors', '六轴惯性 · 地磁 · 环境光|IMU · Compass · Light', 'I²C1', 'both'],
      tf,
      ['port', '扩展排针|Expansion header', '30P · USB FS · GPIO', 'USB / GPIO', 'both'],
      ['motor', '振动马达驱动|Motor driver', '预留外接马达焊点|External motor pads', 'PWM', 'out'],
    ],
    right: [
      ch340,
      ['led', 'RGB 指示灯|RGB LED', 'SK6812MINI-HS', 'PA32', 'out'],
      mic,
      speaker,
      ['keys', '功能与复位|Buttons', '功能键 · HOME 长按复位|KEY2 · Hold HOME to reset', 'PA43 / PA34', 'in'],
    ],
    power: [
      ['USB Type-C', '5 V · SY5320 过压保护|5 V · SY5320 OVP'],
      ['充电与锂电池|Charger and battery', 'SY6103 · I²C0'],
      ['负载开关与稳压|Load switch and LDO', 'VSYS · 3.3 V'],
    ],
    note: '屏幕使用 22P FPC。通过 30P 排针复用 TF 卡信号时，请取出 TF 卡。|The display uses a 22-pin FPC. Remove the TF card before reusing its pins on the 30-pin header.',
  },
  {
    id: 'sf32lb52-oed-epd',
    name: "SF32LB52-OED-6'-EPD",
    ...n16r8,
    left: [
      ['display', '6 英寸墨水屏|6″ e-paper', '34P FPC · 758 × 1024', '8-bit EPD', 'out'],
      ['touch', '电容触控|Capacitive touch', '8P FPC · PA10 / PA11', 'I²C', 'both'],
      ['sensor', '传感器|Sensors', '六轴惯性 · 温湿度|IMU · Temp. · Humidity', 'I²C', 'both'],
      tf,
      ['power', '墨水屏电源|EPD power', '唤醒 · 上电 · VCOM|Wake · Power up · VCOM', 'GPIO', 'out'],
    ],
    right: [
      ch340,
      ['keys', '功能按键|Function buttons', '双按键 · PA33|Two buttons · PA33', 'ADC', 'in'],
      mic,
      speaker,
      ['keys', '主页与复位|Home and reset', '长按 HOME 复位|Hold HOME to reset', 'PA34', 'in'],
    ],
    power: [
      ['USB Type-C', 'VBUS · 仅充电|VBUS · Charging only'],
      ['线性充电|Linear charger', 'LP4056HSPF · 1 A'],
      ['锂电池供电|Li-ion battery supply', 'H20 · VBAT → PSW → VSYS'],
    ],
    note: '运行时须在 H20 接入锂电池。USB 用于充电和串口调试，不能直接给主板供电。|Connect a battery at H20 to run the board. USB supports charging and serial debug only.',
  },
  {
    id: 'sf32lb52-devkit-core-3p3',
    name: 'SF32LB52-DevKit-Core-3p3',
    core: 'SF32LB52X',
    subtitle: 'SF32LB52B / E / G / J',
    specs: [
      ['N1 / N4', '合封 1 / 4 MB NOR|1 / 4 MB NOR in package'],
      ['R4 / R8 / R16', '合封 4 / 8 / 16 MB PSRAM|4 / 8 / 16 MB PSRAM'],
      radio,
      crystals,
    ],
    left: [
      panel,
      flash,
      ['port', '扩展排针|Expansion headers', '37 GPIO · 6 GPADC', 'GPIO', 'both'],
      ['radio', '蓝牙天线|Bluetooth antenna', '板载天线 · I-PEX 座|PCB antenna · I-PEX', 'RF', 'both'],
      ['led', '指示灯|Status LED', '高电平点亮|Active high', 'PA32', 'out'],
    ],
    right: [
      ch340,
      ['usb', '原生 USB|Native USB', '排针 · PA35 / PA36|Header · PA35 / PA36', 'USB 2.0 FS', 'both'],
      extMic,
      extAmp,
      buttons,
    ],
    powerMode: 'merge',
    power: [
      usbPower,
      pinPower,
      ['供电跳线|Power jumpers', 'MCU 功耗测量|MCU current measurement'],
    ],
    note: 'R4N16、R8N16、R16N16 板载 16 MB NOR。N1、N4 使用合封 NOR。|Only R4N16, R8N16 and R16N16 have 16 MB onboard NOR. N1 and N4 use in-package NOR.',
  },
]
