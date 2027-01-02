import json

import httpx
import pytest
from sqlalchemy import select

from app.core import security
from app.models.user_api_key import UserAPIKey
from app.services import rag


def auth(email: str) -> dict:
    return {"Authorization": f"Bearer {security.create_access_token({'sub': email})}"}


async def test_deleting_a_key_removes_only_that_users_key(client, make_user, db_sessionmaker):
    for email in ("a@example.com", "b@example.com"):
        await make_user(email)
        res = await client.post("/api-key/", json={"api_key": f"sk-{email}"}, headers=auth(email))
        assert res.status_code == 200

    res = await client.delete("/api-key/", headers=auth("a@example.com"))
    assert res.status_code == 204

    status = await client.get("/api-key/status", headers=auth("a@example.com"))
    assert status.json() == {"has_key": False}
    async with db_sessionmaker() as session:
        rows = (await session.execute(select(UserAPIKey))).scalars().all()
    assert [row.email for row in rows] == ["b@example.com"]


async def test_deleting_when_there_is_no_key_succeeds(client, make_user):
    await make_user("a@example.com")
    res = await client.delete("/api-key/", headers=auth("a@example.com"))
    assert res.status_code == 204


async def test_a_stored_key_cannot_be_read_back(client, make_user):
    await make_user("a@example.com")
    await client.post("/api-key/", json={"api_key": "sk-secret"}, headers=auth("a@example.com"))
    res = await client.get("/api-key/", headers=auth("a@example.com"))
    assert res.status_code == 405
    assert "sk-secret" not in res.text


@pytest.mark.parametrize("status,key_rejected", [(401, True), (500, False)])
async def test_a_rejected_key_is_told_apart_from_other_model_errors(monkeypatch, status, key_rejected):
    real_client = httpx.AsyncClient
    transport = httpx.MockTransport(lambda request: httpx.Response(status, text="no"))
    monkeypatch.setattr(httpx, "AsyncClient", lambda **kwargs: real_client(transport=transport))

    events = [event async for event in rag.query_llm("q", ["context"], "sk-test", "model")]
    [error] = [event for event in events if '"error"' in event]
    assert json.loads(error.removeprefix("data: ")).get("key_rejected", False) is key_rejected
