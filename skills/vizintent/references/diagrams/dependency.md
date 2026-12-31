# Dependency graph

Explicit prerequisite edges expose blockers, chains and shared dependencies.

## Example

Show which libraries must build before an application.

## Watch for

State the direction of dependence. Mark cycles rather than forcing a topological order.

## Alternative

A Gantt view adds planned dates once a schedule is available.

## Selection rule

```json
{
  "id": "dependency",
  "intents": {
    "dependencies": 97,
    "connections": 81
  },
  "mapping": {
    "prerequisite": "from",
    "dependent": "to"
  },
  "requires": [
    "prerequisites"
  ]
}
```
