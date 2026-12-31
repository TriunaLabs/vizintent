# Scatterplot

Each point preserves a paired measurement and exposes clusters and outliers.

## Example

Compare wait time with visit duration for each appointment.

## Watch for

Show units and overplotting. Association alone cannot establish cause.

## Alternative

For very dense clouds use hexagonal bins. Use bubbles only for a meaningful third quantity.

## Selection rule

```json
{
  "id": "scatter",
  "intents": {
    "relationship": 93,
    "prioritize": 77
  },
  "mapping": {
    "x": "x",
    "y": "y",
    "color": "series?",
    "label": "category?"
  }
}
```
