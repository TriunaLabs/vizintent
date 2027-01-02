# Chat with your data

[Open the sample conversation](https://triunalabs.github.io/vizintent/#chat) · [Start a new chat](https://triunalabs.github.io/vizintent/#chat/new) · [Ranking experiments](RANKING.md)

[Connected chat](CONVERSATION.md) adds live data sources and optional LLM planning in 0.12.0. This page covers guided chat. It runs a guided conversation, keeps the active table in the tab and renders a fresh SVG and JSON plan for each successful turn. It can collect missing inputs, change an encoding and reopen earlier results. It recognizes a limited set of English requests. It cannot retrieve account data, run SQL or answer arbitrary questions.

## Try it

In the weekly orders example, the initial question asks which weeks crossed the warning threshold. The selector offers a range band, a target line and a threshold line. LAYA picks the threshold line in both orders. The data shows that weeks 9, 11 and 12 reached or exceeded 100 orders. Click **Check range**, **Target sparkline** and **Trend only** to see different views of the same observations.

Or start a new chat and send these messages separately.

1. `Are we meeting our target?`
2. `14, 21, 16, 34, 29`
3. `20`
4. `Append 30, 42`
5. `Make it a sparkline against the target.`
6. `Range 15 to 30`

The first five readings have three at or above 20. Appending two more brings that count to five out of seven. You can also try `North: 12, West: 18, East: 15`, upload a CSV, TSV or JSON file, or paste a table with headers. Shift + Enter inserts a line. New tables replace the current data. Follow-ups apply to the current table even when you reopen an earlier chart.

Use up to 500 flat records and 24 columns. Use numbers or ISO dates for time. Named periods like January use row order. A list of numbers becomes an ordered series. Append is limited to consecutive numbered periods with constant references. A single target, warning or range applies to every period. For varying limits, provide the individual columns. Only use a standard deviation with the corresponding mean.

## How the decision works

1. A local parser recognizes the request and profiles the supplied columns. It asks for a measure, target or other reference when required. It has no external data connectors.
2. VizIntent identifies eligible visuals and ranks them with the deterministic rules. One eligible choice needs no model.
3. For multiple choices, the optional [LAYA](https://github.com/NandhaKishorM/laya) adapter sees a question and eligible descriptions in two orders. If the answers differ, require review, time out or fail validation, the deterministic ranking is retained. An explicit supported encoding takes priority over either ranking.
4. The selected key goes back through the VizIntent specification and renderer. The response shows the decision source and bindings. SVG and JSON exports correspond to the selected message.

**Recorded LAYA** means that the question and eligible descriptions matched one of 12 [locally measured examples](../playground/chat-recordings.json). Five of the 12 had order-dependent first choices. The public page runs the rules on your own rows and uses the recording only when the model input matches. Unmatched questions use rules. **Live LAYA** requires the optional local server. **VizIntent rules** means that the model was unnecessary, unavailable, overruled or deferred.

## Run with live LAYA

Use a checkout of the repository's main branch. The existing npm package and MCP server have no new dependencies. For a public-style replay, use `npm run dev --prefix playground` after the install steps below.

To run new model calls, use a separate Python environment with LAYA and the local English checkpoint described in the [ranking guide](RANKING.md). The tested version is LAYA 0.3.11. Replace the path with your snapshot directory.

```sh
npm ci
npm ci --prefix playground
npm run build --prefix playground
python playground/chat_server.py --checkpoint /path/to/55cf4c4ebb4ebe31b2550e8bdf3bd21b99753851
```

Open `http://127.0.0.1:4186/#chat`. The default device is CPU. Add `--device cuda` if supported. The server binds to loopback, uses local weights and exits after 30 idle minutes. Stop it with Ctrl+C, or set `--idle-minutes` to change the timeout. The browser sends only the question and eligible descriptions to the local model endpoint. It does not send the source table. The text of your question can itself include data. Loading a new sample, starting a new chat or reloading clears the active conversation. Download any results you want to keep.

## Reproduce the recordings

Run the following in the repository root after building the package. Use temporary paths for intermediate JSON files.

```sh
node playground/chat-prompts.mjs choices.json
python experiments/run_laya.py choices.json first.json --checkpoint /path/to/checkpoint --device cuda
python experiments/run_laya.py choices.json second.json --checkpoint /path/to/checkpoint --device cuda --reverse
node playground/chat-prompts.mjs first.json second.json playground/chat-recordings.json
node --test test/chat.test.mjs
```

The comparison target and the order-sensitivity test are documented for the shipped model revision. Review any changed predictions before committing new recordings.
