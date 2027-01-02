"""Optional local LAYA runner. No network, training, or model weights in npm."""
import argparse
import importlib.metadata
import json
import os
from pathlib import Path
import sys
from time import perf_counter

os.environ["HF_HUB_OFFLINE"] = "1"
os.environ["TRANSFORMERS_OFFLINE"] = "1"
os.environ["HF_HUB_DISABLE_TELEMETRY"] = "1"

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("requests", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--checkpoint", type=Path, required=True)
    parser.add_argument("--reverse", action="store_true", help="Reverse candidates and map results back to the original labels")
    parser.add_argument("--device", choices=["cpu", "cuda"], default="cpu")
    args = parser.parse_args()
    data = json.loads(args.requests.read_text(encoding="utf-8-sig"))
    if data["schema"] != "vizintent-choices/1":
        parser.error("Expected VizIntent ranking requests")
    if not (args.checkpoint / "model.safetensors").is_file():
        parser.error("Supply a local LAYA English checkpoint directory")
    import torch
    import laya
    torch.set_num_threads(min(4, torch.get_num_threads()))
    torch.manual_seed(42)
    start = perf_counter()
    agent = laya.Agent(str(args.checkpoint.resolve()), device=args.device)
    print("Loaded checkpoint in %.1fs" % (perf_counter()-start), file=sys.stderr, flush=True)
    output = {
        "schema": "vizintent-predictions/1", "version": data["version"],
        "model": "convaiinnovations/laya", "revision": args.checkpoint.name,
        "laya": importlib.metadata.version("laya"), "device": args.device,
        "predictions": {}
    }
    if args.reverse:
        output["reversed"] = True
    for i, item in enumerate(data["requests"]):
        choice = item["choice"]
        criteria = choice["criteria"]
        if args.reverse:
            flipped = dict(zip(criteria, reversed(criteria)))
            choice = {**choice, "criteria": {k: criteria[v] for k, v in flipped.items()}}
        start = perf_counter()
        result = agent.predict(item["question"], {"visual": choice})["answers"]["visual"]
        elapsed = round((perf_counter()-start)*1000, 2)
        row = {"choice": result["choice"], "probabilities": result["probabilities"], "ms": elapsed}
        if args.reverse:
            row["choice"] = flipped[row["choice"]]
            row["probabilities"] = {flipped[k]: p for k, p in row["probabilities"].items()}
        if result.get("abstain") or result.get("route") == "review":
            row["abstain"] = True
        output["predictions"][item["id"]] = row
        if i % 25 == 0 or i+1 == len(data["requests"]):
            print(f"{i+1}/{len(data['requests'])} in {perf_counter()-run_start:.1f}s", file=sys.stderr, flush=True)
    args.output.write_text(json.dumps(output, ensure_ascii=False, allow_nan=False,
                                      separators=(",", ":"))+"\n", encoding="utf-8")

if __name__ == "__main__":
    run_start = perf_counter()
    main()
