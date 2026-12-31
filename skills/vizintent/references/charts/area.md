# Area

A filled region emphasizes the magnitude of a nonnegative total over time.

## Example

Show the size of the active membership over time.

## Watch for

Anchor the baseline at zero. Preserve gaps and avoid overlapping fills.

## Alternative

Use a line chart when the change matters more than the total.

## Selection rule

```json
{
  "id": "area",
  "intents": {
    "trend": 74
  },
  "mapping": {
    "x": "time",
    "y": "value"
  },
  "requires": [
    "additive"
  ],
  "exclude": {
    "negative": "Negative values cannot represent areas or shares.",
    "singleTime": "A trend needs two periods.",
    "multipleSeries": "Overlapping fills hide values."
  }
}
```
