# AI巡检助手（OpenInspect）产品说明

AI巡检助手是基于 Rust 与 Tauri v2 构建的桌面端运维巡检工具（当前版本 v3.63.0），通过 SSH 连接网络设备、Linux 服务器及数据库执行命令采集状态，并结合大模型分析生成可编辑的 DOCX 巡检报告。应用内嵌 SQLite（bundled），不依赖本地 Office、Python 或 Java 运行环境，macOS Apple Silicon 安装包（DMG）体积为 6.8 MB，Release 可执行文件约 11 MB。

## 界面预览（浅色 / 深色主题）

v3.63.0 起采用无边框自定义标题栏，支持浅色、深色与跟随系统三种外观模式。浅色模式下标题栏、侧边栏、状态栏与内容区全量切换为浅色配色，支持在顶部标题栏右侧、系统设置「外观主题」卡片及底部状态栏右下角三处同步切换。

## 核心功能

- **设备资产管理**：覆盖网络设备（H3C、华为、思科、锐捷、飞塔）、Linux 服务器与常见数据库（MySQL、PostgreSQL、Oracle、SQL Server、达梦、Redis、MongoDB）。保存设备后自动检测连通性与型号、SN、主机名、CPU、内存、内核或数据库版本等静态信息；数据库支持直连及 Docker / Podman / Kubernetes 容器名直连。
- **巡检模板与命令库**：命令库按厂商与类别分组维护，模板编辑器支持从命令库勾选命令、拖拽排序与模板复制；报告模板支持按网络、Linux、数据库分类自定义封面、基本信息字段、表格列与页眉页脚，并提供 A4 预览。
- **批量并发巡检**：按批次勾选多台设备并发执行 SSH 巡检，实时显示进度与单设备状态，支持暂停、停止、重启与失败重试。
- **AI 分析与 DOCX 报告生成**：支持接入 OpenAI 兼容 API 与 DeepSeek，既可逐条命令进行 AI 评判并生成问题汇总，也支持人工评判；基于 Rust `docx-rs` 直接生成 `.docx` 文件，支持单设备报告、批量 ZIP 打包与合并报告导出。
- **运维工具与安全排查**：内置存活扫描（ICMP + 常见端口 TCP 回退）、TCP/UDP 端口扫描、带离线 IP 归属地解析的路由跟踪、WEB 检测、SNMP v2c/v3、Zabbix Agent 探测、配置检查、日志 AI 分析（网络设备 / 安全设备 / Linux）、全端口 Banner 抓取与 CVE/nuclei 漏洞检测，并可在侧边栏切换为 AI 对话模式。

## 技术架构与跨平台支持

| 维度 | 说明 |
|------|------|
| 桌面框架 | Tauri v2（自定义无边框标题栏、单实例文件锁） |
| 前端栈 | React 18 + Vite 6 + TypeScript + TailwindCSS 3 |
| 后端栈 | Rust（`rusqlite`、`ssh2`、`reqwest`、`tokio`、`docx-rs`） |
| 数据存储 | 本地 SQLite（`PRAGMA user_version` 增量迁移） |
| 支持平台 | Windows（`.msi`）、macOS（Apple Silicon / Universal `.dmg`）、Linux（`.deb`） |

## 本地运行与构建

```bash
# 安装前端依赖
npm ci

# 开发模式启动（前端 + 桌面端）
npx tauri dev

# 构建当前平台安装包（macOS 生成 .dmg）
npx tauri build
```
