# IQUNIX MG Studio (MG65 / MG75 / MG96 & Pro)

[![License: MIT](https://img.shields.io/badge/License-MIT-996152.svg)](./LICENSE)

一款专为 **IQUNIX MG 全系列（MG65 / MG65 Pro / MG75 / MG75 Pro / MG96 / MG96 Pro）** 打造的开源本地原生桌面驱动与配置工具，支持 **macOS (Apple Silicon & Intel)** 与 **Windows** 双平台，基于 **Electron + React + TypeScript + `node-hid`** 构建，采用温润米白 **Material 3** 与莫兰迪同色系克制视觉设计。

无需打开浏览器、无需每次手动加载厂家 JSON 定义文件，通过 USB Raw HID 直连键盘即可完成改键、滚轮自定义、实时灯效预览与调节、宏录制、本地多套方案管理以及按前台应用自动切换配置。

---

## 支持型号一览

| 型号 | 配列与按键数 | 右侧三段式模块 (滚轮 / X四键 / 接收器盒) | 编码器 ID | 原厂自定义键 |
| :--- | :--- | :---: | :---: | :---: |
| **MG65** | 65%（63 键） | 无 | — | 13 个 (`0x7F00–0x7F0C`) |
| **MG65 Pro** | 65%（67 键） | 有 | `e0` | 13 个 (`0x7F00–0x7F0C`) |
| **MG75** | 75%（80 键，含独立 F 区） | 无 | — | 12 个 (`0x7F00–0x7F0B`) |
| **MG75 Pro** | 75%（84 键，含独立 F 区） | 有 | `e0` | 12 个 (`0x7F00–0x7F0B`) |
| **MG96** | 96%（96 键，含完整小键盘） | 无 | — | 12 个 (`0x7F00–0x7F0B`) |
| **MG96 Pro** | 96%（100 键，含完整小键盘） | 有 | `e1` | 12 个 (`0x7F00–0x7F0B`) |

> 插入键盘后自动按 USB 设备名识别 MG65 / MG75 / MG96 系列，并可在顶部栏随时一键切换标准版 / Pro 版或离线预览全部 6 款型号。

---

## 核心特性

- **即插即连，免浏览器与 JSON 导入**：内置 MG65 键位矩阵与 VIA v11 协议通信层，自动监听 USB 热插拔重连。
- **1:1 实机键盘建模**：还原 65% 乳白球形键帽、右上角玫瑰铜 `X` 艺术键帽，以及右侧三段式模块（上下滚动音量滚轮、立体 `X` 型四向按键、底部 2.4G 接收器收纳盒）。
- **4 层完整改键与滚轮映射**：
  - 完整汉化 13 个原厂自定义键码（2.4G、蓝牙 1–3、USB、锁 Win、Win/Mac 切换、查电量、Logo 灯效/换色等，位于 `0x7F00–0x7F0C`）。
  - 内置单键组合快捷键构造器（`Ctrl / Shift / Alt / Win + 任意键`）与原始 16-bit QMK 键码直写。
- **60fps 逐键实时灯效渲染**：仅在灯效页面启用光学漫射画布，实时动态模拟 19 种内置 RGB 灯效（亮度 0–9、速率 0–4、HSV 色相/饱和度），并支持点击屏幕按键或敲击实体键盘实时触发交互型灯效（踏雪无痕、一石激浪、激光射线、触发炫彩）。
- **可视化宏录制器**：支持 16 槽位 / 512 字节 EEPROM 容量监控、实时按键录制（含可选延迟）、ASCII 文本与快捷组合键插入。
- **本地无限配置方案 & 前台应用自动切换**：
  - 首次连接自动保存出厂配置备份，随时一键安全还原。
  - 支持无限套本地 Profile 保存、一键刷入、JSON 导入/导出。
  - 支持后台监听 Windows 当前活动窗口，切换至指定软件/游戏时自动应用对应灯效与键位方案，并支持系统托盘快捷切换。
- **实时按键与轴体测试器**：支持系统按键事件与底层硬件矩阵直读双模式。

---

## 硬件与协议说明

| 项目 | 参数 |
| :--- | :--- |
| 目标设备 | IQUNIX MG65（USB 有线模式） |
| USB VID / PID | `0x320F` / `0x5055` |
| Raw HID 接口 | Usage Page `0xFF60` · Usage `0x0061`（32 字节报文） |
| 通信协议 | VIA Protocol v11 (`0x000B`) |
| 矩阵与容量 | `8 × 16` 矩阵 · 4 层键位 · 1 路编码器 · 16 宏槽位（512 字节） · RGB Channel 3 |

> **提示**：请使用 USB 数据线连接键盘并切至有线模式（默认 `Fn + T`）。本地配置与出厂备份保存在系统用户数据目录 `%APPDATA%\iqunix-mg65-studio\mg65-studio-store.json`。

---

## 快速开始

### 环境要求
- Node.js `>= 20`
- pnpm `>= 10`（或 npm）
- **macOS (Apple Silicon `arm64` / Intel `x64`)** 或 **Windows 10 / 11 `x64`**（`node-hid` 内置全平台 N-API 预编译二进制，无需额外安装 Python 或 C++ 编译工具）

### 安装与运行
```bash
# 1. 安装依赖
pnpm install

# 2. 本地编译并启动桌面端
pnpm start

# 3. 热重载开发模式
pnpm dev

# 4. 打包 Windows 单文件绿色版 .exe
pnpm package

# 5. 打包 macOS Apple Silicon + Intel 安装包 (.dmg / .zip，需在 macOS 下运行)
pnpm package:mac
```

### macOS 使用说明
- 直接从 [GitHub Releases](https://github.com/xiruizhang675-cloud/iqunix-mg65-studio/releases) 下载对应芯片架构的 `.dmg`（Apple Silicon 选 `arm64`，Intel 选 `x64`），拖入「应用程序」即可。
- 因开源社区版未进行 Apple 付费公证签名，如首次打开提示「无法验证开发者」或「已损坏」，在终端运行一次即可解除隔离属性：
  ```bash
  xattr -cr "/Applications/MG65 Studio.app"
  ```
- 本地配置与出厂备份保存在 `~/Library/Application Support/iqunix-mg65-studio/mg65-studio-store.json`（Windows 为 `%APPDATA%\iqunix-mg65-studio\mg65-studio-store.json`）。

> 如在中国大陆网络环境下下载 Electron 或打包组件较慢，可在执行安装或打包前临时配置镜像环境变量：
> ```powershell
> $env:ELECTRON_MIRROR='https://npmmirror.com/mirrors/electron/'
> $env:ELECTRON_BUILDER_BINARIES_MIRROR='https://npmmirror.com/mirrors/electron-builder-binaries/'
> ```

---

## 项目结构

```text
mg65-driver/
├── shared/                 # 前后端共享类型、MG65 物理布局、QMK/VIA v11 键码表与宏编解码器
├── electron/               # Electron 主进程：VIA HID 通信、本地持久化、托盘、前景窗口监听
├── src/                    # React + Vite 前端：Material 3 主题、1:1 键盘画布与 60fps 灯效引擎
├── build/                  # 应用图标资源（icon.ico / icon.png）
└── package.json
```

---

## 免责声明

本项目为社区个人发起的独立开源软件，与 **IQUNIX** 官方无任何隶属、授权或合作关系。文中提及的品牌及型号名称均归其各自商标权利人所有。软件通过标准公开的 VIA Raw HID 协议与键盘通信，不对键盘固件本身进行刷写修改；在写入键位或宏前程序会自动备份您当前的出厂配置，但使用本软件所产生的一切风险仍由使用者自行承担。

---

## 开源协议

本项目基于 [MIT License](./LICENSE) 开源，欢迎自由使用、修改、分发或适配到其他 VIA 协议键盘。
