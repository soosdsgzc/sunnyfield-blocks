<div align="center">

<img src="docs/logo.svg" alt="晴野方块" width="76">

# 晴野方块

**带上绒尾狐，在湖边盖间小屋。换台电脑也能接着盖。**

<img src="docs/stack.svg" width="492" alt="Three.js · Web Worker · IndexedDB · 137 tests"><br>
<sub>项目更新于 2026-12-27 19:55（北京时间）</sub>

**[电脑试玩 ↗](https://soosdsgzc.github.io/qingye/?v=00232cc86f01)** · [工作流程](#工作流程) · [产品复盘](https://github.com/soosdsgzc/soosdsgzc/blob/main/projects/qingye.md)<br>
[技术实现](#技术实现) · [快速开始](#快速开始) · [下载离线版](https://github.com/soosdsgzc/sunnyfield-blocks/releases/download/qingye-20261226/sunnyfield-20261226.html)

</div>

## 操作演示

在电脑上[打开游戏](https://soosdsgzc.github.io/qingye/?v=00232cc86f01)，点「新建世界」，选一只伙伴和「和平探索」。按 **−** 收起右上角的任务，按 **V** 换个视角。离开前，从暂停菜单导出一份世界备份。

[![新建世界，选伙伴与和平探索，收起任务，打开背包，切换视角，然后从暂停菜单找到导出世界备份](docs/demo.gif)](https://soosdsgzc.github.io/qingye/?v=00232cc86f01)

[主菜单](docs/title.png) · [朝露原野](docs/explore.png) · [收起任务](docs/hud.png)<br>
[潜水](docs/dive.png) · [保存与导出](docs/save.png) · [导入结果](docs/import.png)

> [12 月 26 日版](https://github.com/soosdsgzc/sunnyfield-blocks/releases/tag/qingye-20261226) · 单人 3D 沙盒。支持电脑键盘和鼠标，可离线运行。手机版可以阅读介绍，游戏暂未适配触屏操作。

## 工作流程

![在原入口保存后从列表继续。换浏览器或设备前，先导出世界备份，再从新入口的主菜单导入](docs/workflow.svg)

### 两个文件，各自装着什么

| 文件 | 内容 | 什么时候用 |
| --- | --- | --- |
| [游戏 HTML](https://github.com/soosdsgzc/sunnyfield-blocks/releases/download/qingye-20261226/sunnyfield-20261226.html) | 游戏程序、渲染资源和世界生成逻辑 | 无网络时也能打开游戏 |
| `世界备份.json` | 这一个世界的种子、玩家状态、物品和方块改动等 | 换设备、换浏览器，或从网页版转到离线版继续玩 |

按 **Esc → 导出世界备份**，在新入口的主菜单点「导入世界」，选中刚下载的 JSON 文件。游戏会把它加为一个带「导入」标记的副本。打开副本确认物品和建筑都在，再处理旧存档。

<details>
<summary>看实机结果，导入后原世界和副本同时出现在列表里</summary>

![暂停菜单中有保存世界和导出世界备份两个操作](docs/save.png)

![世界列表中有原来的小栗子和新建的小栗子导入副本](docs/import.png)

</details>

## 第一次怎么玩

先站在平地上，给小屋摆出三面墙，留一个门口。退后几步切到第三人称，看门能否正对湖面，再决定屋顶的高度。

| 模式 | 适合做什么 | 第一件可以尝试的事 |
| --- | --- | --- |
| 和平探索 | 认识地形、收集材料 | 带着伙伴找树，跟随任务采集木头 |
| 生存冒险 | 规划消耗和返程 | 看补给与体力，出门前记下回家的方向 |
| 自由创造 | 试建筑比例和造型 | 用无限材料搭屋顶，飞到高处看轮廓 |

### 新版把哪些信息留在画面上

九格物品栏放在左下角。右上角的时间、方向和任务可以边走边看。按 **−** 收起任务后，当前目标仍然可见。按 **+** 或 **=** 展开重新看路线和进度。潜到水下，左上角会多出氧气槽。

![朝露原野的湖边日出，左下角是九格物品栏，右上角保留任务和方向](docs/explore.png)

## 常用操作

| 想做什么 | 操作 |
| --- | --- |
| 移动、环顾、跳跃 | W A S D、移动鼠标、空格 |
| 采集、放置或互动 | 按住左键采集，右键放置或互动 |
| 选物品、看配方 | 滚轮或数字 1–9，E 打开背包 |
| 切换视角 | V，依次切换第一人称、第三人称和正面视角 |
| 查手记、建造图、旅行地图 | J、B、G |
| 收起或展开任务 | − 收起，+ 或 = 展开 |
| 潜水后上浮 | 留意左上角氧气，按住空格上浮 |
| 暂停、保存与导出 | Esc 打开菜单 |

## 技术实现

| 模块 | 代码入口 | 负责什么 |
| --- | --- | --- |
| 输入与游戏循环 | [main.js](src/main.js) · [desktop.js](src/input/desktop.js) | 键鼠、暂停、界面切换、触发保存 |
| 游戏规则 | [game](src/game) | 移动、采集、建造、背包、任务与伙伴行为 |
| 世界生成 | [world.js](src/world/world.js) · [worker.js](src/world/worker.js) | 按玩家位置调度区块，Web Worker 生成地形并计算网格 |
| 画面 | Three.js · [render](src/render) | 显示区块、人物、天气和水面，更新摄像机 |
| 存档 | [store.js](src/save/store.js) · [migrations.js](src/save/migrations.js) | IndexedDB 分区块保存、旧版本迁移与导入校验 |
| 单文件 | [scripts/build.mjs](scripts/build.mjs) | esbuild 将主程序、后台任务和所需资源内嵌到 HTML |

### 放下一个方块，需要重写整个世界吗？

基础地形可以用种子和地形版本重新生成。玩家改动按 **16 × 16** 的水平区块归组。存档时比较各区块的编辑记录，只重写发生变化的部分，并更新世界信息。

在[仓库里的增量保存测试](tests/upgrade.test.js)中，第一次写入 3 个有改动的区块，原样再存一次写入 0 个，只改一处后写入 1 个。这是测试样本的写入数量。区块边界上的修改还会影响相邻区块的画面。

[技术详解与数据流](docs/architecture.md) · [产品复盘](https://github.com/soosdsgzc/soosdsgzc/blob/main/projects/qingye.md)

<details>
<summary>目录结构 · 从游戏循环找到存档</summary>

```text
sunnyfield-blocks/
├── src/
│   ├── main.js                   启动、主循环和存档调度
│   ├── input/                    键鼠映射与按键状态
│   ├── game/                     移动、建造、任务和物品规则
│   ├── world/                    地形、区块和后台计算
│   ├── render/                   Three.js 场景与画面
│   ├── save/                     存档、导入、版本迁移
│   └── ui/                       菜单、背包和任务提示
├── scripts/build.mjs             生成离线 HTML
├── tests/                        自动化测试与历史存档样本
├── docs/                         版本核对与存档实验
└── index.html                    可直接运行的游戏
```

</details>

## 快速开始

**直接玩**　在线试玩，或用支持 WebGL 的桌面浏览器打开离线 HTML。进入世界后点击游戏画面，让鼠标控制视角。无需注册或服务器。

**从源码构建**　建议使用 Node.js 22.13 或更新版本和 npm。

```sh
git clone https://github.com/soosdsgzc/sunnyfield-blocks.git
cd sunnyfield-blocks
npm ci
npm test
npm run build
```

输出 `index.html` 和 `晴野方块.html`，两份内容相同。带走任意一份即可运行游戏，已有世界需要另行导出。

## 测试与验收

本版 [137 项测试](tests) 覆盖地形连续性、建造、任务、伙伴行为、存档往返与旧世界迁移。想先看存档，运行以下命令。

```sh
node --test --test-name-pattern="save roundtrip|every shipped schema|chunk persistence writes" tests/sunnyfield.test.js tests/upgrade.test.js
```

[验证版本和存档](docs/verification.md) · [第三方许可](THIRD_PARTY_LICENSES.txt) · [反馈](https://github.com/soosdsgzc/sunnyfield-blocks/issues) · [个人主页](https://github.com/soosdsgzc)
