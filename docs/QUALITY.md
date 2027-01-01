# Reviewing and extending VizIntent

[Review a visual](https://triunalabs.github.io/vizintent/#review) · [Try the plugin](https://triunalabs.github.io/vizintent/#plugins) · [Portable spec](../SPEC.md)

## Read a report

Pass a specification object to `lint(plan, rows?, options?)`. Supply a column-bound plan before a query or bind actual records. With rows, the linter validates the choice and examines a freshly rendered standalone HTML document including its inline SVG. To examine an existing export, pass the SVG or HTML string as `options.artifact`. The parser reads markup locally. It never loads remote resources or runs scripts. An external file is checked structurally and its contents are not compared with the specified dataset.

```js
import { lint, specify } from 'vizintent'

const data = [{category:'A',value:8},{category:'B',value:5}]
const plan = specify({family:'charts',data})
const report = lint(plan, data, {
  contrast: [{role:'text',foreground:'#777',background:'#fff'}]
})
for (const finding of report.findings) {
  console.log(finding.id, finding.severity, finding.message, finding.fix)
}
```

The report includes `scope`, `artifact`, `summary`, `findings`, contrast measurements and custom rule IDs. `ok` means zero errors. Warnings indicate design risks. Review items require human judgment. Invalid plans return errors and skip checks that need valid bindings. Invalid custom rules or contrast parameters throw. Reports omit raw records, though findings can contain field names, data labels from exceptions or details supplied by your callbacks.

Checks cover stale row counts, missing mapped cells, duplicate time keys, invalid ranges, empty shares, excessive slices or series, category crowding, standard deviation labels, tied process steps, self-links, zero-duration milestones and independent sparkline scales. The six-slice and six-series cutoffs are design heuristics. They are independent of WCAG.

## Accessibility coverage

`checkAccessibility(plan, rows?, options?)` runs the accessibility subset alongside plan validation. The same checks are included in `lint`.

| WCAG 2.2 criterion | Automated evidence | Author review |
| --- | --- | --- |
| [1.1.1 Non-text Content](https://www.w3.org/WAI/WCAG22/Understanding/non-text-content.html) | Missing or generic text alternatives, SVG name, description or caption | Check that the text communicates the intended comparison and actual takeaway. |
| [1.3.1 Info and Relationships](https://www.w3.org/WAI/WCAG22/Understanding/info-and-relationships.html) | SVG role, presence of header cells and table caption | Check reading order and associations, especially for complex tables. |
| [1.4.1 Use of Color](https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html) | Manual review prompt | Verify that essential differences have labels, patterns or other non-color cues. |
| [1.4.3 Contrast Minimum](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html) | Supplied text pairs at 4.5 to 1, or 3 to 1 for large text | Verify the final font size, weight, background and state. |
| [1.4.11 Non-text Contrast](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html) | Supplied essential graphic pairs at 3 to 1 | Verify which marks are necessary to understand the visual and what colors touch them. |
| [2.4.2 Page Titled](https://www.w3.org/WAI/WCAG22/Understanding/page-titled.html) | Presence of HTML page title | Confirm the title describes the page. |
| [3.1.1 Language of Page](https://www.w3.org/WAI/WCAG22/Understanding/language-of-page.html) | Presence of a document language | Check the declared language matches the content. |

Use `contrastRatio(foreground, background)` for an unrounded ratio or `checkContrast({role,foreground,background})` for a threshold result. Opaque sRGB `#RGB` and `#RRGGBB` colors use [W3C relative luminance](https://www.w3.org/TR/WCAG22/#dfn-relative-luminance). The roles are `text`, `large-text` and `graphic`. Test actual adjacent pairs and pre-composite translucent colors. The calculator never samples rendered pixels. A successful check is limited to the supplied pair and role.

The markup checks target VizIntent exports. They do not compute the browser accessibility tree, CSS cascade or keyboard interactions. Review actual screen-reader output, focus order, keyboard controls, zoom and responsive layouts. Automated checks alone cannot certify WCAG conformance.

## Team rules

Load [this example](../examples/policies/report.json) with `parseRules(JSON.parse(text))`. Use the returned array as `options.rules` or pass each rule to `app.registerRule(rule)`.

| Property | Meaning |
| --- | --- |
| `id` | Unique lowercase name such as `team.row-limit`. Dots and hyphens are allowed. |
| `family`, `visual` | Optional exact-match filters. |
| `metric` | `rows`, `categories`, `series`, `missing`, `width`, `unit` or `source`. |
| `op`, `value` | Compare with a nonnegative number using `gt`, `lt` or `eq`. |
| `severity` | `error`, `warning` or `review`. |
| `message`, `fix` | Explain the issue and the corrective action. |

Rows use the actual count when present, then the declared count. Categories and series count distinct nonmissing values of those bound roles. Missing counts empty cells in the encoded columns. Width uses the plan width. Unit and source have value 1 when the unit is populated or the source differs from the default `data`, otherwise 0. Unavailable metrics skip the comparison. A policy adds findings without suppressing built-in checks.

For trusted application logic, register a synchronous function. It receives an isolated copy of the spec and, when available, the rows and profile. Return one issue, an array of issues or null.

```js
import { createVizIntent } from 'vizintent'
const app = createVizIntent()
const remove = app.registerRule({
  id: 'org.currency',
  check: ({spec}) => spec.encoding.y === 'revenue' && !spec.layout.unit
    ? { severity:'warning', message:'Revenue needs units.', fix:'Specify the reporting currency.' }
    : null
})
// Call app.lint(plan, data) before removing this policy.
remove()
```

## Visualization plugins

The [Goal Bars example](../examples/goal-bars.mjs) compares each store with its own target. The [README](../README.md) shows how to install it into a registry. Each call to `createVizIntent()` starts with a fresh registry. Registration returns a removal function. Registered IDs cannot shadow built-in visuals. Use `app.plugins()` to list local plugin IDs.

1. Implement `VisualizationPlugin` with a stable ID, version, title, family and caution. Set `accepts` to required roles and their types (`string`, `number`, `boolean`, `date`). Optionally set `requires` to explicit fact names. Bind distinct fields. The registry validates every supplied row before invoking the renderer.
2. Implement `recommend(context)` returning a reason or null. Add an optional `validate(context)` returning a list of problems. Handle absent rows in metadata mode. `describe(context)` supplies short and long descriptions.
3. Return `{height,marks}` from `render(context)`. Context includes rows, fields, facts, optional intent and width. Create typed `rect`, `circle`, `line` and `text` marks in pixel coordinates. The host checks finite geometry and hexadecimal colors, escapes text and supplies the accessible SVG and HTML wrappers. Raw markup is rejected.
4. Register with `app.registerVisualization(plugin)`. A family or intent request includes eligible plugins. A specific mapping request stays within the built-in mapping catalog. Use `app.recommend(request)` for the choice, alternatives and exclusion reasons. Use `app.specify(request)` for the plan. Explicit preferences take priority, followed by the first applicable registered preference, then the built-in ranking and finally eligible plugins in ID order. An ineligible explicit preference produces no winner. Check exclusions or remove the preference. Eligibility is always required.
5. A preference has `id`, `prefer` and `reason`, with optional `family`, `intent` and original `visual` filters. It changes the winner only when the requested candidate is eligible. The chosen rule appears in the reasons. Register it with `app.registerPreference(rule)`.
6. Use `app.serialize`, `app.parseSpec`, `app.validate`, `app.render` and `app.lint` for plugin plans. Replaying a plan requires its exact plugin ID and version. Keep callbacks deterministic. Install only trusted code. Portable plans contain no executable plugins. Neither the standalone CLI nor the default registry loads JavaScript from a plan.

## Command line and CI

```sh
npx vizintent --lint node_modules/vizintent/examples/monitor.json
npx vizintent --wcag plan.yml records.json --artifact=published.html --contrast=pairs.json
npx vizintent --lint plan.yml records.json --rules=team.json --strict
```

Both commands accept a JSON request, a JSON/YAML plan with optional JSON records, or stdin via `-`. A contrast file is an array of color pairs. A rules file is a JSON policy array accepted by `--lint`. Exit 0 means no blocking findings, 1 means errors or warnings under `--strict`, 2 means input or configuration failure. Review prompts never fail CI.
