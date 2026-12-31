import uuid

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from ask import ask
from common import db
from resume import recommend

app = FastAPI()
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],  # your React dev server
    allow_methods=["*"],
    allow_headers=["*"],
)


class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=2000)
    conversation_id: uuid.UUID | None = None


@app.post("/chat")
def chat(req: ChatRequest):
    conversation_id = str(req.conversation_id or uuid.uuid4())
    reply = ask(conversation_id, req.message)
    return {"conversation_id": conversation_id, "reply": reply}


@app.get("/conversations/{conversation_id}")
def history(conversation_id: uuid.UUID):
    rows = (db.table("messages").select("role,content,created_at")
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
        reply = recommend(cid, file.filename, data)
    except ValueError as e:
        raise HTTPException(400, str(e))
    return {"conversation_id": cid, "reply": reply}