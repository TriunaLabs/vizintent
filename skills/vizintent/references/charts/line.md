# Line

Joining ordered observations makes direction and changes in pace visible.

## Example

Follow weekly reservations over the school year.

## Watch for

Sort by time. Break the line at missing periods and label lines directly.

## Alternative

Use small multiples for many series or a slopegraph for two snapshots.

## Selection rule

```json
{
  "id": "line",
  "intents": {
    "trend": 92,
    "change": 78
  },
  "mapping": {
    "x": "time",
    "y": "value",
    "color": "series?"
  },
  "adjust": [
    [
      "manySeries",
      -18,
      "Too many series compete for attention."
    ],
    [
      "twoTimes",
      -18,
      "Only two time points are available."
    ]
  ],
  "exclude": {
    "singleTime": "A trend needs at least two periods."
  }
}
```
