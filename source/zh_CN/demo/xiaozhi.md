# AI 小智语音助手

**工程目标**　小智通过手机的蓝牙网络共享（PAN）连接语音服务。本次测试验证开发板能否联网、听懂问题并通过喇叭连续回答。

**预期结果**　开发板联网后，先问苹果和香蕉是什么，再追问“它们分别是什么颜色？”两次语音回复都应清晰，第二次能分别说出两种水果的颜色。

[返回 Demo 列表](index.md) 选择开发板和固件版本。

## 准备开发板

断电后接好 390 × 450 AMOLED 屏和 FPC 转接线。准备一根 USB 数据线、一台电脑和一部支持蓝牙网络共享的手机。

| 开发板与接线图 | 固件文件名 | 音频连接 |
| --- | --- | --- |
| [SF32LB52-DevKit-LCD](https://docs.sifli.com/projects/xiaozhi/get-started/SF32LB52-DevKit-LCD/)（N16R8） | `sf32lb52-lcd_n16r8.zip` | 将 4 Ω 或 8 Ω 喇叭接到 SPK 接口 |
| [SF32LB52-DevKit-Nano](https://docs.sifli.com/projects/xiaozhi/get-started/SF32LB52-DevKit-Nano/)（52J，R16N16） | `sf32lb52-nano_52j.zip` | 外接 MEMS 麦克风、PAM8302 功放和喇叭 |

## 按版本烧录

**v1.4.0 可直接下载到开发板。** 用 USB 数据线连接开发板，关闭占用串口的程序。

1. 在桌面版 Chrome 或 Edge 中回到 Demo 列表，选择对应板型和 v1.4.0，点击“下载到开发板”。若当前页无法加载 GitHub 上的固件，点击“保存固件包”，再展开“自编译固件烧录”，用“ZIP / 7z”导入完整压缩包。
2. 确认芯片为 `SF32LB52`、Flash 类型为 `NOR`，并且工具按包内的 `sftool_param.json` 列出了 6 个烧录文件。烧录后会自动校验。
3. 点击“选择串口”，选中开发板的串口，再点击“开始烧录”。校验通过后复位开发板。浏览器不支持串口时，可按[桌面版烧录指南](https://docs.sifli.com/projects/xiaozhi/get-started/sftool_gui.html)操作。

**v1.3.5 需要手动烧录。** 点击“保存固件包”并解压。压缩包仅含 5 个 BIN 文件，无法自动导入。按[命令行烧录指南](https://docs.sifli.com/projects/xiaozhi/get-started/sftool_cmd.html)中 **1.3.0 至 1.3.5** 的命令操作，将串口号替换为实际端口。两个版本的烧录地址不同，请勿混用。

## 联网与对话测试

1. 先开启手机的**蓝牙网络共享**，再配对 `sifli-pan`。确认开发板显示已连接。如果手机已配对而开发板仍提示断网，检查网络共享开关后重新连接。
2. **首次激活时**，按对话键（LCD 板为 KEY1），按提示在[小智控制台](https://xiaozhi.me/)中创建或选择智能体，输入设备码绑定开发板。重新上电并确认联网。已激活的设备可跳过此步。
3. 按对话键，问“苹果和香蕉是什么？”听完回答后追问“它们分别是什么颜色？”观察屏幕状态并听取两次回复。

开发板能联网、两次语音回复都清晰，且第二次回复能说出前面两种水果各自的颜色，即为**测试通过**。

[快速入门](https://docs.sifli.com/projects/xiaozhi/get-started/) · [工程源码](https://github.com/78/xiaozhi-sf32) · [版本记录](https://github.com/78/xiaozhi-sf32/releases)
