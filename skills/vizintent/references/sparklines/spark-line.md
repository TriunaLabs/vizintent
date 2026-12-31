# Line sparkline

A thin line traces direction and turning points while the last value stays visible.

## Example

Compare daily orders for five stores in a dashboard table.

## Watch for

Keep dates aligned across rows. Break the line at missing readings. A separate scale per row hides differences in magnitude.

## Alternative

Choose columns for distinct batches or a full line chart for precise readings.

## Selection rule

```json
{
  "id": "spark-line",
  "intents": {
    "spark-trend": 95,
    "spark-volume": 73
  },
  "mapping": {
    "x": "time",
    "y": "value",
    "row": "series?"
  },
  "adjust": [
    [
      "twoTimes",
      -14,
      "Two endpoints say little about the path between them."
    ]
  ],
  "exclude": {
    "singleTime": "A sparkline needs at least two periods.",
    "duplicatePeriod": "Aggregate repeated timestamps to one value per series and period.",
    "incompleteKey": "Every observation needs a time and, when mapped, a series label.",
    "shortHistory": "Each row needs at least two measured periods."
  }
}
```
