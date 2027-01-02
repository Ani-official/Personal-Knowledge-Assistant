import json

import httpx
import pytest

from app.services import rag


def sources(count: int) -> list[dict]:
    return [{"number": n, "text": f"text {n}"} for n in range(1, count + 1)]


@pytest.mark.parametrize(
    "answer,expected",
    [
        ("No citations.", [1, 2, 3, 4, 5, 6]),
        ("A [P2]. B [P9].", [1, 2, 3, 4, 5, 6, 9]),
        ("Together [P8, P10] or [P7][p9].", [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]),
        ("The paper's own [9], and an unknown [P99].", [1, 2, 3, 4, 5, 6]),
    ],
)
def test_evidence_keeps_the_strongest_and_the_cited(answer, expected):
    assert [s["number"] for s in rag.select_evidence(sources(10), answer)] == expected


async def test_passages_are_labelled_and_sent_before_the_answer(monkeypatch):
    sent = {}

    def respond(request: httpx.Request) -> httpx.Response:
        sent.update(json.loads(request.content))
        # The citation arrives in two pieces.
        deltas = ["Leave accrues monthly [P", "8]."]
        body = "".join(f"data: {json.dumps({'choices': [{'delta': {'content': d}}]})}\n\n" for d in deltas)
        return httpx.Response(200, text=body + "data: [DONE]\n\n")

    real_client = httpx.AsyncClient
    transport = httpx.MockTransport(respond)
    monkeypatch.setattr(httpx, "AsyncClient", lambda **kwargs: real_client(transport=transport))

    chunks = [s["text"] for s in sources(8)]
    events = [e async for e in rag.query_llm("q", chunks, "sk-test", "model", sources=sources(8))]

    assert "[P1]\ntext 1" in sent["messages"][1]["content"]
    assert "[P8]\ntext 8" in sent["messages"][1]["content"]

    assert events[-1] == "data: [DONE]\n\n"
    bodies = [json.loads(e.removeprefix("data: ")) for e in events[:-1]]
    evidence = [[s["number"] for s in b["sources"]] for b in bodies if "sources" in b]
    assert evidence == [[1, 2, 3, 4, 5, 6, 7, 8], [1, 2, 3, 4, 5, 6, 8]]
    assert "sources" in bodies[1] and "sources" in bodies[-1]
