# Target line

A dashed benchmark shows where readings cross the target and how both move through time.

## Example

Compare completed work against a weekly goal.

## Watch for

Use a target in the same units as the observations. Keep missing observations distinct from zero.

## Alternative

Use a plain line for direction alone.

## Selection rule

```json
{
  "id": "target-line",
  "intents": {
    "monitor": 96
  },
  "mapping": {
    "x": "time",
    "y": "value",
    "panel": "series?",
    "reference": "target"
  },
  "exclude": {
    "singleTime": "Supply at least two periods.",
    "duplicatePeriod": "Aggregate repeated timestamps to one value per series and period.",
    "incompleteKey": "Every observation needs a time and, when mapped, a series label.",
    "shortHistory": "Each series needs at least two measured periods.",
    "unpairedTarget": "Provide a numeric target for each measured period."
  }
}
```
