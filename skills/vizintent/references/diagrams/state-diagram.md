# State diagram

Named states and directed transitions show how a single subject can change.

## Example

Explain the documented next states of a reserved library book.

## Watch for

Label whether paths are permitted by policy or witnessed in a log. Preserve guards and mark terminal states only when known.

## Alternative

Use a flowchart for decisions and a Sankey for measured traffic.

## Selection rule

```json
{
  "id": "state-diagram",
  "intents": {
    "allowed-transitions": 98,
    "observed-transitions": 96,
    "process": 80
  },
  "mapping": {
    "source": "from",
    "target": "to",
    "edge": "label?"
  },
  "requires": [
    "states"
  ],
  "byIntent": {
    "allowed-transitions": [
      "authoritative-rules"
    ],
    "observed-transitions": [
      "observed-events"
    ]
  }
}
```
