# Flowchart

Directed branches make decisions and their consequences explicit.

## Example

Trace how a request is approved, returned or declined.

## Watch for

Label outgoing branches with their conditions. Distinguish a stop from a return to a previous step.

## Alternative

Use a sequence for messages or a state diagram for the life of one object.

## Selection rule

```json
{
  "id": "flowchart",
  "intents": {
    "decisions": 94,
    "process": 84
  },
  "mapping": {
    "source": "from",
    "target": "to",
    "edge": "label?"
  },
  "requires": [
    "branching"
  ]
}
```
