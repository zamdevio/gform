# Reliability issue briefs

Issue-ready planning for public roadmap phases in `docs/roadmap.md`.  
These are **not** created as GitHub issues unless someone files them — markdown briefs only.

Each brief follows: problem · evidence · scope · non-goals · implementation · observability · tests · acceptance · docs · security.

---

## 1. Concurrent Google file-picker isolation

**Problem:** Parallel workers attaching files can race on picker iframes / newly created inputs and attach to the wrong control or fail flakily.

**Evidence / symptom:** Intermittent upload failures or wrong-file attaches under `-C` > 1 with `action: file`, especially authenticated Drive-heavy forms. Decide logs show attach attempts without stable chip confirmation.

**Scope:** Per-worker picker/input scoping; readiness checks; stale element detection; no cross-worker DOM targeting.

**Non-goals:** Driving the full My Drive picker UX as a general robot; captcha bypass; raising undocumented concurrency caps.

**Implementation considerations:** Bound work to Playwright contexts already used per child run; prefer detecting inputs created for *this* worker’s click; cleanup dialogs on failure.

**Observability:** Decide tags + screenshots on picker failure; reason codes distinguishing retryable vs assist-required; annotate `--pw-trace` when enabled.

**Test plan:** Owned file-upload form; concurrency 1→N; assert no cross-worker content leakage in manifests.

**Acceptance:** Under controlled fixtures, no wrong-input attaches; failures classified; artifacts complete.

**Docs:** Update `docs/file-uploads.md` + `docs/limitations.md` with residual risks.

**Security / auth:** Only owned forms; never commit session storage; no third-party load tests.

---

## 2. Bounded retry strategy for retryable upload UI failures

**Problem:** Transient picker / chooser failures abort workers that could succeed with a short bounded retry.

**Evidence:** One-off attach failures that succeed on immediate re-run of the same YAML.

**Scope:** Bounded retries with jitter for **classified retryable** upload UI errors only; each attempt recorded.

**Non-goals:** Unbounded loops; retrying hard walls (closed, already-responded, captcha solve); hiding failures from manifests.

**Implementation:** Max attempts config (conservative default); jitter; stop on assist-required / hard reason codes.

**Observability:** Attempt count on manifest / decide log; screenshots per failed attempt when `--trace` or on final fail.

**Tests:** Unit for bound; integration with injected retryable fault; assert no retry on hard codes.

**Acceptance:** Retryable faults recover within bound; non-retryable fail once with clear reason.

**Docs:** Document which failures retry; note that Google throttling is not “fixed” by retries.

**Security:** No amplification against third-party forms; keep auth storage read-only per worker.

---

## 3. Controlled full-concurrency pressure harness

**Problem:** Concurrency and picker bugs are hard to reproduce without a maintainer-owned harness.

**Evidence:** Anecdotal flakes; no checked-in pressure script with artifact bundles.

**Scope:** Maintainer script/fixtures for anonymous, auth, file-upload, mixed forms; concurrency 1..16; local/gdrive/remote; Chrome + Playwright (+ WSL paths where supported).

**Non-goals:** CI that hits public third-party forms; claiming production Google SLAs.

**Implementation:** Script under `maintainer/` or `scripts/`; explicit allowlist of form URLs via env; write artifact bundles + summary JSON.

**Observability:** Success rate, duration, reason histogram, throttling indicators.

**Tests:** Manual/controlled CI job separate from default unit tests.

**Acceptance:** Documented command; reproducible bundles; stable reason classification; refuse to run without owned-form config.

**Docs:** `docs/roadmap.md` Phase 1; contributor notes in maintainer phases.

**Security / auth:** Owned forms only; secrets via local env; never commit `storage.json`.

---

## 4. Batch log aggregation and duplicate suppression

**Problem:** Concurrent batches flood the TTY with identical notices (browser, cache hit, MIME ok × N).

**Evidence:** Live panel / print-and-go repeats the same line per worker.

**Scope:** Human live view aggregation; full raw stream preserved in artifacts / `--debug`; JSON semantics unchanged.

**Non-goals:** Dropping diagnostics; merging different error types by fuzzy string match; changing `-j` envelopes.

