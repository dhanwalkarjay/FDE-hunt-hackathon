import os
import uuid

from fastapi import Depends, FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from analytics import router
from agent import ask
from auth import require_login
from common import db
from resume import recommend

app = FastAPI(dependencies=[Depends(require_login)])
app.include_router(router)


def usage_rows(cid, after=0):
    return (db.table("token_usage").select("*").eq("conversation_id", cid)
            .gt("id", after).order("id", desc=True).execute().data)


def with_cost(cid, work):
    """Run one query and attach its tokens and cost to the reply."""
    before = usage_rows(cid)
    reply = work()
    new = usage_rows(cid, before[0]["id"] if before else 0)
    last = (db.table("messages").select("id").eq("conversation_id", cid)
            .eq("role", "assistant").order("id", desc=True).limit(1).execute().data)
    db.table("messages").update({
        "tokens_in": sum(u["input_tokens"] for u in new),
        "tokens_out": sum(u["output_tokens"] for u in new),
        "cost_usd": sum(float(u["cost_usd"]) for u in new),
        "stages": [{"stage": u["stage"], "in": u["input_tokens"], "out": u["output_tokens"],
                    "cost": float(u["cost_usd"])} for u in reversed(new)],
    }).eq("id", last[0]["id"]).execute()
    return reply
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "https://fde-hunt-hackathon.vercel.app",
        os.environ.get("FRONTEND_URL", ""),
    ],
    allow_methods=["*"],
    allow_headers=["*"],
)


class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=2000)
    conversation_id: uuid.UUID | None = None


@app.post("/chat")
def chat(req: ChatRequest):
    conversation_id = str(req.conversation_id or uuid.uuid4())
    reply = with_cost(conversation_id, lambda: ask(conversation_id, req.message))
    return {"conversation_id": conversation_id, "reply": reply}


@app.get("/conversations/{conversation_id}")
def history(conversation_id: uuid.UUID):
    rows = (db.table("messages").select("id,role,content,created_at,feedback,tokens_in,tokens_out,cost_usd,stages")
            .eq("conversation_id", str(conversation_id))
            .order("id").execute().data)
    return {"messages": rows}


@app.post("/resume")
def resume(file: UploadFile = File(...), conversation_id: uuid.UUID | None = Form(None)):
    data = file.file.read(5 * 1024 * 1024 + 1)  # read in memory, never saved by us
    if len(data) > 5 * 1024 * 1024:
        raise HTTPException(400, "The file is larger than 5 MB.")
    cid = str(conversation_id or uuid.uuid4())
    try:
        reply = with_cost(cid, lambda: recommend(cid, file.filename, data))
    except ValueError as e:
        raise HTTPException(400, str(e))
    asked = (db.table("messages").select("id").eq("conversation_id", cid)
             .eq("role", "user").order("id", desc=True).limit(1).execute().data)
    db.table("messages").update({"question_type": "Job Opportunities"}).eq("id", asked[0]["id"]).execute()
    return {"conversation_id": cid, "reply": reply}


@app.get("/login")
def login():
    return {"ok": True}


@app.get("/conversations")
def conversations():
    rows = (db.table("messages").select("conversation_id,content")
            .eq("role", "user").order("id").execute().data)
    titles = {}
    for r in rows:
        titles.setdefault(r["conversation_id"], r["content"][:40])
    return [{"id": k, "title": v} for k, v in reversed(list(titles.items()))]