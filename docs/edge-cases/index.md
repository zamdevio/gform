# Edge cases

Fill and run edge cases we have hit against live Google Forms — what is hardened, what still flakes, and what we will not automate.

This is the operator-facing catalog. Soft/hard wall policy stays in [limitations](../limitations.md). Planned work stays in [roadmap](../roadmap.md).

| Page | What it is |
|---|---|
| [Solved](./solved.md) | Behaviors we detect, retry, or fail with a clear tip |
| [Unsolved](./unsolved.md) | Known gaps, by-design refusals, and fragile areas |

## How to use this

1. **Run failed weirdly?** Check [solved](./solved.md) for the symptom → what gform does now → how to recover.
2. **Still flaking?** Check [unsolved](./unsolved.md) before filing a bug — it may already be tracked here.
3. **Artifacts first:** `gform run view <id>` + the FAILED screenshot usually beat guessing.

## Reliability model (short)

| Layer | Trust |
|---|---|
| Schema / pools / artifacts | Deterministic |
| Google Forms DOM | Can change; headless is stricter than headed |
| Soft walls | Human assist on headed + TTY only |
| CAPTCHA / Drive picker | Assist or honest fail — never bypass |

## Related

- [Limitations](../limitations.md) — soft vs hard walls
- [File uploads](../file-uploads.md) — attach vs assist
- [Commands: run](../commands/run.md) — flags that change behavior (`-H`, `-na`, `-pa`, `--strict`)
