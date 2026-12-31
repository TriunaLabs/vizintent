# Heatmap

A grid reveals high and low cells across two classifications.

## Example

Show visits by weekday and hour.

## Watch for

Use a labelled scale, distinguish missing cells from zero, and provide an accessible table.

## Alternative

Use grouped bars for a few precise comparisons.

## Selection rule

```json
{
  "id": "heatmap",
  "intents": {
    "matrix": 82,
    "compare": 77,
    "relationship": 74
  },
  "mapping": {
    "column": "category",
    "row": "series",
    "fill": "value"
  },
  "adjust": [
    [
      "manySeries",
      10,
      "A matrix can absorb a wide set of series."
    ],
    [
      "manyCategories",
      8,
      "A grid avoids repeated groups of bars."
    ]
  ]
}
```
