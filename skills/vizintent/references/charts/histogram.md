# Histogram

Binning raw observations reveals the shape and spread of a numeric distribution.

## Example

Estimate the shape of individual checkout durations.

## Watch for

Report bin width and sample size. Try a second width before interpreting modes.

## Alternative

Use a box plot to compare distributions by group.

## Selection rule

```json
{
  "id": "histogram",
  "intents": {
    "distribution": 92
  },
  "mapping": {
    "bin": "value"
  },
  "requires": [
    "observations"
  ],
  "adjust": [
    [
      "grouped",
      -12,
      "A pooled histogram can obscure group differences."
    ]
  ]
}
```
