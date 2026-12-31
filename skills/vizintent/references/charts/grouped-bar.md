# Grouped bar

Adjacent bars compare subgroups using one baseline.

## Example

Compare online and walk-in sales for each store.

## Watch for

Keep subgroup order consistent. Label series directly or distinguish them with patterns.

## Alternative

Use small multiples or a heatmap when clusters become too large.

## Selection rule

```json
{
  "id": "grouped-bar",
  "intents": {
    "compare": 94,
    "rank": 73,
    "change": 78
  },
  "mapping": {
    "x": "category",
    "y": "value",
    "color": "series"
  },
  "adjust": [
    [
      "manySeries",
      -18,
      "Too many series compete for attention."
    ],
    [
      "manyCategories",
      -15,
      "Many categories compete for space."
    ],
    [
      "longLabels",
      -12,
      "Long labels are hard to fit below an axis."
    ]
  ]
}
```
