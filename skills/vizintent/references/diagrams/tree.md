# Hierarchy tree

Parent and child links show how a whole breaks into successive levels.

## Example

Map the sections and subsections of a handbook.

## Watch for

Check for cycles and multiple parents. Distinguish separate roots when the content forms a forest.

## Alternative

Use a network for shared children or a treemap for relative size.

## Selection rule

```json
{
  "id": "tree",
  "intents": {
    "hierarchy": 96,
    "reporting": 78
  },
  "mapping": {
    "parent": "from",
    "child": "to"
  },
  "requires": [
    "hierarchical"
  ],
  "exclude": {
    "notTree": "A cycle or shared child prevents a strict tree."
  },
  "byIntent": {
    "reporting": [
      "reporting-lines"
    ]
  }
}
```
