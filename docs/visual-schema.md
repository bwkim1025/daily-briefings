# Content visual blocks · version 1

Both applications use the exact same dependency-free `assets/content-visuals.js` and CSS. A fenced block whose language is exactly `visual` contains one JSON object. Everything else is ordinary Markdown. These figures accompany the explanation; they do not replace it. See [the authoring guide](VISUAL-AUTHORING.md) for source verification and selection.

The renderer calls no model or external service. It uses fixed HTML/SVG templates with escaped text; arbitrary HTML, SVG, image URLs, JavaScript, chart code, callbacks and styling fields are unsupported. Unknown types/fields, malformed JSON, inconsistent values and unsupported versions fall back to escaped source data. An unclosed fence is never rendered as a figure. A missing renderer also falls back safely.

## Common fields (all required)

- `version`: integer `1`.
- `type`: `research-design`, `event-bars`, `comparison-bars`, `effect-ci`, `paper-glance`, `key-figures`, `timeline`, or one of the one-picture types below (`decision-brief`, `before-after`, `decision-flow`, `trial-summary`).
- `title`: nonempty text, at most 160 characters.
- `description`: source-grounded explanation and caveat, at most 600 characters. Explain what the reader should notice without inventing a conclusion.
- `topic`: compact search hint, at most 100 characters. It is not evidence.
- `source`: exactly `{label, url, asOf, locator}`. Label ≤160 characters; HTTP(S) URL ≤2,000 with no credentials/whitespace/control characters; `asOf` is the real verification date in `YYYY-MM-DD`; locator ≤240 characters identifies the source section/table/abstract. A URL/date is attribution, not proof the data have been verified.

Blocks are capped at 12,000 UTF-8 bytes. Unknown keys are rejected at every object level. Numbers must be JSON numbers, finite and bounded to an absolute value of 1,000,000,000. Missing values are never guessed or converted to zero. Text values are plain text, not nested Markdown. Preserve the source's reported precision.

## Research design

Additional fields:

- `population`: `{label, detail, n?}`.
- `allocation`: source's design/allocation wording, ≤180 characters. Do not label observational groups randomized.
- `arms`: 2–4 `{label, detail, n?}` objects.
- `followUp`: explicit duration/process, ≤180 characters.
- `outcome`: source's measured endpoint, ≤240 characters.

Node labels ≤100 characters; details ≤240. Optional `n` is a positive integer. Omit it if unreported; never infer counts. When population and all group counts are supplied, group counts must sum to the supplied population count. This is a population-to-group design diagram, not a clinical decision algorithm, CONSORT diagram, or free-form causal graph. Do not omit exclusions/crossover if doing so would misrepresent the source; choose prose/table instead.

## Observed event bars

Additional fields:

- `measure` (≤180 characters), `timeframe` (≤160), `unit` exactly `%`.
- `rows`: 2–6 `{label, value, events, denominator}` objects.

Labels ≤100. `value` is the **reported observed percentage**, 0–100. Events are a nonnegative integer; denominator is a positive integer; events cannot exceed denominator. Values must be consistent with the event counts within the reported percentage's rounding precision. The renderer displays the reported value, not a recomputed estimate. The axis is always 0–100%. Denominators are outcome-analysis people, which can differ from randomized group counts. This patient-event template does not support adjusted rates, person-time incidence or nonhuman counts; use another representation instead.

## Generic numeric comparisons

Additional fields:

- `measure` (≤180 characters), `timeframe` (≤160), `unit` (≤40).
- `rows`: 2–6 `{label, value}` objects, labels ≤100 characters.

Use source-backed measurements with the same definition, units and time basis. Values may be positive, negative, or zero. The shared linear axis always includes zero, with the baseline shown; it is not a percent-truncated chart. An all-zero dataset uses a 0–1 display axis and draws no positive bars. Axis bounds are layout choices, never invented observations. Clinical patient-event comparisons belong in `event-bars` so counts/denominators remain explicit. Do not compare prices/currencies/time windows with mismatched definitions. No automatic conversion or normalization is performed.

## Effect estimate and confidence interval

Additional fields:

