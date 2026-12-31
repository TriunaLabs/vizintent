# Waterfall

A running total explains how signed contributions build a net change.

## Example

Reconcile opening and closing inventory using deliveries, sales and returns.

## Watch for

Identify the opening balance and visually distinguish subtotals from deltas.

## Alternative

Use diverging bars for independent positive and negative comparisons.

## Selection rule

```json
{
  "id": "waterfall",
  "intents": {
    "change": 97
  },
  "mapping": {
    "step": "category",
    "delta": "value",
    "sequence": "order"
  },
  "requires": [
    "deltas"
  ]
}
```
