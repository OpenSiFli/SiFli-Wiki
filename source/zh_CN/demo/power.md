# 52 平台功耗测试

**工程目标**　在同一块 [SF32LB52-DevKit-Core-3p3](../board/sf32lb52x/SF32LB52-DevKit-Core-3p3.md) R16N16 上，测量[蓝牙广播、连接和扫描](#bluetooth-test)时的电流，观察[处理器负载、关机和唤醒](#processor-test)时的电流变化。

**预期结果**　释放 PA24 后，BLE 广播间隔从 200 ms 调到 500 ms 时，电流峰的间距随之增大。运行 CoreMark 时电流升高，任务结束后回到空闲水平。

[返回 Demo 列表](index.md) · [完整测试报告](https://docs.sifli.com/projects/rpt5202_sf32lb52x-low-power-measurement-report/latest/zh_CN/brief_introduction.html)

## 将官方固件下载到开发板

1. 在 [Demo 列表](index.md) 选择“52 平台功耗测试”，核对板型为 **Core-3p3 R16N16（SF32LB52JUD6）**。**2026-06-25** 的官方固件包包含 `ble_config` 命令，未启用 CoreMark。只测处理器时，先[检查板上固件支持的命令](#processor-test)。
2. 用 USB 数据线连接开发板，在桌面版 Chrome 或 Edge 中点击“下载到开发板”。等待当前页加载并校验官方固件，核对板型和烧录文件。
3. 点击“选择串口”，选中开发板的串口，再点击“开始烧录”。写入期间保持供电。校验完成后复位开发板，按下文接线测试。

若要留存固件或在线加载失败，点击“保存固件包”。稍后可展开“自编译固件烧录”，用“ZIP / 7z”导入保存的 7z 文件。

(build-firmware)=
## 从源码编译或导入本地固件

1. 选择“SDK 源码版本”，点击“查看源码”可打开该版本的 `example/pm` 目录。在本地 [SiFli-SDK 环境](https://docs.sifli.com/projects/sdk/latest/sf32lb52x/quickstart/get-started.html)中切换到同一版本。测蓝牙时进入 `example/pm/bt/project/hcpu`，测处理器时进入 `example/pm/coremark/project/hcpu`。
2. 确认芯片丝印为 **SF32LB52JUD6**，运行 `scons --board=sf32lb52-core_n16r16 -j8`。蓝牙工程编译 HCPU 时会自动打包 LCPU 镜像。
3. 用 USB 数据线连接开发板。回到 Demo 列表，展开“自编译固件烧录”，点击“编译目录”，选中刚生成的 `build_sf32lb52-core_n16r16_hcpu`。已有带烧录配置的压缩包时，可用“ZIP / 7z”导入。
4. 确认芯片为 `SF32LB52`、存储类型为 `NOR`，核对文件和地址后选择串口并开始烧录。若目录中没有可识别的配置，在 Windows 下运行该目录内的 `uart_download.bat`。烧录校验完成后释放串口。

详细步骤见[蓝牙工程编译](https://docs.sifli.com/projects/rpt5202_sf32lb52x-low-power-measurement-report/latest/zh_CN/ble/download.html)和[处理器工程编译](https://docs.sifli.com/projects/rpt5202_sf32lb52x-low-power-measurement-report/latest/zh_CN/coremark/download.html)。

## 连接测量仪器

```{warning}
R16N16 和 N4 的供电引脚不同。先断电，按 [R16N16 接线图](https://docs.sifli.com/projects/rpt5202_sf32lb52x-low-power-measurement-report/latest/zh_CN/test_environment/measurement_method.html)调整跳线，用测量仪器向图中标出的引脚提供 3.3 V。保留 LDO5V 跳线帽，TXD、RXD 接外部串口板。
```

点击右下角“串口终端”，连接 HCPU 控制台。波特率设为 `1000000`，行尾选 CRLF。通过板载 USB 调试时，使用枚举出的第二个串口。记录板型、固件版本、供电电压和测试参数，便于复测。

(bluetooth-test)=
## 蓝牙功耗测试

1. 将 PA24 拉低，复位后在控制台配置参数。首次使用或重写文件系统后，按[设备初始化说明](https://docs.sifli.com/projects/rpt5202_sf32lb52x-low-power-measurement-report/latest/zh_CN/ble/init.html)配置蓝牙地址并复位。初始化会重置蓝牙配置。
2. **测 BLE 广播**时，先按[广播测试步骤](https://docs.sifli.com/projects/rpt5202_sf32lb52x-low-power-measurement-report/latest/zh_CN/ble/adv.html)关闭经典蓝牙扫描。分别发送 `ble_config adv 200` 和 `ble_config adv 500`，每次设置后将 PA24 悬空或拉高，采集 10 秒电流。再次发命令前将 PA24 拉低。
3. **测 BLE 连接**时，先用手机连接设备，再发送 `ble_config conn 100`。释放 PA24，记录实际连接间隔和平均电流。测经典蓝牙时用 `diss adv_stop` 停止 BLE 广播，再按 [Scan](https://docs.sifli.com/projects/rpt5202_sf32lb52x-low-power-measurement-report/latest/zh_CN/bt/scan.html) 或 [Sniff](https://docs.sifli.com/projects/rpt5202_sf32lb52x-low-power-measurement-report/latest/zh_CN/bt/sniff.html) 步骤测试。

**预期现象**为释放 PA24 后电流下降，控制台暂停响应。广播间隔从 200 ms 调到 500 ms 后，相邻广播电流峰之间的间隔也应随之变长。对照[蓝牙测量结果](https://docs.sifli.com/projects/rpt5202_sf32lb52x-low-power-measurement-report/latest/zh_CN/ble/result.html)时，应保持供电和射频条件一致。

(processor-test)=
## 处理器功耗测试

1. 在 HCPU 串口终端发送 `help`，检查是否有所需命令（`run_coremark`、`run_while_loop` 或 `shutdown`）。命令可用时直接测试。若缺少所需命令，先断开串口，再[编译并烧录 SDK 的 CoreMark 工程](#build-firmware)。复位后重新连接串口并核对命令。
2. 记录空闲电流，测量时不要持续拉低 PA24。发送 `run_coremark 192`，记录运行期间的平均电流。等待任务结束，再用 `run_coremark 168` 重测，比较两个频点的结果。
3. 发送 `run_while_loop 48` 可测循环负载。需要验证定时唤醒时，发送 `shutdown 10`，观察关机电流和约 10 秒后的启动日志。

**预期现象**为 CoreMark 运行时电流升高，结束后回到空闲水平。定时唤醒后应重新出现启动日志。可参考[电流波形](https://docs.sifli.com/projects/rpt5202_sf32lb52x-low-power-measurement-report/latest/zh_CN/coremark/coremark.html)和[测量结果汇总](https://docs.sifli.com/projects/rpt5202_sf32lb52x-low-power-measurement-report/latest/zh_CN/coremark/result.html)。
