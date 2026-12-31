# Table

Rows and columns keep exact values available for inspection.

## Example

Look up the number of visits to each branch.

## Watch for

Include units, row headers and an explicit marker for unknown values. Preserve the requested order.

## Alternative

Use a visual when the reader needs to see the overall pattern.

## Selection rule

```json
{
  "id": "table",
  "intents": {
    "lookup": 99,
    "compare": 52,
    "matrix": 68,
    "rank": 53
  },
  "mapping": {},
  "requires": [
    "records"
  ]
}
```
