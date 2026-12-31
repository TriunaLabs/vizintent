# Architecture diagram

A structural view places components, interfaces and boundaries in one snapshot.

## Example

Show clients, an API and a store across a trust boundary.

## Watch for

Identify the scope and the meaning of arrows. Separate logical components from physical deployment when they differ.

## Alternative

Use data flow for the payload path or sequence for a specific interaction.

## Selection rule

```json
{
  "id": "architecture",
  "intents": {
    "architecture": 97,
    "connections": 84
  },
  "mapping": {
    "source": "from",
    "target": "to",
    "edge": "label?",
    "boundary": "category?"
  },
  "requires": [
    "components"
  ]
}
```
