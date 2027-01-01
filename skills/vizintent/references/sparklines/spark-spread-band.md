# Standard deviation band sparkline

A band of one standard deviation on either side of each mean shows how the spread changes.

## Example

Compare daily mean handling time and variation across jobs.

## Watch for

Map the mean as value and supply the corresponding nonnegative standard deviation. This describes dispersion. It cannot establish a confidence interval or a control limit.

## Alternative

Use a range band for explicitly supplied bounds.

## Selection rule

```json
{
  "id": "spark-spread-band",
  "intents": {
    "spark-monitor": 97
  },
  "mapping": {
    "x": "time",
    "y": "value",
    "row": "series?",
    "spread": "stdDev"
  },
  "exclude": {
    "singleTime": "Supply at least two periods.",
    "duplicatePeriod": "Aggregate repeated timestamps to one value per series and period.",
    "incompleteKey": "Every observation needs a time and, when mapped, a series label.",
    "shortHistory": "Each series needs at least two measured periods.",
    "invalidSpread": "Supply a nonnegative standard deviation for every mean with finite endpoints."
  }
}
```
