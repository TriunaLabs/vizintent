# Donut

A small number of slices can communicate a rough share of one total.

## Example

Show membership split across three mutually exclusive plans.

## Watch for

Show values or percentages directly. Small differences in angles are difficult to judge.

## Alternative

Use sorted bars for precise comparison or a treemap for many components.

## Selection rule

```json
{
  "id": "donut",
  "intents": {
    "composition": 83
  },
  "mapping": {
    "slice": "category",
    "angle": "value"
  },
  "requires": [
    "parts"
  ],
  "exclude": {
    "negative": "Negative values cannot represent areas or shares.",
    "zeroTotal": "Shares need a positive total.",
    "tooManySlices": "More than six categories exceed the slice limit.",
    "singleCategory": "One slice conveys no breakdown.",
    "multipleSeries": "A donut needs a single group."
  },
  "adjust": [
    [
      "fewCategories",
      7,
      "A few slices leave space for labels."
    ]
  ]
}
```
