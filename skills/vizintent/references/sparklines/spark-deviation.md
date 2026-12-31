# Deviation bars

Bars above and below zero show how far each reading was from its target.

## Example

Compare units above and below a daily order goal by branch.

## Watch for

Calculate actual minus target in matching units. Positive does not always mean desirable. Show ties and missing values differently.

## Alternative

Choose win/loss marks if the size of each difference is incidental.

## Selection rule

```json
{
  "id": "spark-deviation",
  "intents": {
    "spark-target": 87,
    "spark-deviation": 97,
    "spark-streak": 80
  },
  "mapping": {
    "x": "time",
    "y": "value",
    "row": "series?",
    "reference": "target"
  },
  "adjust": [
    [
      "denseTime",
      -12,
      "A dense series leaves little room between bars."
    ]
  ],
  "exclude": {
    "singleTime": "A sparkline needs at least two periods.",
    "duplicatePeriod": "Aggregate repeated timestamps to one value per series and period.",
    "incompleteKey": "Every observation needs a time and, when mapped, a series label.",
    "shortHistory": "Each row needs at least two measured periods.",
    "unpairedTarget": "Provide a numeric target for each measured period."
  }
}
```
