# Horizontal bar

An aligned baseline makes differences between named groups easy to judge.

## Example

Rank branches by library visits.

## Watch for

Start the value axis at zero. Keep ordered categories in their natural order and sort rankings by value.

## Alternative

Use a column chart for a few short labels. A table is better for exact lookup.

## Selection rule

```json
{
  "id": "bar",
  "intents": {
    "compare": 85,
    "rank": 89,
    "composition": 68,
    "change": 69
  },
  "mapping": {
    "x": "value",
    "y": "category"
  },
  "adjust": [
    [
      "longLabels",
      7,
      "Horizontal labels fit longer names."
    ],
    [
      "manyCategories",
      4,
      "Rows allow more labels than columns."
    ]
  ],
  "exclude": {
    "multipleSeries": "A single bar per group would hide the series split."
  },
  "byIntent": {
    "composition": [
      "parts"
    ]
  }
}
```
