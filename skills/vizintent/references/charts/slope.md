# Slopegraph

Paired endpoints emphasize the direction of change between two snapshots.

## Example

Compare each district in April and October.

## Watch for

Use the same units on both axes and identify unmatched observations.

## Alternative

Use a line chart for three or more periods or a dumbbell for longer labels.

## Selection rule

```json
{
  "id": "slope",
  "intents": {
    "change": 95,
    "trend": 88
  },
  "mapping": {
    "leftRight": "time",
    "height": "value",
    "line": "series"
  },
  "requires": [
    "twoTimes"
  ],
  "adjust": [
    [
      "manySeries",
      -18,
      "Too many series compete for attention."
    ]
  ]
}
```
