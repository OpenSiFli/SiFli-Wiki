# 57 Core N1 低功耗测试

在 57 Core N1 上每秒唤醒一次读取 GPIO，对比 Standby 和 DeepSleep 在仅读 IO、BLE 广播和手机连接三种状态下的电流。[查看 52 Core N4 测试文档](core-power-52.md)

[返回 Demo 列表](index.md) · [测试波形](#review) · [单次事件](#single-events) · [外接串口烧录](#uart) · [操作视频](#waveform) · [测试流程](#procedure)

(results)=
## Standby 与 DeepSleep 实测对比

```{raw} html
<div class="power-summary">
  <table>
    <caption>连续录波 · 固定 10 秒平均电流（µA） <span>3.3 V · 均值已含底电流</span></caption>
    <thead><tr><th scope="col">状态与选区</th><th scope="col">Standby</th><th scope="col">DeepSleep</th></tr></thead>
    <tbody>
      <tr><th scope="row">仅读 IO<span>20–30 s</span></th><td>12.28<span>底电流 4.25</span></td><td>23.89<span>底电流 21.01</span></td></tr>
      <tr><th scope="row">读 IO + 广播<span>50–60 s</span></th><td>22.81<span>底电流 3.88</span></td><td>36.14<span>底电流 20.28</span></td></tr>
      <tr><th scope="row">读 IO + 连接<span>100–110 s</span></th><td>20.59<span>底电流 3.78</span></td><td>32.92<span>底电流 19.85</span></td></tr>
    </tbody>
  </table>
</div>
<div class="power-download">
  <a href="https://downloads.sifli.com/sifli_demo_test/57-core%E4%BD%8E%E5%8A%9F%E8%80%97/57%20Core%20N1%20%E4%BD%8E%E5%8A%9F%E8%80%97%E6%B5%8B%E8%AF%95%E6%8A%A5%E5%91%8A.pdf" download="57 Core N1 低功耗测试报告.pdf">下载功耗测试报告（PDF，9 页）</a>
  <a href="https://downloads.sifli.com/sifli_demo_test/57-core%E4%BD%8E%E5%8A%9F%E8%80%97/57_standby-%E4%B8%8A%E7%94%B5IO-%E5%B9%BF%E6%92%AD-%E8%BF%9E%E6%8E%A5.ppk2" download="57-N1-Standby.ppk2">Standby 录波 · PPK2 · 10.8 MB</a>
  <a href="https://downloads.sifli.com/sifli_demo_test/57-core%E4%BD%8E%E5%8A%9F%E8%80%97/57_deep-%E4%B8%8A%E7%94%B5IO-%E5%B9%BF%E6%92%AD-%E8%BF%9E%E6%8E%A5.ppk2" download="57-N1-DeepSleep.ppk2">DeepSleep 录波 · PPK2 · 12.0 MB</a>
</div>
```

上表以各自录波的起点为 0 秒。每个窗口的平均电流包含全部 100 万个采样点。下方的底电流取同一窗口内剔除活动脉冲后剩余采样点的均值。按未舍入的均值计算，Standby 在三种状态下分别比 DeepSleep 低 **11.61、13.33、12.33 µA**。

**DeepSleep 读 IO + 广播**的[手动选区](#power-screenshots)为 **34.27 µA**（10.00 s）。上表的 36.14 µA 取自连续录波的 50–60 s。

::::{dropdown} 连续录波固定选区的电荷与平均功率
| 状态 | Standby (µC) | DeepSleep (µC) | Standby (µW) | DeepSleep (µW) |
| --- | ---: | ---: | ---: | ---: |
| 仅读 IO | 122.83 | 238.93 | 40.53 | 78.85 |
| 读 IO + 广播 | 228.07 | 361.39 | 75.26 | 119.26 |
| 读 IO + 连接 | 205.87 | 329.20 | 67.94 | 108.64 |

电荷为选区电流对时间的积分。平均功率按平均电流乘以 3.3 V 估算。测量范围为 PVDD、VDDIO、AVDD33 三路合计，详见[测试条件](#conditions)。
::::

(waveform)=
## Standby 操作演示

57 Core N1 由 PPK2 同时为 **PVDD、VDDIO、AVDD33 三路供电**。烧录前在网页点击 **进入 BOOT**，再长按左下角 **KEY1** 约 10 秒复位。测量时先观察每秒一次的读 IO 脉冲，再短按右下角 **KEY2** 开启广播，最后用手机连接。

```{raw} html
<div class="demo-recording">
  <video id="demo-video" controls playsinline preload="metadata" width="1600" height="900" poster="../_static/core-power/standby.webp?v=4" aria-label="57 Core N1 三路供电、外接串口网页烧录与 BLE 功耗采集" src="https://downloads.sifli.com/sifli_demo_test/57-core%E4%BD%8E%E5%8A%9F%E8%80%97/57-N1-Standby-WebBOOT.mp4">
  </video>
  <div class="demo-chapters">
    <a href="https://downloads.sifli.com/sifli_demo_test/57-core%E4%BD%8E%E5%8A%9F%E8%80%97/57-N1-Standby-WebBOOT.mp4#t=0" data-seek="0">00:00 三路供电</a>
    <a href="https://downloads.sifli.com/sifli_demo_test/57-core%E4%BD%8E%E5%8A%9F%E8%80%97/57-N1-Standby-WebBOOT.mp4#t=14" data-seek="14">00:14 外接串口</a>
    <a href="https://downloads.sifli.com/sifli_demo_test/57-core%E4%BD%8E%E5%8A%9F%E8%80%97/57-N1-Standby-WebBOOT.mp4#t=20" data-seek="20">00:20 PPK2 设置</a>
    <a href="https://downloads.sifli.com/sifli_demo_test/57-core%E4%BD%8E%E5%8A%9F%E8%80%97/57-N1-Standby-WebBOOT.mp4#t=25" data-seek="25">00:25 网页选固件</a>
    <a href="https://downloads.sifli.com/sifli_demo_test/57-core%E4%BD%8E%E5%8A%9F%E8%80%97/57-N1-Standby-WebBOOT.mp4#t=35" data-seek="35">00:35 KEY1 复位</a>
    <a href="https://downloads.sifli.com/sifli_demo_test/57-core%E4%BD%8E%E5%8A%9F%E8%80%97/57-N1-Standby-WebBOOT.mp4#t=45" data-seek="45">00:45 烧录与采集</a>
    <a href="https://downloads.sifli.com/sifli_demo_test/57-core%E4%BD%8E%E5%8A%9F%E8%80%97/57-N1-Standby-WebBOOT.mp4#t=61" data-seek="61">01:01 开启广播</a>
    <a href="https://downloads.sifli.com/sifli_demo_test/57-core%E4%BD%8E%E5%8A%9F%E8%80%97/57-N1-Standby-WebBOOT.mp4#t=73" data-seek="73">01:13 手机连接</a>
  </div>
  <p>视频中的网页串口和 BOOT 握手为模拟演示，波形取自 57 Core N1 的 Standby 实测录波。章节时间对应视频进度，表格选区从录波起点算起。 <a href="https://downloads.sifli.com/sifli_demo_test/57-core%E4%BD%8E%E5%8A%9F%E8%80%97/57-N1-Standby-WebBOOT.mp4" download="57-N1-Standby-WebBOOT.mp4">下载 MP4（1 分 30 秒）</a></p>
</div>
```

(conditions)=
## 测试条件与工具

| 项目 | 本次配置 |
| --- | --- |
| 开发板 | [SF32LB57-DevKit-Core-3p3 N1](../board/sf32lb57x/SF32LB57-DevKit-Core-3p3.md)，SF32LB57ZUN3N6，1 MB NOR |
| 固件 | Standby（2026-12-14）和 DeepSleep（2026-12-16），日期取自包内 `main.bin`。关闭外部低速晶振，每秒唤醒读一次 IO |
| 烧录 | 3.3 V 逻辑电平的 USB 转 UART 串口板、杜邦线、桌面版 Chrome 或 Edge |
| 供电与采样 | Nordic Power Profiler Kit II（PPK2）和 nRF Connect for Desktop 的 Power Profiler。Source meter，3300 mV，100 kSa/s，连续采样 |
| 测量范围 | PPK2 同时供电给 PVDD、VDDIO、AVDD33。开发板 Type-C 悬空，正式采集时已断开外接串口 |
| BLE | 用手机 BLE 扫描工具搜索 `SIFLI_PM_RAM_RUN`。广播间隔设为 1 s，连接间隔以手机与设备的协商结果为准 |

测试方案指定 HCPU 48 MHz、BLE 发射功率 0 dBm、目标连接间隔 1000 ms。PPK2 记录电流和时间，无法单独确认这些运行参数。复测时请一并保存固件版本和实际协商参数。

(uart)=
## 外接串口烧录

**本 Demo 使用外接串口板烧录。开发板上的 Type-C 接口全程留空。** 电脑分别连接外接串口板和 PPK2。串口板传输数据，PPK2 给开发板供电。

### 1. 断电接线

先关闭 PPK2 输出，断开开发板和串口板的电源。按图取下跳线帽，保留右下角黄色 **LDO5V** 跳线帽。左下方 TXD、RXD 接图中圈出的芯片侧排针，断开与板载 CH343 的短接。

| 设备端 | 57 Core N1 端 |
| --- | --- |
| PPK2 VOUT | 分接至 PVDD、VDDIO、AVDD33 三个测量点 |
| PPK2 GND | 开发板 GND |
| 外接串口板 TXD | 开发板 RXD（USART1_RXD，PA18） |
| 外接串口板 RXD | 开发板 TXD（USART1_TXD，PA19） |
| 外接串口板 GND | 开发板 GND，与 PPK2 共地 |

串口板只接 TXD、RXD、GND，VCC 和 5 V 留空。PPK2 使用 **VOUT** 输出，VIN 留空。先核对板上丝印和测量点，再开启 3.3 V 输出。

::::{grid} 2
:gutter: 2

:::{grid-item}
```{image} assets/core57-power.png
:alt: 57 N1 接线图，红圈为 MCU 侧 TXD 和 RXD，右下角保留 LDO5V 跳线帽
```

**烧录接线图** · 红圈标出外接串口位置。
:::

:::{grid-item}
```{image} assets/core57-links.webp
:alt: 57 Core N1 实物，三根红线连接供电测量点，黄色跳线帽保留，串口排针空置
```

**采集时的实物** · 串口已拔下，保留供电线和地线。
:::
::::

```{image} assets/core57-uart.webp
:alt: 烧录前的 57 Core N1 与外接串口板，板载 Type-C 未接线
:width: 335px
:align: center
```

**烧录前接线实物** · 按丝印核对 TXD、RXD 和 GND，线色仅供参考。

### 2. 设置 PPK2

将 PPK2 的 **USB DATA/POWER** 接到电脑，打开 Power Profiler 并选中 PPK2。选 **Source meter**，电压设为 **3300 mV**，采样率调至 **100,000 samples per second**，采样时长选 **forever**。核对接线后打开 **Enable power output**。

::::{dropdown} 对照 PPK2 接口与软件设置
```{image} assets/ppk2-vout.webp
:alt: PPK2 正面，右上是 USB DATA/POWER，左下是 VOUT 和 GND
:width: 540px
:align: center
```

```{image} assets/ppk2-settings.webp
:alt: Power Profiler 设置为 Source meter、3300 mV、100 kSa/s 和连续采集
:width: 250px
:align: center
```
::::

### 3. 选择 57 Core N1 固件

在 [Demo 列表](index.md) 选择 **52 / 57 Core 低功耗 → SF32LB57-DevKit-Core-3p3 · N1**，再按测试模式选择固件。复现视频中的操作时，选择 **Standby**。

| 测试模式 | 固件包 | 构建日期 |
| --- | --- | --- |
| Standby | [57-core_standby.zip](https://downloads.sifli.com/sifli_demo_test/57-core%E4%BD%8E%E5%8A%9F%E8%80%97/57-core_standby.zip) | 2026-12-14 |
| DeepSleep | [57-core_deep.zip](https://downloads.sifli.com/sifli_demo_test/57-core%E4%BD%8E%E5%8A%9F%E8%80%97/57-core_deep.zip) | 2026-12-16 |

如已下载完整 ZIP，可在“自编译固件烧录”中导入。确认芯片和存储类型为 **SF32LB57 / NOR**。

| 烧录文件 | 起始地址 |
| --- | --- |
| `ftab/ftab.bin` | `0x12000000` |
| `bootloader/bootloader.bin` | `0x12010000` |
| `main.bin` | `0x12020000` |

(boot)=
### 4. 在网页进入 BOOT 并烧录

**可选 · 用串口面板确认 BOOT。** 外接串口不支持 RTS 复位。以 1000000 波特连接后，勾选 **BOOT** 即开始等待。长按 **KEY1 约 10 秒** 后松开，等三步握手全部通过。取消勾选只能停止等待。若已进入 BOOT，取消勾选后需再用 KEY1 手动复位才能启动程序。切换到烧录页前，先点“断开串口”。

1. **选择串口。** 保持 PPK2 供电，关闭占用该串口的其他程序。在 [Demo 列表](index.md) 选好固件，点击 **下载到开发板**。固件校验通过后，点击 **选择串口**，选中外接串口板的 COM 口。网页使用 1000000 波特率。
2. **进入 BOOT。** 先点击网页的 **进入 BOOT**，再长按开发板左下角 **KEY1 约 10 秒**，复位后松开。网页收到 `SFBL` 后会自动握手。
3. **开始烧录。** 等网页显示 **已进入 BOOT**，保持串口连接和开发板供电。核对 **SF32LB57 / NOR** 和 3 个 BIN 文件，点击 **开始烧录** 并确认。等待写入和校验完成。

::::{dropdown} 网页操作示例（模拟串口握手）
```{image} assets/core57-web-boot.webp
:alt: 57 外接串口已连接，点击进入 BOOT 后长按 KEY1 复位
:align: center
```

```{image} assets/core57-web-flash.webp
:alt: 57 网页显示已进入 BOOT，保持串口连接并点击开始烧录
:align: center
```

::::

只出现 `SFBL` 表示芯片已启动。若未收到成功提示，检查收发线是否交叉、是否共地、端口是否选对，再点击“进入 BOOT”并长按 KEY1 重试。

**校验完成后**，关闭 PPK2 输出，拔下串口板的 TXD、RXD 和 GND。只保留测量用的供电和地线。

(procedure)=
## 连续采集三种工作状态

两种固件各采集一次，保持接线、供电和手机设置一致。分别保存 Standby 和 DeepSleep 录波，避免覆盖。

1. **上电，仅读 IO。** 在 Power Profiler 点击 **Start**，再打开 PPK2 输出。设备默认关闭广播，手机暂时搜不到设备。等启动电流回落，记录至少 10 秒约每秒出现一次的读 IO 脉冲。
2. **短按 KEY2，开启广播。** 轻按右下角 KEY2（PA33），用手机扫描到 `SIFLI_PM_RAM_RUN` 后保持未连接。等切换脉冲结束，继续记录至少 10 秒。此时能看到读 IO 和广播两组周期性活动。
3. **手机连接。** 连接设备，等待建连时的密集脉冲结束，再记录至少 10 秒。连接期间广播自动停止，按 KEY2 无效。点击 **Stop → Save / Export** 保存完整的 `.ppk2` 文件。
4. **复查按键行为。** 手机断开后广播恢复。未连接时再短按 KEY2 可关闭广播。断电重启也会回到仅读 IO 的状态。

::::{dropdown} 测量前检查板上接线和按键位置
```{image} assets/core57-measure.webp
:alt: 采集时开发板 Type-C 和串口均已断开，KEY2 位于右下角
:width: 345px
:align: center
```
::::

(review)=
## 连续录波与实测截图

在 Power Profiler 打开对应模式的 PPK2 文件。以文件起点为 0 秒，按住 **Shift** 并拖选[页首表格](#results)中的时间段，在 **Selection** 中查看 **Average、Time 和 Charge**。

| 波形特征 | Standby | DeepSleep |
| --- | ---: | ---: |
| 录波总时长 | 127.45 s | 125.77 s |
| 上电 | 5.78 s | 2.19 s |
| 开启广播 | 38.40 s | 35.11 s |
| 开始建连 | 77.80 s | 77.34 s |

时间由波形估读。两份录波在 100–110 s 均包含 10 次读 IO、10 次连接和 4 次约 2.2 秒间隔的额外活动。原报告将这类活动标为 BLE 信道分类。波形可用于核对周期，具体功能以固件记录为准。

::::{dropdown} 同一窗口中的分项平均电流（µA）
以下数值由连续录波估算。每列活动电流均扣除同窗底电流并按 10 秒折算，横线表示该窗口没有相应事件。

| 模式与状态 | 底电流 | 读 IO | 广播 | 连接 | 约 2.2 s 活动 |
| --- | ---: | ---: | ---: | ---: | ---: |
| Standby · 仅读 IO | 4.25 | 8.03 | — | — | — |
| Standby · 读 IO + 广播 | 3.88 | 8.15 | 10.78 | — | — |
| Standby · 读 IO + 连接 | 3.78 | 8.07 | — | 7.22 | 1.51 |
| DeepSleep · 仅读 IO | 21.01 | 2.88 | — | — | — |
| DeepSleep · 读 IO + 广播 | 20.28 | 2.91 | 12.95 | — | — |
| DeepSleep · 读 IO + 连接 | 19.85 | 2.87 | — | 8.36 | 1.83 |

相邻超过 300 µA 的采样点相隔不超过 1.5 ms 时划为一组，前后分别扩展 0.5 和 1.5 ms。其余点均值作底电流。按脉冲宽度和周期归类，每类扣除底电荷后的总电荷除以 10 s 得到分项平均电流。四舍五入后各项之和可能与总均值相差 0.01 µA。
::::

(power-screenshots)=
### 10 秒全窗与手动选区

下表保留原始截图读数。**Window** 汇总屏幕显示的整个 10 秒，**Selection** 仅统计手动框选部分。截图未标明所有选区的绝对起点，和连续录波固定选区的读数可能不同。

| 模式 | 状态 | 全窗均值 | 选区均值与时长 |
| --- | --- | ---: | ---: |
| Standby | 仅读 IO | 12.02 µA |  |
| Standby | 读 IO + 广播 | 22.49 µA | 22.53 µA (10.00 s) |
| Standby | 读 IO + 连接 | 20.08 µA | 20.07 µA (10.01 s) |
| DeepSleep | 仅读 IO | 23.21 µA | 23.26 µA (9.001 s) |
| DeepSleep | 读 IO + 广播 | 34.26 µA | **34.27 µA** (10.00 s) |
| DeepSleep | 读 IO + 连接 | 32.25 µA | 32.35 µA (9.000 s) |

DeepSleep 读 IO + 广播的 10.00 s 选区包含周期性读 IO 和广播脉冲。选区峰值为 **13.35 mA**，电荷为 **342.74 µC**。同图全窗电荷为 342.63 µC。

::::{dropdown} Standby 的三张全窗截图
**仅读 IO · 12.02 µA (10 s)**

```{image} assets/core57-io10.webp
:alt: 仅读 IO · 12.02 µA (10 s)
```

**读 IO + 广播 · 22.49 µA (10 s)**

```{image} assets/core57-adv10.webp
:alt: 读 IO + 广播 · 22.49 µA (10 s)
```

**读 IO + 连接 · 20.08 µA (10 s)**

```{image} assets/core57-conn10.webp
:alt: 读 IO + 连接 · 20.08 µA (10 s)
```
::::

::::{dropdown} DeepSleep 的三张全窗截图
**仅读 IO · 23.21 µA (10 s)**

```{image} assets/core57-deep-io10.webp
:alt: 仅读 IO · 23.21 µA (10 s)
```

**读 IO + 广播 · 选区 34.27 µA · 全窗 34.26 µA（10.00 s）**

```{image} assets/core57-deep-adv10.webp
:alt: DeepSleep 读 IO + 广播，10.00 s 选区平均电流 34.27 µA，峰值 13.35 mA，电荷 342.74 µC
```

**读 IO + 连接 · 32.25 µA (10 s)**

```{image} assets/core57-deep-conn10.webp
:alt: 读 IO + 连接 · 32.25 µA (10 s)
```
::::

(single-events)=
### 底电流与单次事件

表中为截图 **Selection** 的原始读数，电荷含选区内的底电流。一次事件的平均电流仅对应表中所列时长。

**Standby**

| 选区 | 时长 | 平均电流 | 峰值电流 | 电荷 |
| --- | ---: | ---: | ---: | ---: |
| 休眠平坦区 | 976.2 ms | 4.21 µA | 6.77 µA | 4.11 µC |
| 单次读 IO | 4.500 ms | 1.72 mA | 4.94 mA | 7.76 µC |
| 广播期间读 IO | 4.120 ms | 1.99 mA | 15.52 mA | 8.19 µC |
| 单次广播 | 9.320 ms | 1.24 mA | 6.59 mA | 11.56 µC |
| 单次连接事件 | 7.220 ms | 889.58 µA | 6.54 mA | 6.42 µC |

::::{dropdown} Standby 底电流和单次事件波形
**休眠平坦区 · 976.2 ms · 4.21 µA**

```{image} assets/core57-sleep.webp
:alt: 休眠平坦区 · 976.2 ms · 4.21 µA
```

**单次读 IO · 4.500 ms · 1.72 mA**

```{image} assets/core57-gpio.webp
:alt: 单次读 IO · 4.500 ms · 1.72 mA
```

**广播期间读 IO · 4.120 ms · 1.99 mA**

```{image} assets/core57-adv-io.webp
:alt: 广播期间读 IO · 4.120 ms · 1.99 mA
```

**单次广播 · 9.320 ms · 1.24 mA**

```{image} assets/core57-adv.webp
:alt: 单次广播 · 9.320 ms · 1.24 mA
```

**单次连接事件 · 7.220 ms · 889.58 µA**

```{image} assets/core57-conn-event.webp
:alt: 单次连接事件 · 7.220 ms · 889.58 µA
```
::::

**DeepSleep**

| 选区 | 时长 | 平均电流 | 峰值电流 | 电荷 |
| --- | ---: | ---: | ---: | ---: |
| 休眠平坦区 | 936.7 ms | 20.64 µA | 23.24 µA | 19.34 µC |
| 单次读 IO | 1.370 ms | 1.92 mA | 8.80 mA | 2.63 µC |
| 单次广播 | 8.900 ms | 1.46 mA | 11.53 mA | 12.99 µC |
| 单次连接事件 | 7.030 ms | 1.21 mA | 17.98 mA | 8.52 µC |
| BLE 信道分类 | 6.650 ms | 689.20 µA | 11.41 mA | 4.58 µC |

前三项来自本次 DeepSleep 测试截图，连接和信道分类来自 DeepSleep 分项报告。

::::{dropdown} DeepSleep 底电流和单次事件波形
**休眠平坦区 · 936.7 ms · 20.64 µA**

```{image} assets/core57-deep-sleep.webp
:alt: 休眠平坦区 · 936.7 ms · 20.64 µA
```

**单次读 IO · 1.370 ms · 1.92 mA**

```{image} assets/core57-deep-gpio.webp
:alt: 单次读 IO · 1.370 ms · 1.92 mA
```

**单次广播 · 8.900 ms · 1.46 mA**

```{image} assets/core57-deep-adv.webp
:alt: 单次广播 · 8.900 ms · 1.46 mA
```

**单次连接事件 · 7.030 ms · 1.21 mA**

```{image} assets/core57-deep-conn-event.webp
:alt: 单次连接事件 · 7.030 ms · 1.21 mA
```

**BLE 信道分类 · 6.650 ms · 689.20 µA**

```{image} assets/core57-deep-channel.webp
:alt: BLE 信道分类 · 6.650 ms · 689.20 µA
```
::::

### DeepSleep 组合电流与分项估算

约 1 秒的选区覆盖读 IO 和 BLE 活动。6 秒选区来自分项报告，均为含底电流的实测值。

| 选区 | 时长 | 平均电流 | 峰值电流 | 电荷 |
| --- | ---: | ---: | ---: | ---: |
| 读 IO + 广播 | 1.005 s | 35.96 µA | 13.24 mA | 36.14 µC |
| 读 IO + 连接 | 1.001 s | 34.28 µA | 13.09 mA | 34.34 µC |
| 读 IO + 广播 | 6.000 s | 33.92 µA | 12.65 mA | 203.56 µC |
| 读 IO + 连接 | 6.000 s | 34.66 µA | 19.02 mA | 207.96 µC |

::::{dropdown} 读 IO 加广播、连接的 1 秒和 6 秒选区
**读 IO + 广播 · 1.005 s · 35.96 µA**

```{image} assets/core57-deep-adv-period.webp
:alt: 读 IO + 广播 · 1.005 s · 35.96 µA
```

**读 IO + 连接 · 1.001 s · 34.28 µA**

```{image} assets/core57-deep-conn-period.webp
:alt: 读 IO + 连接 · 1.001 s · 34.28 µA
```

**读 IO + 广播 · 6.000 s · 33.92 µA**

```{image} assets/core57-deep-adv6.webp
:alt: 读 IO + 广播 · 6.000 s · 33.92 µA
```

**读 IO + 连接 · 6.000 s · 34.66 µA**

```{image} assets/core57-deep-conn6.webp
:alt: 读 IO + 连接 · 6.000 s · 34.66 µA
```
::::

::::{dropdown} 原汇总与扣底复算（µA）
分项报告使用 21.84 µA 的底电流。每次事件的净增量按 **（选区电荷 − 底电流 × 选区时长）÷ 事件周期** 估算。截图中的电荷仅显示两位小数，复算结果为近似值。

| 分项或组合 | 原汇总 | 扣除重复底电荷后 |
| --- | ---: | ---: |
| 底电流 | 21.84 | 21.84 |
| 读 IO，周期 1 s | 2.46 | 2.43 |
| 广播，周期 1 s | 10.59 | 10.44 |
| 连接，周期 1 s | 8.50 | 8.37 |
| BLE 信道分类，周期 2.2 s | 2.08 | 2.02 |
| 读 IO + 广播（含底） | 34.89 | 34.71 |
| 读 IO + 连接 + 信道分类（含底） | 34.88 | 34.65 |

组合电流按底电流加上未舍入的分项净增量计算。此处的单次读 IO、底电流和广播来自以下选区，单次连接和信道分类见上方 DeepSleep 波形。

**单次读 IO · 1.390 ms · 1.77 mA**

```{image} assets/core57-deep-gpio-ref.webp
:alt: 单次读 IO · 1.390 ms · 1.77 mA
```

**休眠平坦区 · 915.5 ms · 21.84 µA**

```{image} assets/core57-deep-sleep-ref.webp
:alt: 休眠平坦区 · 915.5 ms · 21.84 µA
```

**单次广播 · 8.210 ms · 1.29 mA**

```{image} assets/core57-deep-adv-ref.webp
:alt: 单次广播 · 8.210 ms · 1.29 mA
```
::::
