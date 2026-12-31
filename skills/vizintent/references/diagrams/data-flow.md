# Data flow diagram

Labelled payloads explain what each producer sends to a consumer.

## Example

Follow an order from intake through validation into a warehouse.

## Watch for

Name the transferred data. Show stored data separately from transformations and keep control signals distinct.

## Alternative

Use sequence when message order is central or Sankey when volume is central.

## Selection rule

```json
{
  "id": "data-flow",
  "intents": {
    "data-flow": 97,
    "architecture": 82,
    "flow": 80
  },
  "mapping": {
    "producer": "from",
    "consumer": "to",
    "payload": "label"
  },
  "requires": [
    "payloads"
  ]
}
```
