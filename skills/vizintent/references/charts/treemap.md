# Treemap

Nested rectangles fit many weighted components into a compact space.

## Example

Show storage used by projects grouped into teams.

## Watch for

Small areas hide labels. Give users an alternate way to read the values and hierarchy.

## Alternative

Bar charts support closer numeric comparisons. Use a tree for unweighted parentage.

## Selection rule

```json
{
  "id": "treemap",
  "intents": {
    "composition": 77,
    "hierarchy": 64
  },
  "mapping": {
    "tile": "category",
    "area": "value",
    "parent": "series?"
  },
  "requires": [
    "parts"
  ],
  "exclude": {
    "negative": "Negative values cannot represent areas or shares.",
    "zeroTotal": "Shares need a positive total."
  },
  "adjust": [
    [
      "manyCategories",
      14,
      "Area packing fits a long tail of components."
    ],
    [
      "hierarchical",
      7,
      "Containment expresses nesting."
    ]
  ],
  "byIntent": {
    "hierarchy": [
      "hierarchical"
    ]
  }
}
```
