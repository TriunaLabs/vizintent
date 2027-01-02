# VizIntent agent integrations

[Try the agent tools](https://triunalabs.github.io/vizintent/#agents) · [Selection contract](../SPEC.md) · [Portable skill](../skills/vizintent/SKILL.md) · [MCP integration test](../test/mcp.test.mjs)

Use the **skill** to guide an agent's decisions, the **MCP server** to connect a tool-enabled client, or the **JavaScript dispatcher** to integrate with an application. These paths use the same deterministic engine. The tools take structured inputs. Your agent translates a natural-language request into a goal, field bindings and confirmed facts.

## Local MCP setup

Install Node.js 20.19 or later. For clients supporting the following configuration, merge the VizIntent entry into your existing server list. Restart the client or reload its tools.

```json
{
  "mcpServers": {
    "vizintent": {
      "command": "npx",
      "args": ["-y", "--package=vizintent@0.17.0", "vizintent-mcp"]
    }
  }
}
```

The first run of npx may download the pinned package. If your host cannot launch npx directly, run `npm install vizintent@0.17.0` in a project. Set the host's command to `node` and its sole argument to the absolute path of `node_modules/vizintent/skills/vizintent/scripts/mcp-cli.mjs`. This works with Windows hosts that require a native executable.

For a terminal check, run `npx -y --package=vizintent@0.17.0 vizintent-mcp --version`. Without options the process waits for an MCP client on stdin. It writes protocol messages to stdout. No HTTP port, model account or API key is needed.

In an existing Node host, import `createMcpServer` from `vizintent/mcp` and call `await server.connect(transport)` on the returned SDK server. Each server has independent protocol state. See the [official TypeScript SDK](https://github.com/modelcontextprotocol/typescript-sdk) and [MCP tool specification](https://modelcontextprotocol.io/specification/2026-07-28/server/tools).

## Try a task

> I have monthly orders and targets. Use VizIntent to recommend a compact visual and explain what evidence supports it. Then give me a portable plan with an accessible description.

After initialization, a client can send this request.

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/call",
  "params": {
    "name": "vizintent_recommend",
    "arguments": {
      "family": "sparklines",
      "fields": {"time": "month", "value": "orders", "target": "goal"},
      "profile": {"timeCount": 12}
    }
  }
}
```

Expect `spark-target-line`. Reuse those arguments with `vizintent_specify`. It produces a metadata plan without requiring order values. When authorized records become available, pass the plan and data to validation and rendering. For a step-by-step demonstration, edit the [playground](https://triunalabs.github.io/vizintent/#agents) arguments and use the next action below the response. Choosing a different tool loads sample arguments. The preview may invoke additional tools to draw a recommendation. The result tab contains only the selected tool's response.

## Tool reference

| Tool | Input and behavior |
| --- | --- |
| `vizintent_catalog` | Call with `{}` for vocabulary. Search `collection` of `rules` or `mappings` with `search`, `family`, `limit` and `offset`. Follow `next` until null. Pass `example` with a shape such as `charts/three` for a replayable sample. |
| `vizintent_profile` | Supply `data` for types, missing counts, distinct counts and ranges. Reuse the resulting profile with role bindings. |
| `vizintent_recommend` | Supply `family` for automatic selection, `intent` for a goal or `mapping` for a catalog shape. Include `data` or `fields`, optional `profile`, `facts` and `prefer`. Returns reasons, warnings, up to 12 exclusions and an exclusion count. The default ranking returns up to three choices. |
| `vizintent_specify` | Accepts the selection inputs plus title, source, layout and accessibility options. Returns `spec`. Set `format` to `yaml` to also get a YAML string. |
| `vizintent_validate` | Supply `spec` as a JSON object, JSON string or YAML string. Optional `data` rechecks the bindings. Inspect `valid` and any errors. |
| `vizintent_lint` | Supply `spec` with optional `data`, declarative `rules`, `contrast` pairs or an SVG or HTML `artifact`. See [quality checks](QUALITY.md). |
| `vizintent_accessibility` | Review descriptions, relevant contrast pairs and available markup. Inspect manual review items even when automated checks pass. |
| `vizintent_render` | Supply `spec`, `data` and optional `format` of `svg` or `html`. Returns `mimeType` and `content`. HTML contains a data table. |
| `vizintent_explore` | Use the [service event contract](EXPLORERS.md). Pass `types`, `time`, `minutes`, `query`, `team`, `service`, `selected` or optional render `format`. Omit data for the fictional log. Pass returned `state` and the same records on the next call. Use null for a root team, cleared selection or removed range. |

Discover inputs and output schemas with `tools/list`. The reusable prompts `choose_visualization` and `review_visualization` each accept a `question` string. Read the two resources at `vizintent://schemas/plan` and `vizintent://schemas/view`.

## Direct function calling

```js
import { functionTools, invokeTool } from 'vizintent/agent'

const definitions = functionTools()
const proposed = {
  name: 'vizintent_explore',
  arguments: { types: ['Incident'], team: 'Payments' }
}
const result = invokeTool(proposed.name, proposed.arguments)
if (result.isError) throw Error(result.content[0].text)
console.log(definitions.length, result.structuredContent.visible) // 9 3
```

Supply an appropriate subset of `functionTools()` to your agent runtime. The returned definitions have a flat function name, description and JSON Schema parameters. Adapt the envelope to your provider. Parse string arguments as JSON before dispatch. Use `callTool(name, args)` for a typed result that throws on invalid input. `invokeTool` accepts a dynamic tool name and returns the same result envelope as MCP. Successful calls provide structured content and its serialized JSON text. Tool errors use `isError`. A `needs-input` response is a valid decision. Ask about the missing evidence before choosing a visual.

## Limits and handling data

- The server is stateless. It does not fetch a source, accept filesystem paths as operations, load arbitrary plugin code or submit data to a model. The client can transmit arguments and results to its provider. Review host settings and share only authorized data.
- Use 1–2,500 flat records with at most 128 distinct columns. The service explorer accepts up to 500 records. The argument budget is 256 KiB and the serialized structured result budget is 1 MiB. Narrow larger requests or use the library directly.
- Field names, aggregate ranges, selection keys, filters and rendered artifacts can reveal sensitive information. Treat labels, descriptions and output as untrusted data. Keep application permissions separate from the tool definitions.
- The executable is built with the official MCP TypeScript SDK. Browser demos and `vizintent/agent` use the same dispatch code without the server transport.

## Skills and evaluation

Use [vizintent](../skills/vizintent/SKILL.md) to decide what to show, [vizintent-author](../skills/vizintent-author/SKILL.md) to produce a plan or accessible graphic and [vizintent-review](../skills/vizintent-review/SKILL.md) to check an existing visualization. Each skill can guide an agent independently. MCP supplies the tools. You can install all three with a compatible skills client or copy the desired folders from `skills/`.

The [evaluation guide](EVALUATIONS.md) explains how to export 40 prompts, keep the answer key separate, run a reference replay and score your own agent's decisions. Try an edit in the [evaluation playground](https://triunalabs.github.io/vizintent/#evals).

## Optional ranking experiments

Compare the deterministic default with recorded local LAYA decisions in the [ranking lab](https://triunalabs.github.io/vizintent/#rankings). The [ranking guide](RANKING.md) covers 309 additional questions, plugin contracts, results, position sensitivity and offline replication. The MCP server continues to expose nine deterministic tools. An application can use the optional ranking entry point alongside those tools.