- `metric`: `difference` or `ratio`.
- `measure` (≤180), `comparison` (≤180; explicitly name group order), `basis`: `adjusted` or `unadjusted`.
- `unit`: explicit absolute units for differences (e.g. `%p`, `mmHg`); exactly `ratio` for ratios. `%` is rejected for differences: percentage-point differences must be labeled `%p`.
- `estimate`: reported point estimate.
- `interval`: exactly `{low, high, level}` with the reported confidence interval and confidence level (e.g. `95`). `low ≤ estimate ≤ high`; confidence level >0 and <100.
- Optional `pValue`: the exact numeric reported P value, 0–1. If only an inequality is reported, preserve it in prose and omit this field; do not invent a numeric bound as the exact value.
- Optional `lowerLabel`, `upperLabel`: ≤120 characters each; supply both or neither. Use source-supported direction labels; smaller numbers are not automatically beneficial.

Difference plots use a linear scale and null **0**. Ratio plots use a logarithmic scale and null **1**; estimate and both interval endpoints must be strictly positive. The null is always in the display domain, with a labeled explanatory note. Negative differences are valid. Never substitute event-rate subtraction for a reported adjusted difference, relative risk, odds ratio or hazard ratio. Do not mix risk, odds and hazard labels. This type specifically requires a reported CI; when there is none, retain the estimate in prose/table or an appropriate comparison without a fabricated interval.

The renderer reminds readers that an interval containing the null does not establish equivalence. Its checks establish structural consistency, not statistical validity, clinical applicability, causation, or source authenticity.

## Paper at a glance (`paper-glance`)

One card per medical paper: design badge, PICO cells with n, follow-up/registration chips, key effect rows (mini forest plot when a CI is reported) and the authors' conclusion. Additional fields:

- `design`: `{kind, label, registration?}`. `kind` is one of `rct`, `cluster-rct`, `crossover-rct`, `nonrandomized-trial`, `single-arm`, `cohort`, `case-control`, `cross-sectional`, `meta-analysis`, `systematic-review`, `narrative-review`, `diagnostic`, `mendelian-randomization`, `target-trial`, `registry`, `modeling`, `qualitative`, `other`. Never label an observational study as a trial. `label` ≤80 (source wording, e.g. "다기관 공개 비열등성 RCT"); `registration` ≤60 (e.g. NCT number).
- Optional `setting` ≤200 (country, data source, period).
- `population`, `exposure` (intervention/exposure/index test), optional `comparator`: `{label ≤160, detail? ≤240, n?}`. Group `n` may not exceed population `n`; omit unreported counts.
- `outcome` ≤240 (primary first); optional `followUp` ≤160.
- `effects`: 0–6 rows (leave empty rather than invent numbers when none are reported, e.g. reviews): `{label ≤100, kind, measure ≤24, estimate, interval?, unit?, basis?, primary?, note? ≤100}`.
  - `kind: "ratio"` (HR/OR/RR…): positive, no `unit`; all ratio rows share one log axis with null 1.
  - `kind: "difference"`: requires an absolute `unit` (`%p`, `mg/g`, `점` …; never `%`/`ratio`); rows share a linear axis per unit with null 0.
  - `kind: "value"` (rates, AUC, means): printed without a plot; put the comparator value in `note`.
  - `interval` is `{low, high, level}` exactly as reported; omit if unreported (shown as an open point with "CI 미보고"). `basis` is `adjusted`/`unadjusted` only when the source states it. Mark the primary endpoint with `primary: true`.
- `conclusion` ≤320: the authors' stated conclusion, paraphrased without strengthening it. Optional `caveats`: up to 3 items ≤140.

Use only numbers printed in the paper/abstract; do not derive new effect measures. Place it as the first block under `#### 어떤 연구`; it supersedes a `research-design` block for the same paper.

## Verified SODa-BIC example

The source-verified example is installed additively in Study's 2026-10-06 briefing. Allocation counts are 245/255. MAKE30 outcome denominators are 244/254, with 98/100 events and reported 40.2%/39.4%. The separately reported adjusted difference is +1.2 percentage points (95% CI −7.1 to +9.4, P=0.78). These are distinct quantities.

