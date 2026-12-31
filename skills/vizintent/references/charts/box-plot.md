# Box plot

Quartiles and medians summarize the spread within each group.

## Example

Compare individual repair times across workshops.

## Watch for

State the whisker convention and group sizes. Overlay individual observations for small samples.

## Alternative

Use a histogram for a single distribution where multiple peaks matter.

## Selection rule

```json
{
  "id": "box-plot",
  "intents": {
    "distribution": 94,
    "compare": 73
  },
  "mapping": {
    "x": "category",
    "samples": "value"
  },
  "requires": [
    "observations"
  ]
}
```
