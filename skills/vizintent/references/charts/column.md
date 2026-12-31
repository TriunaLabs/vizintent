# Column

Vertical lengths line up a small set of groups against a common zero.

## Example

Compare three shifts by total arrivals.

## Watch for

Use a zero baseline and keep labels upright. Signed values should extend on either side of zero.

## Alternative

Switch to horizontal bars for long labels or a long ranking.

## Selection rule

```json
{
  "id": "column",
  "intents": {
    "compare": 84,
    "rank": 76,
    "change": 72
  },
  "mapping": {
    "x": "category",
    "y": "value"
  },
  "adjust": [
    [
      "fewCategories",
      6,
      "A short run of columns fits comfortably."
    ],
    [
      "longLabels",
      -12,
      "Long labels are hard to fit below an axis."
    ],
    [
      "manyCategories",
      -15,
      "Many categories compete for space."
    ]
  ],
  "exclude": {
    "multipleSeries": "A single column would collapse multiple series."
  }
}
```
