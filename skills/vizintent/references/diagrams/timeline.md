# Timeline

Dated markers reveal the order and spacing of events.

## Example

Mark product releases and launch milestones.

## Watch for

Choose a proportional time axis or clearly mark a schematic sequence. Show approximate dates honestly.

## Alternative

Use a Gantt chart for known durations or a line chart for changing measurements.

## Selection rule

```json
{
  "id": "timeline",
  "intents": {
    "chronology": 96,
    "schedule": 72
  },
  "mapping": {
    "event": "step",
    "position": "time"
  }
}
```
