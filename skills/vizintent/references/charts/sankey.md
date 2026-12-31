# Sankey

Widths show how measured quantities divide and recombine along directed paths.

## Example

Show how many initial requests moved from each queue to each resolution.

## Watch for

Check units and reconcile totals at each stage. Explain losses and separate repeated visits.

## Alternative

A directed network can show links without quantities. A state diagram can show permitted transitions.

## Selection rule

```json
{
  "id": "sankey",
  "intents": {
    "flow": 97,
    "observed-transitions": 78
  },
  "mapping": {
    "source": "from",
    "target": "to",
    "width": "value"
  },
  "requires": [
    "measured-flow"
  ],
  "exclude": {
    "negative": "Negative values cannot represent areas or shares.",
    "zeroTotal": "A flow of zero draws no visible bands."
  },
  "byIntent": {
    "observed-transitions": [
      "observed-events"
    ]
  }
}
```
