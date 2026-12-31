# Stacked area

Stacked bands show how several components contribute to a total over time.

## Example

Track the weekly mix of loans across print, audio and ebooks.

## Watch for

Use a stable stack order and check that component definitions stay consistent.

## Alternative

Use separate lines when readers need to trace individual series.

## Selection rule

```json
{
  "id": "stacked-area",
  "intents": {
    "trend": 95,
    "composition": 86
  },
  "mapping": {
    "x": "time",
    "y": "value",
    "layer": "series"
  },
  "requires": [
    "parts"
  ],
  "exclude": {
    "negative": "Negative values cannot represent areas or shares.",
    "zeroTotal": "Shares need a positive total.",
    "singleTime": "Stacked trajectories need at least two periods."
  },
  "adjust": [
    [
      "manySeries",
      -18,
      "Too many series compete for attention."
    ],
    [
      "twoTimes",
      -20,
      "Two snapshots cannot show the shape of a trajectory."
    ]
  ]
}
```
