# 100% stacked bar

Equal-length bars make the composition of groups comparable across different group sizes.

## Example

Compare the format mix across branches with unequal traffic.

## Watch for

Normalize within each category. Show denominators and flag empty groups instead of assigning them shares.

## Alternative

Use absolute stacked bars if different totals matter.

## Selection rule

```json
{
  "id": "percent-bar",
  "intents": {
    "composition": 93
  },
  "mapping": {
    "x": "category",
    "y": "value",
    "color": "series",
    "stack": "series"
  },
  "requires": [
    "parts"
  ],
  "exclude": {
    "negative": "Negative values cannot represent areas or shares.",
    "zeroTotal": "Shares need a positive total.",
    "emptyGroup": "A category with zero total cannot be normalized."
  },
  "adjust": [
    [
      "manySeries",
      -18,
      "Too many series compete for attention."
    ],
    [
      "absolute",
      -24,
      "Normalization hides differences in absolute totals."
    ]
  ]
}
```
