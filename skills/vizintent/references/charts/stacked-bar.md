# Stacked bar

Segment lengths show how components contribute to different totals.

## Example

Show total checkouts per branch split by format.

## Watch for

Only the bottom segment shares a baseline. Include totals and label important internal segments.

## Alternative

Group the bars to compare individual components or normalize them to compare shares.

## Selection rule

```json
{
  "id": "stacked-bar",
  "intents": {
    "composition": 88,
    "compare": 66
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
    "zeroTotal": "Shares need a positive total."
  },
  "adjust": [
    [
      "manySeries",
      -18,
      "Too many series compete for attention."
    ]
  ]
}
```
