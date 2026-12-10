# 软硬件工具汇总
[Impeller]: https://downloads.sifli.com/tools/Impeller/Impeller_latest.7z
[GraphicsTool]: https://downloads.sifli.com/tools/GraphicsTool/GraphicsTool_latest.7z
[Sifli_EQ]: https://downloads.sifli.com/tools/SiFli_EQ/SiFli_EQ_latest.7z
[Sifli_Trace]: https://downloads.sifli.com/tools/SiFli_Trace/SiFli_Trace_latest.7z
[Sifli_RfTool]: https://downloads.sifli.com/tools/SiFli_RfTool/SiFli_RfTool_latest.7z
[AssertDump]: https://downloads.sifli.com/tools/AssertDump/AssertDump_latest.7z
[BurnDriverEx]: https://downloads.sifli.com/tools/BurnDriverEx/BurnDriverEx_latest.7z
[FsrwTool]: https://downloads.sifli.com/tools/FsrwTool/FsrwTool_latest.7z
[ImgStamp]: https://downloads.sifli.com/tools/ImgStamp/ImgStamp_latest.7z
[LightWork]: https://downloads.sifli.com/tools/LightWork/LightWork_latest.7z
[UsartServer]: https://downloads.sifli.com/tools/UsartServer/UsartServer_latest.7z

```{important}

思澈科技提供了一系列的软硬件工具，用于方案开发、调试、测试等环节。这些工具包括烧录工具、图形转换工具、存储调试工具、屏幕模组调试等。

```

```{seealso}

[打开 SiFli Web 工具](https://wiki.sifli.com/tools/sftool/index.html)

```

:::{list-table} 常用工具列表
:widths: 15 30 25
:header-rows: 1
*   - **名称**
    - **功能描述**
    - **下载链接**
*   - Impeller
    - 产线烧录校准工具
    - [Impeller工具包][Impeller]
*   - BurnDriverEx
    - 烧录驱动扩展（IO 控制外部 Flash 供电）
    - [BurnDriverEx工具包][BurnDriverEx]
*   - Sifli_Trace
    - Trace抓取工具
    - [Sifli_Trace工具包][Sifli_Trace]
*   - Sifli_EQ
    - 音频EQ调试工具
    - [Sifli_EQ工具包][Sifli_EQ]
*   - Sifli_RfTool
    - BT/BLE射频测试工具
    - [Sifli_RfTool工具包][Sifli_RfTool]
*   - Sifli_UartServer
    - UART DEBUG转jlink接口工具(56x/52x平台调试)
    - 集成在上方Sifli_Trace工具中发布
*   - GraphicsTool
    - 图片/视频转换工具，用于生成思澈平台图形显示素材
    - [GraphicsTool工具包][GraphicsTool]
*   - ImgStamp
    - 图片标记/水印工具
    - [ImgStamp工具包][ImgStamp]
*   - LightWork
    - 寄存器读写工具
    - [LightWork工具包][LightWork]
*   - FsrwTool
    - 文件系统读写工具
    - [FsrwTool工具包][FsrwTool]
*   - AssertDump
    - 死机现场内存导出工具（52x/56x 串口 dump，配合 Trace32 解析）
    - [AssertDump工具包][AssertDump]
*   - Ozone
    - Segger公司的在线调试工具 [[使用方法](../faq/tools/ozone.md/)]
    - [Ozone - The J-Link Debugger Windows 64-bit Installer](https://www.segger.cn/downloads/jlink/#Ozone)
*   - Trace32
    - Lauterbach公司的离线调试工具 [[使用方法](../faq/tools/trace32.md/)]
    - [Simulator for ARM/CORTEX/XSCALE
  simarm.zip](https://repo.lauterbach.com/download_demo.html)
:::





<!-- 墨水屏波形转换工具相关内容暂全部隐藏（2026-12-05），恢复展示时按以下四处加回：
     1) seealso 链接：[打开墨水屏波形转换工具（网页版）](https://wiki.sifli.com/_static/epd-waveform/index.html)
     2) 常用工具列表行：* - SFW 波形转换工具 / 墨水屏（E-Paper）厂商波形 → SiFli 标准 bin（提供网页版，无需下载） / [WaveformTool工具包](https://downloads.sifli.com/tools/WaveformTool/WaveformTool_latest.7z)
     3) 下方 toctree 条目：墨水屏波形转换工具
     4) conf.py 的 exclude_patterns 中删除 'tools/墨水屏波形转换工具.md' 这一项
     注：表格行不能用 HTML 注释包裹（会破坏 list-table 解析），故直接移除、在此留底。 -->

```{toctree}
:hidden:

烧录工具
图形转换工具
存储调试工具
屏幕模组调试
SFTool
bin2bmp工具
```
