# Threshold line

A dashed warning level and optional dotted critical level make crossings easy to locate.

## Example

Scan response times for days above a warning or critical limit.

## Watch for

The critical level is the higher cutoff. Define the consequences separately. A threshold is a trigger, not an average.

## Alternative

Use a range when both below and above can be exceptional.

## Selection rule

```json
{
  "id": "threshold-line",
  "intents": {
    "monitor": 98
  },
  "mapping": {
    "x": "time",
    "y": "value",
    "panel": "series?",
    "warning": "threshold",
    "critical": "critical?"
  },
  "exclude": {
    "singleTime": "Supply at least two periods.",
    "duplicatePeriod": "Aggregate repeated timestamps to one value per series and period.",
    "incompleteKey": "Every observation needs a time and, when mapped, a series label.",
    "shortHistory": "Each series needs at least two measured periods.",
    "invalidThreshold": "Supply a warning level and any mapped critical level at or above it for each reading."
  }
}
```
