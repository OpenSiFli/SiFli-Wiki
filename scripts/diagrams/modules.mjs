// Module bill of materials: silicon/模组型号指南.md, supplemented by the
// corresponding board guides and sifli.com/zh/products/modules/<id>.
// The dashed outline only encloses the module, never the carrier board.
const dual = '双模蓝牙|Dual-mode Bluetooth'
const clock = ['clock', '晶体|Crystals', '48 MHz + 32.768 kHz', 'XTAL', 'in']
const pcb = ['radio', '天线|Antenna', '板载 PCB 天线或 IPEX 接口|PCB antenna or IPEX connector', 'RF', 'both']
const supply = ['power', '电源输入|Supply rails', 'VDD_3V3 · VDD_1V8 · VDDIO']
const usb = ['usb', '数据接口|Data', 'USB 2.0 FS · UART']
const audio = ['audio', '音频|Audio', 'ADC · DAC · I²S · PDM']
const lcd = ['display', '显示|Display', 'QSPI · 8080']
const io = ['port', '通用接口|General I/O', 'GPIO · I²C · SPI · PWM']
const family52 = {
  subtitle: 'Cortex-M33 · 240 / 24 MHz',
  specs: [
    ['片上内存|On-chip RAM', '576 KB SRAM'],
    ['无线连接|Wireless', dual],
    ['图形引擎|Graphics', 'ePicasso 2.0'],
  ],
  ports: [lcd, usb, audio, io],
}
const regulated52 = ['power', '稳压供电|Regulated supply', '2.97–3.63 V']
export default [
  {
    ...family52,
    id: 'sf32lb52-mod-1', name: 'SF32LB52-MOD-1',
    core: 'SF32LB525UC6',
    specs: [...family52.specs, ['合封存储|SiP memory', '8 MB OPI PSRAM']],
    parts: [
      ['storage', '模组闪存|Module flash', '16 MB QSPI NOR', 'QSPI', 'both'],
      clock, pcb,
    ],
    supply: ['battery', '锂电池直供|Li-ion input', 'VSYS · 3.2–4.7 V'],
    note: '图示 N16R8。A128R16 改用 SF32LB527UD6、16 MB PSRAM 和 128 MB NAND。|N16R8 shown. A128R16 uses the SF32LB527UD6, 16 MB of PSRAM and 128 MB of NAND.',
  },
  {
    ...family52,
    id: 'sf32lb52-mod-a', name: 'SF32LB52-MOD-A',
    core: 'SF32LB52BU36',
    specs: [...family52.specs, ['合封存储|SiP memory', '1 MB QSPI NOR']],
    supply: regulated52,
    // Storage and SDIO share the same pins on the A-N1.
    parts: [
      ['port', '扩展引脚|Expansion pin', 'PA21 · 模组 62 脚|PA21 · Module pin 62', 'GPIO', 'both'],
      ['storage', '存储扩展接口|Storage expansion', '外接 NOR 或 SDIO 外设|External NOR or SDIO device', 'MPI / SDIO', 'both'],
      ['radio', '射频接口|RF interface', '2.4 GHz · BT / BLE', 'RF', 'both'],
    ],
    note: 'N1 无独立闪存，扩展引脚可外接 NOR，也可使用 SDIO 连接 Wi-Fi、SD-NAND 或 eMMC。|N1 has no discrete flash. Connect NOR or use SDIO for Wi-Fi, SD NAND or eMMC.',
  },
  {
    ...family52,
    id: 'sf32lb52-mod-b', name: 'SF32LB52-MOD-B',
    core: 'SF32LB52EUB6',
    specs: [...family52.specs, ['合封存储|SiP memory', '4 MB OPI PSRAM']],
    supply: regulated52,
    parts: [
      ['storage', '模组闪存|Module flash', '16 MB QSPI NOR', 'QSPI', 'both'],
      ['port', '扩展引脚|Expansion pin', 'PA21 · 模组 62 脚|PA21 · Module pin 62', 'GPIO', 'both'],
      ['radio', '射频接口|RF interface', '2.4 GHz · BT / BLE', 'RF', 'both'],
    ],
    note: 'N16R4 在芯片封装内集成 PSRAM，NOR 闪存位于模组上。模组需稳压供电。|N16R4 has in-package PSRAM and NOR on the module. Use a regulated supply.',
  },
  {
    id: 'sf32lb56-mod', name: 'SF32LB56-MOD',
    core: 'SF32LB566VCB36', subtitle: 'Cortex-M33 · 240 / 96 MHz',
    specs: [
      ['片上内存|On-chip RAM', '960 KB SRAM'],
      ['无线连接|Wireless', dual],
      ['合封闪存|Boot flash', '1 MB QSPI NOR'],
      ['合封内存|SiP memory', '8 + 4 MB OPI PSRAM'],
    ],
    parts: [
      ['storage', '模组闪存|Module flash', '16 MB NOR / 128 MB NAND', 'QSPI / SD', 'both'],
      clock, pcb,
    ],
    supply,
    ports: [['display', '显示|Display', 'DPI · QSPI · 8080 · JDI'], usb, audio, ['port', '通用接口|General I/O', 'I²C · SPI · CAN · SDIO']],
    note: 'N16、A128、D128 分别使用 QSPI NOR、QSPI NAND 和 SD NAND。三路电源应同时上电。|N16, A128 and D128 use QSPI NOR, QSPI NAND and SD NAND respectively. Apply all three rails together.',
  },
  {
    id: 'sf32lb57-mod-wd', name: 'SF32LB57-MOD-WD',
    core: 'SF32LB57X', subtitle: 'Cortex-M33 · 240 MHz',
    specs: [
      ['片上内存|On-chip RAM', '592 KB SRAM'],
      ['无线连接|Wireless', dual],
      ['图形引擎|Graphics', 'ePicasso 3.0'],
      ['合封内存|SiP memory', '可选 OPI PSRAM|Optional OPI PSRAM'],
    ],
    parts: [
      ['storage', '启动闪存|Boot flash', 'QSPI NOR', 'QSPI', 'both'],
      ['clock', '主控晶体|MCU crystal', '48 MHz', 'XTAL', 'in'],
      ['wifi', 'Wi-Fi 6', 'AIC8800D40LS-N · 40 MHz', 'SDIO', 'both'],
    ],
    supply: ['power', '电源输入|Supply rails', 'VDD_3V3 · WF_3V3'],
    ports: [
      ['display', '显示与摄像|Display & camera', 'DPI · QSPI · DCMI'],
      usb, ['audio', '音频|Audio', 'PDM · DAC'], io,
    ],
    note: '在 57-DevKit-LCD 上，Wi-Fi 由独立的 3.3 V 电源供电，天线通过底板 IPEX 座连接。|On the 57-DevKit-LCD, Wi-Fi uses its own 3.3 V supply. The IPEX connector is on the carrier board.',
  },
  {
    id: 'sf32lb58-mod', name: 'SF32LB58-MOD',
    core: 'SF32LB586VDD36', subtitle: 'Cortex-M33 · 240 / 240 / 96 MHz',
    specs: [
      ['片上内存|On-chip RAM', '3744 KB SRAM'],
      ['无线连接|Wireless', dual],
      ['合封闪存|Boot flash', '1 MB QSPI NOR'],
      ['合封内存|SiP memory', '16 + 16 MB HPI PSRAM'],
    ],
    parts: [
      ['storage', '模组存储|Module storage', '16 MB NOR / 128 MB NAND / 4 GB eMMC', 'QSPI / MMC', 'both'],
      clock,
      ['radio', '天线接口|Antenna connection', '邮票孔或 IPEX 座|Castellated pad or IPEX connector', 'RF', 'both'],
    ],
    supply,
    ports: [
      ['display', '显示|Display', 'DSI · DPI · QSPI · JDI'],
      ['usb', '数据接口|Data', 'USB 2.0 HS · UART'], audio,
      ['port', '通用接口|General I/O', 'I²C · SPI · CAN · SDIO'],
    ],
    note: 'N16、A128、E4 分别使用 QSPI NOR、QSPI NAND 和 eMMC，均配备 1 MB 启动闪存。|N16, A128 and E4 use QSPI NOR, QSPI NAND and eMMC respectively. All have 1 MB of boot flash.',
  },
]
