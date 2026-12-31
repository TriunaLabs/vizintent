# Organization chart

Reporting lines express formal responsibility within an organization.

## Example

Show the reporting structure of a regional team.

## Watch for

Label dotted-line relationships and keep vacant positions distinct from named people.

## Alternative

Use a swimlane to explain work ownership instead of a reporting structure.

## Selection rule

```json
{
  "id": "org-chart",
  "intents": {
    "reporting": 98,
    "hierarchy": 90
  },
  "mapping": {
    "manager": "from",
    "report": "to"
  },
  "requires": [
    "reporting-lines"
  ],
  "exclude": {
    "notTree": "Shared reports or cycles need a network or separate reporting views."
  }
}
```
