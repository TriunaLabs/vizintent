# Journey map

A sequence of touchpoints connects actions to a participant’s experience.

## Example

Follow a reader through discovery, reservation, pickup and renewal.

## Watch for

Separate observed behavior, reported sentiment and inferred pain points.

## Alternative

Use process steps for an internal operating procedure.

## Selection rule

```json
{
  "id": "journey",
  "intents": {
    "journey": 96,
    "process": 79
  },
  "mapping": {
    "step": "step",
    "position": "order",
    "experience": "label",
    "actor": "owner?"
  },
  "requires": [
    "experience"
  ]
}
```
