# Target line

The solid line shows the reading and the dashed line shows the target in the same units.

## Example

Follow actual signups as the weekly target changes.

## Watch for

Supply an explicit target for each period. Label the target and distinguish the two lines without relying on color.

## Alternative

Choose deviation bars to focus on the size of the gap.

## Selection rule

```json
{
  "id": "spark-target-line",
  "intents": {
    "spark-target": 96,
    "spark-monitor": 96,
    "spark-deviation": 79,
    "spark-streak": 68
  },
  "mapping": {
    "x": "time",
    "y": "value",
    "row": "series?",
    "reference": "target"
  },
  "exclude": {
    "singleTime": "A sparkline needs at least two periods.",
    "duplicatePeriod": "Aggregate repeated timestamps to one value per series and period.",
    "incompleteKey": "Every observation needs a time and, when mapped, a series label.",
    "shortHistory": "Each row needs at least two measured periods.",
    "unpairedTarget": "Provide a numeric target for each measured period."
  }
}
```
