# Short answer

A short statement conveys a single fact or difference directly.

## Example

State the difference between this month and last month.

## Watch for

State the units, scope and period. Preserve any uncertainty.

## Alternative

Use a table for a series of exact values.

## Selection rule

```json
{
  "id": "sentence",
  "intents": {
    "summary": 99,
    "lookup": 86,
    "compare": 89,
    "change": 88
  },
  "mapping": {},
  "requires": [
    "single-fact"
  ]
}
```
