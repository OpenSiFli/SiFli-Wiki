# SiFli-Wiki

芯片SDK开发文档

## 快速开始

### Linux/macOS 双语构建

当前文档源文件采用两套目录：

- 中文：`source/zh_CN`
- 英文：`source/en`

构建时不要再使用 PO/gettext 的 `-D language=en` 方式，直接运行：

```bash
scripts/build_parallel_docs.sh
```

脚本会生成：

- 中文站点：`build/`
- 英文站点：`build/en/`

### Windows 用户

1. 首次使用 - 设置环境
   - 安装 Python 3.11 或更新版本，双击运行 `setup_env.bat`
   - 等待环境设置完成
   - 环境设置完成后，按需使用下面的入口

2. 启动开发服务器（推荐）
   - 双击运行 `start_dev.bat` 启动开发服务器
   - 浏览器会自动打开 http://localhost:8000
   - 编辑 `source` 目录下的文档文件，保存后自动刷新

3. 使用本地维护工具
   - 双击 [启动Wiki管理.bat](启动Wiki管理.bat) 管理页面链接、Demo 固件和芯片料号。芯片选型编辑需要 Node.js 18 或更新版本。详见[工作台使用说明](AI-Doc/WikiAdmin/使用说明.md)。
   - 双击 [同步英文.bat](同步英文.bat) 检查中英文差异、预览译文或同步中文改动。首次使用请在编辑中文前建立基线。生成新译文需要安装并登录 Codex CLI。详见[英文同步说明](AI-Doc/WikiSync/使用说明.md)。
   - 两个工具都在本机运行。保存后请检查文档改动，私有料号、备份、日志、翻译缓存及同步记录由 Git 忽略。

4. 开发与提交
   - 在个人仓库的 `dev` 分支修改和验证。首次检出可运行 `git fetch origin` 和 `git switch --track origin/dev`，本地已有分支时运行 `git switch dev`。
   - 确认 `origin` 指向自己的 fork，`upstream` 指向 `OpenSiFli/SiFli-Wiki`。双击 `commit_to_github.bat`，核对提交范围和推送地址，按提示提交。脚本只在 `dev` 运行，只推送 `origin/dev`。
   - 验收通过后由维护者将已验收的提交合入个人仓库的 `main`，核对差异后推送 `origin/main`。在 GitHub 上从个人仓库的 `main` 向 `OpenSiFli/SiFli-Wiki:main` 提交 PR。
