# 52 Core N4 低功耗测试

52 Core N4（SF32LB52BU56）每秒唤醒一次读取 IO。以下结果来自 2026 年 12 月 16 日采集的 Standby 和 DeepSleep 两份 PPK2 连续录波。

[返回 Demo 列表](index.md) · [57 Core N1 测试文档](core-power.md) · [操作演示](#core52-waveform) · [测试条件](#core52-conditions) · [烧录与测试](#core52-uart) · [实测波形](#traces) · [单次事件](#core52-single-events)

<span id="results"></span>

(core52-results)=
## Standby 与 DeepSleep 实测对比

```{raw} html
<div class="power-summary">
  <table>
    <caption>连续录波 · 固定 10 秒平均电流（µA） <span>3.3 V · 均值已含底电流</span></caption>
    <thead><tr><th scope="col">状态与选区</th><th scope="col">Standby</th><th scope="col">DeepSleep</th></tr></thead>
    <tbody>
      <tr><th scope="row">仅读 IO<span>20–30 s</span></th><td>7.14<span>底电流 2.95</span></td><td>17.13<span>底电流 14.97</span></td></tr>
      <tr><th scope="row">读 IO + 广播<span>70–80 s</span></th><td>16.62<span>底电流 2.73</span></td><td>29.00<span>底电流 14.45</span></td></tr>
      <tr><th scope="row">读 IO + 连接<span>120–130 s</span></th><td>13.87<span>底电流 2.67</span></td><td>26.28<span>底电流 14.80</span></td></tr>
    </tbody>
  </table>
</div>
<div class="power-download">
  <a href="https://downloads.sifli.com/sifli_demo_test/52-core%E4%BD%8E%E5%8A%9F%E8%80%97/52%20Core%20N4%20%E4%BD%8E%E5%8A%9F%E8%80%97%E6%B5%8B%E8%AF%95%E6%8A%A5%E5%91%8A.pdf" download="52 Core N4 低功耗测试报告.pdf">下载功耗测试报告（PDF，7 页）</a>
  <a href="https://downloads.sifli.com/sifli_demo_test/52-core%E4%BD%8E%E5%8A%9F%E8%80%97/52_standby-%E4%B8%8A%E7%94%B5IO-%E5%B9%BF%E6%92%AD-%E8%BF%9E%E6%8E%A5-%E5%B9%BF%E6%92%AD.ppk2" download="52_standby-上电IO-广播-连接-广播.ppk2">Standby 录波 · PPK2 · 14.9 MB</a>
  <a href="https://downloads.sifli.com/sifli_demo_test/52-core%E4%BD%8E%E5%8A%9F%E8%80%97/52_deep-%E4%B8%8A%E7%94%B5IO-%E5%B9%BF%E6%92%AD-%E8%BF%9E%E6%8E%A5.ppk2" download="52_deep-上电IO-广播-连接.ppk2">DeepSleep 录波 · PPK2 · 14.4 MB</a>
</div>
```

三种状态下，Standby 平均电流分别比 DeepSleep 低 **9.99、12.38、12.41 µA**。手机断开后，Standby 在 170–180 s 恢复广播阶段的均值为 **16.72 µA**。

时间从各自录波起点算起。每个窗口的平均电流包含全部 100 万个采样点。下方的底电流取同一窗口内剔除活动脉冲后剩余采样点的均值。差值、电荷和功率均按未舍入的均值计算。[截图选区](#traces)的起止时间不同，读数单独列出。

::::{dropdown} 固定 10 秒窗口的电荷与平均功率
| 状态 | Standby (µC) | DeepSleep (µC) | Standby (µW) | DeepSleep (µW) |
| --- | ---: | ---: | ---: | ---: |
| 仅读 IO | 71.40 | 171.32 | 23.56 | 56.54 |
| 读 IO + 广播 | 166.23 | 290.01 | 54.86 | 95.70 |
| 读 IO + 连接 | 138.71 | 262.76 | 45.77 | 86.71 |

电荷为 10 秒内电流对时间的积分，平均功率按 3.3 V 乘以平均电流估算。
::::

::::{dropdown} 底电流与各项活动对均值的贡献（µA）
| 模式与状态 | 底电流 | 读 IO | 广播 | 连接 | 合计 |
| --- | ---: | ---: | ---: | ---: | ---: |
| Standby · 仅读 IO | 2.95 | 4.19 | — | — | 7.14 |
| Standby · 读 IO + 广播 | 2.73 | 4.14 | 9.75 | — | 16.62 |
| Standby · 读 IO + 连接 | 2.67 | 3.70 | — | 7.50 | 13.87 |
| DeepSleep · 仅读 IO | 14.97 | 2.16 | — | — | 17.13 |
| DeepSleep · 读 IO + 广播 | 14.45 | 2.12 | 12.43 | — | 29.00 |
| DeepSleep · 读 IO + 连接 | 14.80 | 2.19 | — | 9.29 | 26.28 |

超过 300 µA 且间隔不超过 1.5 ms 的采样点归为一组，向前扩展 0.5 ms、向后扩展 1.5 ms。其余采样点的均值估作底电流。按扩展前的脉冲跨度区分读 IO（小于 5 ms）与当前阶段的 BLE 活动。各组电荷扣除同窗底电荷后按类别累加，再除以 10 s。每个窗口含 10 次读 IO，广播和连接窗口另各含 10 组 BLE 活动。分项分别四舍五入，末位可能与合计略有差异。
::::

(core52-waveform)=
## Standby 操作演示

52 Core N4 需要接 **PVDD、VDDIO、AVDD33、VDDSIP 四路供电**，比 [57 Core N1](core-power.md) 多接一路 VDDSIP。烧录前长按 **KEY1** 约 10 秒复位。测试时先观察每秒一次的读 IO 脉冲，再短按 **KEY1** 开启广播，最后用手机连接并断开。

```{raw} html
<div class="demo-recording">
  <video id="demo-video" controls playsinline preload="metadata" width="1600" height="900" poster="../_static/core-power/52-N4-Standby.webp" aria-label="52 Core N4 四路供电、外接串口烧录与 BLE 功耗采集" src="https://downloads.sifli.com/sifli_demo_test/52-core%E4%BD%8E%E5%8A%9F%E8%80%97/52-N4-Standby.mp4">
  </video>
  <div class="demo-chapters">
    <a href="https://downloads.sifli.com/sifli_demo_test/52-core%E4%BD%8E%E5%8A%9F%E8%80%97/52-N4-Standby.mp4#t=0" data-seek="0">00:00 四路供电</a>
    <a href="https://downloads.sifli.com/sifli_demo_test/52-core%E4%BD%8E%E5%8A%9F%E8%80%97/52-N4-Standby.mp4#t=14" data-seek="14">00:14 外接串口</a>
    <a href="https://downloads.sifli.com/sifli_demo_test/52-core%E4%BD%8E%E5%8A%9F%E8%80%97/52-N4-Standby.mp4#t=20" data-seek="20">00:20 PPK2 设置</a>
    <a href="https://downloads.sifli.com/sifli_demo_test/52-core%E4%BD%8E%E5%8A%9F%E8%80%97/52-N4-Standby.mp4#t=25" data-seek="25">00:25 网页选固件</a>
    <a href="https://downloads.sifli.com/sifli_demo_test/52-core%E4%BD%8E%E5%8A%9F%E8%80%97/52-N4-Standby.mp4#t=35" data-seek="35">00:35 KEY1 复位</a>
    <a href="https://downloads.sifli.com/sifli_demo_test/52-core%E4%BD%8E%E5%8A%9F%E8%80%97/52-N4-Standby.mp4#t=45" data-seek="45">00:45 烧录与采集</a>
    <a href="https://downloads.sifli.com/sifli_demo_test/52-core%E4%BD%8E%E5%8A%9F%E8%80%97/52-N4-Standby.mp4#t=61" data-seek="61">01:01 开启广播</a>
    <a href="https://downloads.sifli.com/sifli_demo_test/52-core%E4%BD%8E%E5%8A%9F%E8%80%97/52-N4-Standby.mp4#t=73" data-seek="73">01:13 连接与断开</a>
  </div>
  <p>视频中的网页串口和 BOOT 握手为模拟演示，波形取自 52 Core N4 的 Standby 实测录波。章节时间对应视频进度，表格选区从录波起点算起。 <a href="https://downloads.sifli.com/sifli_demo_test/52-core%E4%BD%8E%E5%8A%9F%E8%80%97/52-N4-Standby.mp4" download="52-N4-Standby.mp4">下载 MP4（1 分 30 秒）</a></p>
</div>
```

(core52-conditions)=
## 测试条件与工具

| 项目 | 设置 |
| --- | --- |
| 开发板 | [SF32LB52-DevKit-Core-3p3 · N4](../board/sf32lb52x/SF32LB52-DevKit-Core-3p3.md) · SF32LB52BU56 |
| 测量设备 | Nordic Power Profiler Kit II (PPK2) · Power Profiler · Source meter · 3.3 V · 100 kSa/s |
| 供电范围 | PVDD、VDDIO、AVDD33、VDDSIP 四路合计。采集时断开板载 Type-C 和外接串口板。 |
| 时钟与唤醒 | HCPU 48 MHz，使用 XT48，关闭外部 32 kHz 晶振。每秒唤醒读一次 IO。 |
| BLE | 发射功率 0 dBm，广播间隔 1 s，目标连接间隔 1 s。实际连接间隔由手机与设备协商。 |

<span id="uart"></span>

(core52-uart)=
## 外接串口烧录与测试

**本 Demo 通过外接 3.3 V 电平的 USB 转串口板烧录。开发板上的 Type-C 接口全程留空。** 电脑分别连接串口板和 PPK2，开发板由 PPK2 供电。网页烧录请使用桌面版 Chrome 或 Edge。

### 1. 断电接线

关闭 PPK2 输出，断开开发板和串口板电源。对照 [N4 测量接线图](https://docs.sifli.com/projects/rpt5202_sf32lb52x-low-power-measurement-report/latest/zh_CN/test_environment/measurement_method.html)，只保留右下角 **LDO5V** 跳线帽。串口接图中标出的芯片侧排针。

| 设备端 | 52 Core N4 端 |
| --- | --- |
| PPK2 VOUT | 一分四，分别接 PVDD、VDDIO、AVDD33、VDDSIP 各组排针的中间针 |
| PPK2 GND | 开发板 GND |
| 串口板 TXD | 开发板 RXD |
| 串口板 RXD | 开发板 TXD |
| 串口板 GND | 开发板 GND，与 PPK2 共地 |

串口板的 VCC 和 5 V、PPK2 的 VIN 均留空。

::::{grid} 1 2 2 2
:gutter: 2

:::{grid-item}
```{image} assets/core52-n4-wiring.webp
:alt: 52 N4 引脚图，标出四路电源的中间针、GND、TXD、RXD、LDO5V 和 KEY1
```

**供电测量点** · 蓝色为两块板共用的三路，绿色为 N4 另接的 VDDSIP。
:::

:::{grid-item}
```{image} assets/core52-n4-rails.webp
:alt: 四根电源线接在四组排针的中间针，右下角保留黄色跳线帽
```

**四路供电实物** · 四根线共用 PPK2 的 3.3 V 输出，按丝印核对位置。
:::
::::

::::{grid} 1 2 2 2
:gutter: 2

:::{grid-item}
```{image} assets/core52-n4-uart.webp
:alt: 烧录时接好外接串口板，开发板 Type-C 留空
```

**烧录时** · 外接串口板只接 TXD、RXD 和 GND。
:::

:::{grid-item}
```{image} assets/core52-n4-measure.webp
:alt: 采集前拆掉串口板接线，保留四路供电和 PPK2 地线
```

**采集时** · 断电后拔掉串口板，保留四路供电和 PPK2 地线。
:::
::::

### 2. 设置 PPK2

用 **USB DATA/POWER** 将 PPK2 接到电脑。在 nRF Connect for Desktop 中打开 Power Profiler，选中 PPK2。选择 **Source meter**，设置 **3300 mV**、**100 kSa/s** 和 **forever**（连续采样）。核对四路供电与共地后，打开 **Enable power output**。

::::{dropdown} 查看 PPK2 接口与软件设置
```{image} assets/ppk2-vout.webp
:alt: 右上角的 USB DATA/POWER 接电脑，左下角 VOUT 和 GND 接开发板
:width: 540px
:align: center
```

```{image} assets/ppk2-settings.webp
:alt: Power Profiler 设为 Source meter、3300 mV、100 kSa/s、持续采样
:width: 250px
:align: center
```
::::

### 3. 选择固件

1. 在 [Demo 列表](index.md) 选择 **52 / 57 Core 低功耗 → SF32LB52-DevKit-Core-3p3 · N4**，按测试模式选择 [Standby 固件](https://downloads.sifli.com/sifli_demo_test/52-core%E4%BD%8E%E5%8A%9F%E8%80%97/52-core_standby.zip) 或 [DeepSleep 固件](https://downloads.sifli.com/sifli_demo_test/52-core%E4%BD%8E%E5%8A%9F%E8%80%97/52-core_deep.zip)。两份固件的 `main.bin` 日期均为 2026-12-16。
2. 确认 **SF32LB52 / NOR**。两个包使用相同的烧录地址，`ftab.bin` 为 `0x10000000`，`bootloader.bin` 为 `0x10008000`，`main.bin` 为 `0x10030000`。

<span id="boot"></span>

(core52-boot)=
### 4. 在网页进入 BOOT 并烧录

**可选 · 用串口面板确认 BOOT。** 外接串口不支持 RTS 复位。以 1000000 波特连接后，勾选 **BOOT** 即开始等待。长按 **KEY1 约 10 秒** 后松开，等三步握手全部通过。取消勾选只能停止等待。若已进入 BOOT，取消勾选后需再用 KEY1 手动复位才能启动程序。切换到烧录页前，先点“断开串口”。

1. **选择串口。** 保持 PPK2 供电，关闭占用该串口的其他程序。在 [Demo 列表](index.md) 选好固件，点击 **下载到开发板**。固件校验通过后，点击 **选择串口**，选中外接串口板的 COM 口。网页使用 1000000 波特率。
2. **进入 BOOT。** 先点击网页的 **进入 BOOT**，再长按开发板左下角 **KEY1 约 10 秒**，复位后松开。网页收到 `SFBL` 后会自动握手。
3. **开始烧录。** 等网页显示 **已进入 BOOT**，保持串口连接和开发板供电。核对 **SF32LB52 / NOR** 和 3 个 BIN 文件，点击 **开始烧录** 并确认。等待写入和校验完成。

::::{dropdown} 网页操作示例（模拟串口握手）
```{image} assets/core52-web-boot.webp
:alt: 52 外接串口已连接，点击进入 BOOT 后长按 KEY1 复位
:align: center
```

```{image} assets/core52-web-flash.webp
:alt: 52 网页显示已进入 BOOT，保持串口连接并点击开始烧录
:align: center
```

::::

只出现 `SFBL` 表示芯片已启动。若未收到成功提示，检查收发线是否交叉、是否共地、端口是否选对，再点击“进入 BOOT”并长按 KEY1 重试。

### 5. 分别测量 Standby 和 DeepSleep

1. **仅读 IO。** 烧录校验后断电，拔掉串口板。先在 Power Profiler 开始记录，再给开发板上电。等启动电流回落，记录至少 10 秒。
2. **读 IO + 广播。** 短按 **KEY1**，用手机 BLE 扫描工具搜索 `SIFLI_PM_RAM_RUN`。保持未连接，记录至少 10 秒。
3. **读 IO + 连接。** 用手机连接，等建连时的密集脉冲结束后再记录至少 10 秒。记录协商后的连接间隔。
4. **断开与保存。** 断开手机连接，可继续记录恢复广播的波形。停止采集，按睡眠模式分别保存 PPK2 文件。更换固件后保持相同的测试条件，重复测量。

(traces)=
## 连续录波与实测波形

在 Power Profiler 打开对应录波，按住 **Shift** 拖选[页首表格](#core52-results)的时间段，读取 **Selection**。下表的切换时间按波形估读。

| 录波阶段 | Standby | DeepSleep |
| --- | ---: | ---: |
| 总时长 | 182.61 s | 159.13 s |
| 开启广播 | 47.90 s | 60.14 s |
| 开始建连 | 91.15 s | 110.40 s |
| 恢复广播 | 160.75 s |  |

Standby 文件为 `52_standby-上电IO-广播-连接-广播.ppk2`。DeepSleep 文件为 `52_deep-上电IO-广播-连接.ppk2`，录波在连接期间结束。

### 截图中的手动选区

表中采用截图右下角 **Selection** 的读数。DeepSleep 连接选区为 **7.003 s**，均值 **25.56 µA**。连续录波 120–130 s 的均值为 **26.28 µA**。

| 模式与状态 | 时长 | 平均电流 | 峰值 | 电荷 |
| --- | ---: | ---: | ---: | ---: |
| Standby · 仅读 IO | 10.00 s | 6.57 µA | 17.46 mA | 65.68 µC |
| Standby · 读 IO + 广播 | 10.00 s | 16.30 µA | 17.68 mA | 163.10 µC |
| Standby · 读 IO + 连接 | 10.00 s | 14.03 µA | 19.77 mA | 140.36 µC |
| DeepSleep · 仅读 IO | 10.01 s | 17.37 µA | 13.50 mA | 173.86 µC |
| DeepSleep · 读 IO + 广播 | 10.00 s | 28.59 µA | 12.96 mA | 286.14 µC |
| DeepSleep · 读 IO + 连接 | 7.003 s | 25.56 µA | 18.01 mA | 179.03 µC |

::::{dropdown} Standby · 三种状态的实测波形
**仅读 IO · 6.57 µA (10.00 s)**

```{image} assets/core52-standby-io10.webp
:alt: Standby · 仅读 IO · 6.57 µA (10.00 s)，峰值 17.46 mA，电荷 65.68 µC
```

**读 IO + 广播 · 16.30 µA (10.00 s)**

```{image} assets/core52-standby-adv10.webp
:alt: Standby · 读 IO + 广播 · 16.30 µA (10.00 s)，峰值 17.68 mA，电荷 163.10 µC
```

**读 IO + 连接 · 14.03 µA (10.00 s)**

```{image} assets/core52-standby-conn10.webp
:alt: Standby · 读 IO + 连接 · 14.03 µA (10.00 s)，峰值 19.77 mA，电荷 140.36 µC
```
::::

::::{dropdown} DeepSleep · 三种状态的实测波形
**仅读 IO · 17.37 µA (10.01 s)**

```{image} assets/core52-deep-io10.webp
:alt: DeepSleep · 仅读 IO · 17.37 µA (10.01 s)，峰值 13.50 mA，电荷 173.86 µC
```

**读 IO + 广播 · 28.59 µA (10.00 s)**

```{image} assets/core52-deep-adv10.webp
:alt: DeepSleep · 读 IO + 广播 · 28.59 µA (10.00 s)，峰值 12.96 mA，电荷 286.14 µC
```

**读 IO + 连接 · 25.56 µA (7.003 s)**

```{image} assets/core52-deep-conn7.webp
:alt: DeepSleep · 读 IO + 连接 · 25.56 µA (7.003 s)，峰值 18.01 mA，电荷 179.03 µC
```
::::

(core52-single-events)=
### 底电流与单次事件

以下均值只对应所列选区时长，电荷包含选区内的底电流。

| 模式与测量项 | 时长 | 平均电流 | 峰值 | 电荷 |
| --- | ---: | ---: | ---: | ---: |
| Standby · 休眠底电流 | 968.5 ms | 2.96 µA | 5.32 µA | 2.87 µC |
| DeepSleep · 休眠底电流 | 979.3 ms | 15.29 µA | 17.76 µA | 14.97 µC |
| Standby · 单次读 IO | 2.860 ms | 1.21 mA | 3.56 mA | 3.46 µC |
| DeepSleep · 单次读 IO | 1.330 ms | 1.65 mA | 11.30 mA | 2.19 µC |
| Standby · 单次广播 | 9.950 ms | 967.29 µA | 5.05 mA | 9.62 µC |
| DeepSleep · 单次广播 | 9.950 ms | 1.17 mA | 8.73 mA | 11.62 µC |
| Standby · 单次连接事件 | 9.060 ms | 879.16 µA | 8.97 mA | 7.97 µC |
| DeepSleep · 单次连接事件 | 9.700 ms | 878.73 µA | 4.22 mA | 8.52 µC |

::::{dropdown} Standby · 底电流与单次事件波形
**休眠底电流 · 2.96 µA (968.5 ms)**

```{image} assets/core52-standby-sleep.webp
:alt: Standby · 休眠底电流 · 2.96 µA (968.5 ms)，峰值 5.32 µA，电荷 2.87 µC
```

**单次读 IO · 1.21 mA (2.860 ms)**

```{image} assets/core52-standby-gpio.webp
:alt: Standby · 单次读 IO · 1.21 mA (2.860 ms)，峰值 3.56 mA，电荷 3.46 µC
```

**单次广播 · 967.29 µA (9.950 ms)**

```{image} assets/core52-standby-adv.webp
:alt: Standby · 单次广播 · 967.29 µA (9.950 ms)，峰值 5.05 mA，电荷 9.62 µC
```

**单次连接事件 · 879.16 µA (9.060 ms)**

```{image} assets/core52-standby-conn-event.webp
:alt: Standby · 单次连接事件 · 879.16 µA (9.060 ms)，峰值 8.97 mA，电荷 7.97 µC
```
::::

::::{dropdown} DeepSleep · 底电流与单次事件波形
**休眠底电流 · 15.29 µA (979.3 ms)**

```{image} assets/core52-deep-sleep.webp
:alt: DeepSleep · 休眠底电流 · 15.29 µA (979.3 ms)，峰值 17.76 µA，电荷 14.97 µC
```

**单次读 IO · 1.65 mA (1.330 ms)**

```{image} assets/core52-deep-gpio.webp
:alt: DeepSleep · 单次读 IO · 1.65 mA (1.330 ms)，峰值 11.30 mA，电荷 2.19 µC
```

**单次广播 · 1.17 mA (9.950 ms)**

```{image} assets/core52-deep-adv.webp
:alt: DeepSleep · 单次广播 · 1.17 mA (9.950 ms)，峰值 8.73 mA，电荷 11.62 µC
```

**单次连接事件 · 878.73 µA (9.700 ms)**

```{image} assets/core52-deep-conn-event.webp
:alt: DeepSleep · 单次连接事件 · 878.73 µA (9.700 ms)，峰值 4.22 mA，电荷 8.52 µC
```
::::

## 历史测试数据

::::{dropdown} 查看早期 52 N4 报告与波形
早期汇总表和两份独立报告使用了不同的选区。下表仅供查阅历史结果。

| 来源 | 模式 | 读 IO + 广播 | 读 IO + 连接 |
| --- | --- | ---: | ---: |
| 52vs57standby · 10 s | Standby | 15.54 µA | 13.90 µA |
| 52vs57standby · 10 s | DeepSleep | 24.70 µA | 23.40 µA |
| 独立报告 | Standby | 12.77 µA (9.014 s) | 12.20 µA (8.992 s) |
| 独立报告 | DeepSleep | 22.44 µA (9.005 s) | 21.12 µA (8.996 s) |

:::{dropdown} Standby 实测波形
**读 IO + 广播**

```{image} assets/core52-standby-1.webp
:alt: standby · 读 IO + 广播
```

**读 IO + 连接**

```{image} assets/core52-standby-2.webp
:alt: standby · 读 IO + 连接
```

**一个读 IO 周期**

```{image} assets/core52-standby-3.webp
:alt: standby · 一个读 IO 周期
```

**单次读 IO**

```{image} assets/core52-standby-4.webp
:alt: standby · 单次读 IO
```

**休眠平坦区**

```{image} assets/core52-standby-5.webp
:alt: standby · 休眠平坦区
```

**单次广播**

```{image} assets/core52-standby-6.webp
:alt: standby · 单次广播
```

**单次连接事件**

```{image} assets/core52-standby-7.webp
:alt: standby · 单次连接事件
```
:::

:::{dropdown} DeepSleep 实测波形
**读 IO + 广播**

```{image} assets/core52-deepsleep-1.webp
:alt: deepsleep · 读 IO + 广播
```

**读 IO + 连接**

```{image} assets/core52-deepsleep-2.webp
:alt: deepsleep · 读 IO + 连接
```

**单次读 IO**

```{image} assets/core52-deepsleep-3.webp
:alt: deepsleep · 单次读 IO
```

**休眠平坦区**

```{image} assets/core52-deepsleep-4.webp
:alt: deepsleep · 休眠平坦区
```

**单次广播**

```{image} assets/core52-deepsleep-5.webp
:alt: deepsleep · 单次广播
```

**单次连接事件**

```{image} assets/core52-deepsleep-6.webp
:alt: deepsleep · 单次连接事件
```
:::
::::
