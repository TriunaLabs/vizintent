# Process steps

An ordered strip makes a repeatable method easy to follow.

## Example

Explain the stages of printing and binding a book.

## Watch for

Use precise verbs. Preserve retries and alternate paths if they affect the outcome.

## Alternative

Use a flowchart when outcomes branch or a swimlane for ownership.

## Selection rule

```json
{
  "id": "process",
  "intents": {
    "process": 92,
    "chronology": 69
  },
  "mapping": {
    "step": "step",
    "position": "order"
  },
  "exclude": {
    "branching": "A linear list would hide a decision path."
  }
}
```
