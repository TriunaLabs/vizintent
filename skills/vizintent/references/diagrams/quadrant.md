# Quadrant matrix

Two explicit cutoffs group options into four decision regions.

## Example

Group proposed initiatives by impact and effort against agreed cutoffs.

## Watch for

Explain who set the thresholds and how to handle values on the dividing lines.

## Alternative

Use a scatterplot if there is no defensible boundary.

## Selection rule

```json
{
  "id": "quadrant",
  "intents": {
    "prioritize": 97,
    "relationship": 82
  },
  "mapping": {
    "label": "category",
    "horizontal": "x",
    "vertical": "y"
  },
  "requires": [
    "thresholds"
  ]
}
```
