# Swimlane

Lanes show who is responsible as work moves through the process.

## Example

Show how a return passes from the desk to inspection and billing.

## Watch for

Keep ownership consistent within each lane. Mark parallel steps and unattended waits explicitly.

## Alternative

Use a sequence diagram if the exchanged messages matter most.

## Selection rule

```json
{
  "id": "swimlane",
  "intents": {
    "handoffs": 92,
    "process": 89
  },
  "mapping": {
    "step": "step",
    "position": "order",
    "lane": "owner"
  },
  "adjust": [
    [
      "handoffs",
      8,
      "Responsibility changes across steps."
    ]
  ]
}
```
