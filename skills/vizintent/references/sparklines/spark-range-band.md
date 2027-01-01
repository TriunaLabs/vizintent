# Range band sparkline

The shaded interval shows when the reading falls inside or outside two supplied bounds.

## Example

Compare a daily measurement against a changing operating range.

## Watch for

Use comparable units and ordered limits. A valid reading may lie outside the interval.

## Alternative

Choose a target line for a single benchmark.

## Selection rule

```json
{
  "id": "spark-range-band",
  "intents": {
    "spark-monitor": 99
  },
  "mapping": {
    "x": "time",
    "y": "value",
    "row": "series?",
    "lower": "low",
    "upper": "high"
  },
  "exclude": {
    "singleTime": "Supply at least two periods.",
    "duplicatePeriod": "Aggregate repeated timestamps to one value per series and period.",
    "incompleteKey": "Every observation needs a time and, when mapped, a series label.",
    "shortHistory": "Each series needs at least two measured periods.",
    "invalidRange": "Supply both bounds for each reading, with low no higher than high."
  }
}
```
