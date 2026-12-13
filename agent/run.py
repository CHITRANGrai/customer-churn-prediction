"""Run the graph on the sample questions and write public/traces.json."""

from __future__ import annotations

import json
from pathlib import Path

from agent.graph import build_graph

ROOT = Path(__file__).resolve().parents[1]


def main() -> None:
    questions = json.loads((ROOT / "agent" / "questions.json").read_text(encoding="utf-8"))
    out = ROOT / "public" / "traces.json"
    traces = json.loads(out.read_text(encoding="utf-8")) if out.exists() else []
    done = {row["id"] for row in traces if row.get("model") or row.get("handoff")}
    app = build_graph()
    for item in questions:
        if item["id"] in done:
            continue
        state = app.invoke(
            {
                "question": item["text"],
                "intent": "",
                "scores": {},
                "handoff": False,
                "fact": None,
                "draft": "",
                "model": "",
                "checks": {},
                "passed": False,
            }
        )
        path = ["classify", "handoff"] if state["handoff"] else ["classify", "retrieve", "draft", "check"]
        traces.append(
            {
                "id": item["id"],
                "question": item["text"],
                "path": path,
                "intent": state["intent"],
                "scores": state["scores"],
                "handoff": state["handoff"],
                "fact": state["fact"],
                "draft": state["draft"],
                "model": state.get("model", ""),
                "checks": state["checks"],
                "passed": state["passed"],
            }
        )
        out.write_text(json.dumps(traces, indent=2), encoding="utf-8")
        print(item["id"], "handoff" if state["handoff"] else state.get("model"), "pass" if state["passed"] else "fail", flush=True)
    failed = [row["id"] for row in traces if not row["handoff"] and not row["passed"]]
    print(f"traces {len(traces)} failed {failed}")
    if failed:
        raise SystemExit(1)


if __name__ == "__main__":
    main()
