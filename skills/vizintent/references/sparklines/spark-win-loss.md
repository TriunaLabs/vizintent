# Win/loss

Equal-height marks reveal runs above or below the target. A center mark identifies a tie.

## Example

Spot consecutive wins, draws and losses using each team’s score and its opponent’s score.

## Watch for

Ignore the margin only when direction matters most. Missing results interrupt a run and must stay distinct from ties.

## Alternative

Use deviation bars if the margin matters.

## Selection rule

```json
{
  "id": "spark-win-loss",
  "intents": {
    "spark-streak": 98,
    "spark-target": 74,
    "spark-deviation": 56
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
