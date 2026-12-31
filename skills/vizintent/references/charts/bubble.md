# Bubble plot

An area encoding adds a third quantitative dimension to paired observations.

## Example

Plot cities by commute time and density, sizing each by population.

## Watch for

Map magnitude to area, include a size legend and make overlapping points inspectable.

## Alternative

Use a scatterplot if size is incidental or has no valid zero.

## Selection rule

```json
{
  "id": "bubble",
  "intents": {
    "relationship": 95
  },
  "mapping": {
    "x": "x",
    "y": "y",
    "area": "size",
    "color": "series?"
  },
  "exclude": {
    "invalidSize": "Bubble area requires positive sizes."
  }
}
```
