# Sequence diagram

Participant columns and ordered messages show who contacts whom and when.

## Example

Show a checkout request, stock check and receipt between three services.

## Watch for

Distinguish requests from replies and mark optional or concurrent exchanges. Spacing alone implies no elapsed duration.

## Alternative

Use swimlanes for work ownership or an architecture view for a static inventory.

## Selection rule

```json
{
  "id": "sequence",
  "intents": {
    "sequence": 98,
    "handoffs": 77,
    "process": 71
  },
  "mapping": {
    "sender": "from",
    "receiver": "to",
    "message": "label",
    "position": "order"
  },
  "requires": [
    "messages"
  ]
}
```