**Implementation:** Structured event keys; count identical notices; flush on exit/failure; respect `--no-live` and `--debug`.

**Observability:** Aggregated TTY + complete `run.log` / emit stream.

**Tests:** Unit aggregation; snapshot for concise TTY; JSON contract tests unchanged.

**Acceptance:** Repeated notices summarized; first errors immediate; no lost causal ordering in artifacts; no JSON drift.

**Docs:** `docs/artifacts.md` + `docs/roadmap.md` Phase 4; update agents playbook.

**Security:** Do not log cookies / emails / storage paths in aggregated lines.

---

## 5. Worker cleanup and cancellation reliability

**Problem:** Failure or SIGINT can leave browsers/contexts alive or children without final status.

**Evidence:** Orphaned Chromium after cancel; batch parent missing child terminal states.

**Scope:** Abort propagation; context.close guarantees; cancelled status on manifests; continue-on-error interactions.

**Non-goals:** Changing default SIGINT shell exit policy beyond current honest behavior.

**Implementation:** Centralize worker lifecycle; timeout on close; mark cancelled consistently.

**Observability:** Child `status=cancelled`; parent rollup; no silent hangs.

**Tests:** Cancellation mid-batch; assert no orphan processes in harness; artifact statuses complete.

**Acceptance:** After cancel/fail, workers gone; every child has terminal status + reason when allocated.

**Docs:** `docs/repeat.md` · `docs/artifacts.md`.

**Security:** Ensure auth storage files are not truncated mid-write across workers.

---

## 6. Artifact completeness under partial batch failure

**Problem:** Partial batch failures sometimes omit expected screenshots, content copies, or index rows.

**Evidence:** `run show` missing Content/screenshots on failed children that did allocate dirs.

**Scope:** Guarantees for manifest/config/log presence; best-effort screenshots on fail; index heal paths.

**Non-goals:** Guaranteeing screenshots when the browser already died hard.

**Implementation:** Finish hooks that always write terminal manifest fields; heal index on list.

**Observability:** Explicit gaps logged when a screenshot could not be captured.

**Tests:** Kill worker mid-file-step; assert manifest + reason exist; index lists child.

**Acceptance:** Every started child has inspectable terminal record; parent summary matches children.

**Docs:** `docs/artifacts.md`.

**Security:** Redact secrets from logged paths in docs/examples only (code already should avoid dumping storage).

---

## 7. Concurrency-safe Google Drive content cache

**Problem:** Parallel gdrive/remote resolves may race the content cache (corrupt or cross-read).

**Evidence:** Cache hit notices under load; theoretical TOCTOU on `$GFORM_HOME/cache/files`.

**Scope:** Atomic cache writes; per-key locking or write-temp-rename; shared read safety.

**Non-goals:** Distributed multi-host cache; CDN semantics.

**Implementation:** Review `packages/core/src/content/cache.ts` + drive fetch; add locks/tests.

**Observability:** Cache hit/miss decide logs with sha256 prefixes (already); add lock-wait debug under `-d`.

**Tests:** Parallel resolve of same Drive id; assert identical sha256 and no throw.

**Acceptance:** N workers resolving same source → one coherent cache object; no cross-file leakage.

**Docs:** `docs/file-uploads.md` cache section.

**Security:** Cache stays under `$GFORM_HOME`; do not publish cache contents; auth cookies only in browser storageState.

---

## 8. Public reliability and limitation documentation

**Problem:** Users need a clear split between shipped limits and planned hardening.

**Evidence:** Prior docs emphasized walls but lacked a public roadmap and concurrency/upload honesty.

**Scope:** Keep `docs/limitations.md` + `docs/roadmap.md` accurate as implementation lands; link from README and VitePress.

**Non-goals:** Marketing guarantees; documenting unshipped flags as current.

**Implementation:** Docs-only updates in lockstep with phases 1–5.

**Observability:** n/a (docs).

**Tests:** `pnpm docs:sync:verify` · docs build · link review.

**Acceptance:** Published site states soft/hard walls, upload risks, and planned phases without claiming completion.

**Docs:** This entire brief series; README reliability section.

**Security / auth:** Responsible-use warning preserved; no private form IDs or account emails in examples.
