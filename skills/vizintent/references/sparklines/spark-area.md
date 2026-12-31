# Area sparkline

The filled area emphasizes sustained volume and uses zero as the reference.

## Example

Scan each warehouse’s daily dispatch totals for sustained peaks.

## Watch for

Use the same units and a meaningful zero. A filled trace exaggerates small changes when cropped.

## Alternative

Use a line for rates or a signed series.

## Selection rule

```json
{
  "id": "spark-area",
  "intents": {
    "spark-volume": 85,
    "spark-trend": 81
  },
  "mapping": {
    "x": "time",
    "y": "value",
    "row": "series?"
  },
  "requires": [
    "additive"
  ],
  "exclude": {
    "singleTime": "A sparkline needs at least two periods.",
    "duplicatePeriod": "Aggregate repeated timestamps to one value per series and period.",
    "incompleteKey": "Every observation needs a time and, when mapped, a series label.",
    "shortHistory": "Each row needs at least two measured periods.",
    "negative": "A single filled area is reserved for nonnegative quantities."
  }
}
```
