# Fishbone diagram

Grouping proposed causes by theme makes an investigation easier to plan.

## Example

Organize possible causes of delayed deliveries by staffing, routing and equipment.

## Watch for

Distinguish hypotheses from verified causes. A branch does not imply a measured contribution.

## Alternative

Use a ranked bar chart for established incident counts.

## Selection rule

```json
{
  "id": "fishbone",
  "intents": {
    "causes": 95
  },
  "mapping": {
    "effect": "to",
    "cause": "from",
    "branch": "category"
  },
  "requires": [
    "single-effect"
  ]
}
```
