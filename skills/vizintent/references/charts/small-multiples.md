# Small multiples

Repeated panels isolate trajectories while preserving a common scale.

## Example

Compare monthly visits across twelve regions.

## Watch for

Use shared axes and a consistent time range. Limit the number of panels per screen.

## Alternative

A single line chart is easier to scan for a few series.

## Selection rule

```json
{
  "id": "small-multiples",
  "intents": {
    "trend": 80,
    "compare": 74
  },
  "mapping": {
    "x": "time",
    "y": "value",
    "panel": "series"
  },
  "adjust": [
    [
      "manySeries",
      17,
      "Panels separate lines that would overlap."
    ]
  ],
  "exclude": {
    "singleTime": "A trajectory needs at least two periods."
  }
}
```
