# Entity relationship diagram

Named relationships make the structure of a data model visible.

## Example

Explain how members, books and loans relate.

## Watch for

Only include keys, optionality and cardinality established by schema evidence. Sample uniqueness is insufficient.

## Alternative

Use a data flow diagram to follow records through transformations.

## Selection rule

```json
{
  "id": "er",
  "intents": {
    "schema": 98,
    "connections": 85
  },
  "mapping": {
    "entity": "from",
    "relatedEntity": "to",
    "relationship": "label",
    "cardinality": "category?"
  },
  "requires": [
    "entities"
  ]
}
```
