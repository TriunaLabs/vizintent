# Column sparkline

One column per period makes spikes and quiet stretches easy to compare against zero.

## Example

Scan weekly signups by channel for bursts of activity.

## Watch for

Use a common zero baseline. Leave unreported periods blank and distinguish them from reported zeros.

## Alternative

A line stays legible when dozens of periods compete for pixels.

## Selection rule

```json
{
  "id": "spark-column",
  "intents": {
    "spark-volume": 96,
    "spark-trend": 78
  },
  "mapping": {
    "x": "time",
    "y": "value",
    "row": "series?"
  },
  "adjust": [
    [
      "denseTime",
      -25,
      "Narrow columns run together in a long history."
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
