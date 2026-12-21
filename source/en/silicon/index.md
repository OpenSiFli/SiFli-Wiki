# SiFli Selection Guide

Use the <a href="../_static/芯片选型对比.html?lang=en">Chip Selection and Comparison Tool</a> to filter **40 SF32LB parts** by family, supply, Bluetooth version, interface counts and memory. Compare differences and export your results as CSV.

## Choosing a chip

1. **Select the power supply.** SF32LB57x takes a Li-ion battery and SF32LB57X uses a regulated 3.3 V supply. The 52 family also distinguishes between x and X. SF32LB52D uses a 1.8 V system supply.
2. **Check the interfaces.** The [chip model guide](芯片型号指南.md) lists I²C, I²S, Bluetooth and USB capabilities. For external audio devices, decide which side supplies the clocks.
3. **Confirm the full part number.** Compare packages and in-package memory, then verify pin assignments and ordering information in the [product documentation index](../docs/product-index.rst). Check availability separately for parts marked “Wiki supplement”.

See the [module model guide](模组型号指南.md) for modules with integrated components such as antennas and memory.

```{toctree}
:hidden:

芯片型号指南
模组型号指南
```
