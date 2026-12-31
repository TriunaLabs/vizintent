# Directed network

Nodes and directed edges show the structure of connections without requiring quantities.

## Example

Show which stations connect by direct route.

## Watch for

Define arrow direction. Limit the view to a relevant neighborhood and label any omitted edges.

## Alternative

Use a Sankey for measured volumes or a dependency diagram for prerequisites.

## Selection rule

```json
{
  "id": "network",
  "intents": {
    "connections": 96,
    "dependencies": 76,
    "flow": 70,
    "observed-transitions": 73,
    "reporting": 70,
    "hierarchy": 70
  },
  "mapping": {
    "source": "from",
    "target": "to",
    "edge": "label?"
  },
  "byIntent": {
    "observed-transitions": [
      "observed-events"
    ],
    "dependencies": [
      "prerequisites"
    ],
    "reporting": [
      "reporting-lines"
    ],
    "hierarchy": [
      "hierarchical"
    ]
  }
}
```
