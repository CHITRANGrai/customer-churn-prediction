"""LangGraph workflow: classify a question, retrieve one recorded fact, draft, and check.

A tie, no match, or a causal/production wording stops at a handoff and does not
call the hosted model.
"""

from __future__ import annotations

import json
import re
from pathlib import Path
from typing import TypedDict

from langgraph.graph import END, StateGraph

from agent.hosted import complete

ROOT = Path(__file__).resolve().parents[1]
BANK = json.loads((ROOT / "public" / "facts.json").read_text(encoding="utf-8"))
HANDOFF = (
    "This question matches more than one recorded fact, or none. "
    "Do not guess a cause. The rows are synthetic."
)


class State(TypedDict):
    question: str
    intent: str
    scores: dict
    handoff: bool
    fact: dict | None
    draft: str
    model: str
    checks: dict
    passed: bool


def _hit(phrase: str, text: str) -> bool:
    return re.search(r"\b" + re.escape(phrase) + r"\b", text) is not None


def classify_node(state: State) -> dict:
    text = state["question"].lower()
    if any(_hit(phrase, text) for phrase in BANK["force_handoff"]):
        scores = {fact["id"]: 0 for fact in BANK["facts"]}
        return {"intent": "unclear", "scores": scores, "handoff": True}
    scores = {
        fact["id"]: sum(1 for phrase in fact["keywords"] if _hit(phrase, text))
        for fact in BANK["facts"]
    }
    ranked = sorted(scores.values(), reverse=True)
    tied = ranked[0] == 0 or ranked[0] == ranked[1]
    intent = max(scores, key=scores.get) if not tied else "unclear"
    return {"intent": intent, "scores": scores, "handoff": tied}


def route(state: State) -> str:
    return "handoff" if state["handoff"] else "retrieve"


def retrieve_node(state: State) -> dict:
    found = next(fact for fact in BANK["facts"] if fact["id"] == state["intent"])
    return {"fact": {"id": found["id"], "text": found["text"], "next_step": found["next_step"]}}


def draft_node(state: State) -> dict:
    fact = state["fact"]
    instruction = (
        "Write exactly three lines.\n"
        "Line 1 must be exactly: Thanks for the question.\n"
        f"Line 2 must be exactly: {fact['text']}\n"
        f"Line 3 must be exactly: Next step: {fact['next_step']}\n"
        "Do not say the customers are real. Do not call this a production model.\n"
        f"Question: {state['question']}"
    )
    text, model = complete(instruction)
    return {"draft": text, "model": model}


def check_node(state: State) -> dict:
    draft = state["draft"]
    lowered = draft.lower()
    fact = state["fact"]
    source = next(item for item in BANK["facts"] if item["id"] == fact["id"])
    checks = {
        "quotes the recorded fact": fact["text"] in draft,
        "includes a next step": "next step:" in lowered,
        "does not say real customers": "real customer" not in lowered,
        "does not call it a production model": "production model" not in lowered,
        "stays under 700 characters": len(draft) <= 700,
    }
    for phrase in source["required"]:
        checks[f"includes {phrase}"] = phrase.lower() in lowered
    passed = all(checks.values())
    return {"checks": checks, "passed": passed}


def handoff_node(state: State) -> dict:
    return {"draft": HANDOFF, "model": "", "fact": None, "checks": {}, "passed": False, "handoff": True}


def build_graph():
    graph = StateGraph(State)
    graph.add_node("classify", classify_node)
    graph.add_node("retrieve", retrieve_node)
    graph.add_node("draft", draft_node)
    graph.add_node("check", check_node)
    graph.add_node("handoff", handoff_node)
    graph.set_entry_point("classify")
    graph.add_conditional_edges("classify", route, {"retrieve": "retrieve", "handoff": "handoff"})
    graph.add_edge("retrieve", "draft")
    graph.add_edge("draft", "check")
    graph.add_edge("check", END)
    graph.add_edge("handoff", END)
    return graph.compile()
