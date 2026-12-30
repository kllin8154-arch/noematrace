# NoemaTrace

[Live replay](https://noematrace.vercel.app/?lang=en) · [Compare runs](https://noematrace.vercel.app/?lang=en&view=compare) · [Sample JSON](public/examples/ci-tests.json) · [简体中文](README.md)

Replay an AI agent run in your browser. Select a model call or tool request to inspect its input, output, latency and token usage.

[![Timeline focused on step 4, where a successful command ran zero tests](docs/screenshots/timeline-en.jpg)](https://noematrace.vercel.app/?lang=en)

## Why did CI pass with zero tests?

[Open the sample](https://noematrace.vercel.app/?lang=en&example=ci-tests) and inspect three steps on the timeline.

| Step | What to look for |
| --- | --- |
| 04 · Reproduce the CI run | The command returned `exitCode: 0`, yet the test count was zero. |
| 06 · Find test files | Both files ended in `.spec.ts`. The test runner only matched `.test.ts`. |
| 08 · Rerun the test suite | The agent included both suffixes and disabled `passWithNoTests`. All 24 tests ran and passed. |

Use **↑ / ↓** to move between steps and **1–6** to switch views. Try a [tool loop](https://noematrace.vercel.app/?lang=en&example=failed-tool-loop), [cascading errors](https://noematrace.vercel.app/?lang=en&example=error-cascade) or [unused context](https://noematrace.vercel.app/?lang=en&example=context-waste-run).

## Compare runs

[Compare two runs](https://noematrace.vercel.app/?lang=en&view=compare) of the same task. In step 5, the baseline loaded 9,280 extra tokens of unused tool definitions. Swap runs and open **Budget** to inspect that context.

[![Two simulated runs with 19,260 tokens in the baseline and 9,980 in the current run](docs/screenshots/compare-en.jpg)](https://noematrace.vercel.app/?lang=en&view=compare)

All examples are synthetic. The figures illustrate the calculation and do not predict savings. To compare your own traces, import the current run first, then select **Compare → Import baseline**. Each change is the current value minus the baseline. Export a Markdown report to keep the comparison.

## Import a trace

Import one JSON file at a time, up to **5 MiB** and **500 steps**.

- **NoemaTrace 0.1** records step order, parent IDs, tool arguments, usage and context blocks. See the [types](src/types/schema.ts) and a [complete example](public/examples/ci-tests-full.json).
- **OTLP JSON** uses `resourceSpans → scopeSpans → spans`. Split exports with multiple traces by `traceId` before importing. See the [field mapping](src/core/otlp.ts).
- Totals use the fields present in the trace. Missing costs appear as “—”. Budget analysis uses `contextWindow.blocks`. Findings come from [local rules](src/core/analyzers).

Imported traces stay in browser memory. Reload the page or clear the trace to discard them. No account, backend or model API key is required. Review task descriptions and identifiers before sharing a report.

## Run locally

Use Node.js 22.12+ or 24 with npm.

```sh
git clone https://github.com/kllin8154-arch/noematrace.git
cd noematrace
npm ci
npm run dev
```

| Command | Purpose |
| --- | --- |
| `npm test` | Run the Vitest suite |
| `npm run lint` | Run ESLint |
| `npm run build` | Type-check and build the app into `dist/` |
| `npm run preview` | Preview the production build locally |

Vercel deploys this site from `main`. To host your own copy, use the repository root, select the Vite preset, build with `npm run build` and serve `dist`.

[MIT License](LICENSE)
