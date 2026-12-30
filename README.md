# NoemaTrace

[在线回放](https://noematrace.vercel.app/) · [对比两次运行](https://noematrace.vercel.app/?view=compare) · [示例 JSON](public/examples/ci-tests.json) · [English](README.en.md)

在浏览器里回放 AI Agent 的执行记录。点开一次模型调用或工具请求，查看它收到了什么、返回了什么，以及花了多少时间和 Token。

[![时间线选中第 4 步，测试命令成功退出，实际执行了 0 条用例](docs/screenshots/timeline-zh.jpg)](https://noematrace.vercel.app/)

## 为什么 CI 通过了，却没跑测试？

[打开示例](https://noematrace.vercel.app/?example=ci-tests)，按顺序点开时间线上的三步。

| 步骤 | 看什么 |
| --- | --- |
| 04 · 复现 CI 运行结果 | 命令返回 `exitCode: 0`，但 `tests` 为 0。 |
| 06 · 查找测试文件 | 两个文件都以 `.spec.ts` 结尾，配置只匹配 `.test.ts`。 |
| 08 · 重新运行测试 | 扩大匹配范围并关闭 `passWithNoTests` 后，24 条用例全部通过。 |

用 **↑ / ↓** 逐步查看，用 **1–6** 切换视图。还可以试试[重复调用](https://noematrace.vercel.app/?example=failed-tool-loop)、[连续错误](https://noematrace.vercel.app/?example=error-cascade)和[上下文浪费](https://noematrace.vercel.app/?example=context-waste-run)。

## 对比两次运行

[查看对比](https://noematrace.vercel.app/?view=compare)时，两次执行完成了同一个任务。基准记录在第 5 步额外加载了 9,280 个未使用的工具说明 Token。交换两次运行后，切换到「上下文」可以检查这些内容占了多少空间。

[![同一任务的两条模拟记录，基准为 19,260 Token，当前为 9,980 Token](docs/screenshots/compare-zh.jpg)](https://noematrace.vercel.app/?view=compare)

示例均为模拟数据，数字仅用于演示计算方法。要比较自己的记录，先导入当前 JSON，再到「运行对比」导入基准。差值按当前值减基准值计算。导出 Markdown 报告时会附上对比结果。

## 导入记录

每次导入一个 JSON 文件，最大 **5 MiB**，最多 **500 步**。

- **NoemaTrace 0.1** 支持步骤顺序、父子关系、工具参数、用量和上下文分块。参考[类型定义](src/types/schema.ts)和[完整示例](public/examples/ci-tests-full.json)。
- **OTLP JSON** 支持 `resourceSpans → scopeSpans → spans`。每个文件限一条 Trace，多条记录请先按 `traceId` 拆分。[字段转换](src/core/otlp.ts)
- 费用和用量按记录中提供的字段统计。缺少费用时显示「—」。上下文分析依赖 `contextWindow.blocks`，问题诊断基于[规则](src/core/analyzers)。

文件在浏览器内解析，无需账号、后端或模型密钥。刷新或清空会移除已导入的记录。分享导出的报告前，请检查其中的任务描述和标识信息。

## 本地运行

使用 Node.js 22.12+ 或 24 和 npm。

```sh
git clone https://github.com/kllin8154-arch/noematrace.git
cd noematrace
npm ci
npm run dev
```

| 命令 | 用途 |
| --- | --- |
| `npm test` | 运行 Vitest 测试 |
| `npm run lint` | 检查代码 |
| `npm run build` | TypeScript 检查和 Vite 构建，产物在 `dist/` |
| `npm run preview` | 本地预览生产构建 |

本站由 Vercel 跟踪 `main` 自动部署。自行部署时，将仓库根目录设为 Vite 项目，构建命令为 `npm run build`，输出目录为 `dist`。

[MIT 许可证](LICENSE)
