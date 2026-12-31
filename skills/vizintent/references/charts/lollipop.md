# Lollipop

Thin stems and aligned endpoints reduce the ink needed for a long ranking.

## Example

Order 24 routes by daily ridership.

## Watch for

Use distinct markers and retain a stable baseline. Make touch targets larger than visible dots.

## Alternative

Use bars if the marks must be legible at a distance.

## Selection rule

```json
{
  "id": "lollipop",
  "intents": {
    "rank": 82,
    "compare": 72
  },
  "mapping": {
    "x": "value",
    "y": "category"
  },
  "adjust": [
    [
      "manyCategories",
      7,
      "Thin stems leave room for more rows."
    ]
  ],
  "exclude": {
    "multipleSeries": "One endpoint cannot carry several series."
  }
}
```
