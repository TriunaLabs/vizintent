# Gantt chart

Bars on a common time scale reveal overlaps and task duration.

## Example

Compare parallel phases in a renovation plan.

## Watch for

Mark milestones clearly. Draw dependencies only when the schedule specifies them.

## Alternative

Use a timeline for events with no duration.

## Selection rule

```json
{
  "id": "gantt",
  "intents": {
    "schedule": 97,
    "chronology": 84
  },
  "mapping": {
    "task": "step",
    "start": "start",
    "end": "end",
    "lane": "owner?"
  },
  "exclude": {
    "reversedDates": "A task ends before its start."
  }
}
```
