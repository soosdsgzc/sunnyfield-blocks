# 晴野方块 · 版本、存档与画面验收

[返回项目](../README.md) · [技术实现](architecture.md) · [12 月 26 日发布文件](https://github.com/soosdsgzc/sunnyfield-blocks/releases/tag/qingye-20261226)

## 是同一个版本吗

本页对应 `qingye-20261226`。根目录的 `index.html` 与本次发布的离线游戏文件内容相同。可见特征包括左下角九格栏、右上角可折叠任务和水下氧气显示。

| 项目 | 该版本的值 |
| --- | --- |
| 大小 | 1,328,700 字节 |
| SHA-256 前 12 位 | `00232cc86f01` |

在仓库根目录运行以下命令，检查完整摘要。以后修改游戏并重新构建，摘要随内容变化。

```sh
node --input-type=module <<'JS'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
const data = readFileSync('index.html')
const sha = createHash('sha256').update(data).digest('hex')
assert.equal(data.length, 1328700)
assert.equal(sha, '00232cc86f01040166084662d763f65b951d65dd378021ea4bb16a3aed552899')
console.log(data.length, sha.slice(0, 12))
JS
```

## 重现 3 → 0 → 1 个区块的变化

```sh
node --input-type=module <<'JS'
import assert from 'node:assert/strict'
import { changedChunks } from './src/save/chunks.js'
const edits = [[1,20,1,11], [18,20,1,12], [-1,20,1,3]]
const first = changedChunks(edits)
const same = changedChunks(edits, first.signatures)
edits[1][3] = 18
const next = changedChunks(edits, first.signatures)
const counts = [first, same, next].map(d => d.changes.length)
assert.deepEqual(counts, [3, 0, 1])
assert.equal(next.changes[0].key, '1,0')
console.log(counts.join(' → '), next.changes[0].key)
JS
```

该实验只统计变化的编辑分组。相机、网格刷新和存储用时需要另测。

## 实机验收

另建一个测试世界，避免用唯一的旧存档做实验。

| 操作 | 检查结果 |
| --- | --- |
| 和平探索进入原野，按 − 再按 = | 任务卡收起和展开，目标保留。[收起后的画面](hud.png) |
| 潜入水下再上浮 | 左上角出现氧气槽，上浮后氧气恢复。[水下画面](dive.png) |
| 打开背包，切换视角，进入暂停菜单 | E、V、Esc 分别触发背包、视角和暂停。[暂停菜单](save.png) |
| 导出世界并从主菜单导入 | 出现带「导入」的副本，原记录保留。[导入后的画面](import.png) |
| 在测试世界放置一处容易识别的方块并记下物品数量 | 保存、重开或导入备份后，对照方块位置和物品数量 |

## 自动化覆盖

运行 `npm test`。本版 137 项通过，以下三组检查适合在改存档前后单独看。

- [基础行为](../tests/sunnyfield.test.js) 将一件耐久度为 23 的物品、一个修改过的方块和装有 17 件物品的箱子序列化，再读回核对。
- [版本升级](../tests/upgrade.test.js) 用旧格式逐版迁移，检查原始对象、地形版本、区块边界和增量写入。
- [故障恢复](../tests/save-fix.test.js) 覆盖损坏记录、应急快照匹配和缺失区块的恢复。