[Primary paper: NEJM DOI 10.1056/NEJMoa2600526](https://www.nejm.org/doi/full/10.1056/NEJMoa2600526). Source extraction was verified 2026-10-09; adding the visual does not update the original article's publication date or author.

## Local development contract

CommonJS: `require('./assets/content-visuals.js')`; browser: `window.ContentVisuals`. Public API: `validate(object)` returns `{ok, errors}`; `renderJSON(string)` returns safe figure/fallback HTML; `fallback(string)` returns escaped text; `MAX_BYTES` and `TYPES` are exported. No dependency installation is required. The Markdown integrations own fence closure and missing-engine fallback. Changing the schema requires matching changes/tests in both copies. Asset query versions and each application's scoped service-worker version must be updated together for a reviewed release.

## Key figures (`key-figures`)

모바일에서 한눈에 볼 큰 숫자 2~6개. 추가 필드: `timeframe`(≤160), `items`: `{label(≤60), value(≤24, 단위 포함 글자), note?(≤80), tone?: up|down|neutral}`.
값은 원문 숫자를 그대로 옮긴 글자이며 계산·환산하지 않는다. 등락 색(tone)은 오르면 up, 내리면 down.

## Timeline (`timeline`)

날짜가 정해진 일정·경과 2~8단계. 추가 필드: `steps`: `{when(≤24), label(≤100), detail?(≤160), state?: done|today|next}`.
추적 중인 사안의 다음 일정, 경기 일정, 발표 일정에 쓴다.

## One-picture figures (added 2026-12-03)

Four types that put one story on one figure. Every text field is short on purpose: each line must fit on one row at phone width (about 22 Korean characters), so nothing wraps mid-phrase. Where a field is a `lines` array, each entry is one printed line.

### `decision-brief` — what was decided, with the key number

- `items`: 2–5 `{label ≤28, lines: 1–2 strings ≤36, figure?: {value ≤12, label ≤14}}`.
- `shift` (optional): `{label ≤60, before: {label ≤14, value 0–100}, after: {label ≤14, value 0–100}}` — one percentage that moves.
- `steps` (optional): 2–5 `{when ≤10, label ≤24, state?: done|today|next}`.
- Layout: when every line is about 14 characters or fewer (and the label 11 or fewer), the figure tile sits beside the text; longer lines keep the stacked layout.

### `before-after` — the same item before and after

- `changes`: 1–5 `{label ≤32, before ≤12, after ≤12, delta? ≤10}`. Give `delta` only when the source states it; do not calculate one.
- `rates` (optional): `{label ≤24, unit ≤8, rows: 2–6 {label ≤24, value ≥0, note? ≤30}}` drawn as bars on one shared scale.
  Rows with labels of about 9 characters or fewer are drawn on one line (label, bar, value); longer labels keep the bar underneath.
- `notes` (optional): 0–2 strings ≤60.

### `decision-flow` — a rule with cut-offs, then what the study found

- `checks`: `{label ≤40, items: 1–4 strings ≤16}`.
- `branches`: 2–3 `{label ≤14, condition ≤16, metric ≤16, cut ≤12, result ≤14}`.
- `otherwise`: `{label ≤16, action ≤20}`.
- `results` (optional): `{measure ≤60, rows: 2–3 {label ≤16, value 0–100, events?, denominator?}}`. Counts follow the `event-bars` consistency rule.
- `highlight` (optional): `{label ≤28, value ≤10}`. `conclusion` (optional): 1–2 lines ≤32.

Use only for a rule the source itself defines. Do not turn prose advice into cut-offs.

### `trial-summary` — a two-group trial on one figure

- `kicker` ≤40 (journal · date · design), `question` ≤60, `outcome` ≤20, `unit` exactly `%`.
- `population`: `{n?, lines: 1–2 strings ≤24, detail? ≤30}`.
- `arms`: exactly 2 `{label ≤14, detail? ≤12, n?, value 0–100, events?, denominator?}`. The first arm is the intervention. When population and both arm counts are given they must add up.
- `effect` (optional): `{label ≤20, kind: ratio|difference, estimate, interval: {low, high, level}, unit?, lowerLabel? ≤8, upperLabel? ≤8}`. A difference needs an absolute unit such as `%p`; a ratio takes none.
- `secondary` (optional): `{label ≤40, lines: 1–3 strings ≤44}`. `conclusion`: 1–2 lines ≤32, no stronger than the authors'.
