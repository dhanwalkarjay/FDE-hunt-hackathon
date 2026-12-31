import { useEffect, useRef, useState } from "react";
import "./App.css";
import Dashboard from "./Components/Dashboard";

const API = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";

export default function App() {
  const [chats, setChats] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [dash, setDash] = useState(false);
  const bottom = useRef(null);

  useEffect(() => {
    fetch(`${API}/conversations`)
      .then((r) => (r.ok ? r.json() : []))
      .then(setChats)
      .catch(() => {});
  }, []);
  useEffect(() => { bottom.current?.scrollIntoView(); }, [messages, busy]);

  async function refresh(id) {
    const res = await fetch(`${API}/conversations/${id}`);
    if (res.ok) setMessages((await res.json()).messages);
  }

  async function rate(id, value) {
    const res = await fetch(`${API}/feedback`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message_id: id, conversation_id: activeId, value }),
    });
    if (res.ok) setMessages((m) => m.map((x) => (x.id === id ? { ...x, feedback: value } : x)));
  }

  async function openChat(id) {
    if (busy) return;
    setActiveId(id);
    setMessages([]);
    if (!id) return;
    setBusy(true);
    try {
      const res = await fetch(`${API}/conversations/${id}`);
      if (!res.ok) throw new Error();
      setMessages((await res.json()).messages);
    } catch {
      setMessages([{ role: "assistant", content: "Could not load this chat." }]);
    }
    setBusy(false);
  }

  async function send(e) {
    e.preventDefault();
    const message = text.trim();
    if (!message || busy) return;
    setText("");
    setBusy(true);
    setMessages((m) => [...m, { role: "user", content: message }]);
    try {
      const res = await fetch(`${API}/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message, conversation_id: activeId }),
      });
      if (!res.ok) throw new Error();
      const data = await res.json();
      if (!activeId) {
        setActiveId(data.conversation_id);
        setChats((c) => [{ id: data.conversation_id, title: message.slice(0, 40) }, ...c]);
      }
      setMessages((m) => [...m, { role: "assistant", content: data.reply }]);
      await refresh(data.conversation_id);
    } catch {
      setMessages((m) => [...m, { role: "assistant", content: "Something went wrong. Please try again." }]);
    }
    setBusy(false);
  }

  async function upload(e) {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file || busy) return;
    setBusy(true);
    setMessages((m) => [...m, { role: "user", content: `Uploaded resume: ${file.name}` }]);
    const body = new FormData();
    body.append("file", file);
    if (activeId) body.append("conversation_id", activeId);
    try {
      const res = await fetch(`${API}/resume`, { method: "POST", body });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail);
      if (!activeId) {
        setActiveId(data.conversation_id);
        setChats((c) => [{ id: data.conversation_id, title: file.name.slice(0, 40) }, ...c]);
      }
      setMessages((m) => [...m, { role: "assistant", content: data.reply }]);
      await refresh(data.conversation_id);
    } catch (err) {
      setMessages((m) => [...m, { role: "assistant", content: err.message || "Upload failed." }]);
    }
    setBusy(false);
  }

  return (
    <div className="app">
      <aside>
        <button onClick={() => setDash(!dash)}>{dash ? "← Back to chat" : "📊 Dashboard"}</button>
        <button onClick={() => openChat(null)}>+ New chat</button>
        {chats.map((c) => (
          <button key={c.id} className={c.id === activeId ? "active" : ""} onClick={() => openChat(c.id)}>
            {c.title}
          </button>
        ))}
      </aside>
      <main>
        <header>Alumnx AI Labs Assistant</header>
        {dash ? <Dashboard api={API} /> : <>
        <section>
          {messages.map((m, i) => (
            <div key={i} className={`bubble ${m.role}`}>
              {m.content.split(/(https?:\/\/\S+)/).map((part, j) =>
                j % 2 ? <a key={j} href={part} target="_blank" rel="noreferrer">{part}</a> : part
              )}
              {m.role === "assistant" && m.id && (
                <div className="meta">
                  {["Happy", "Neutral", "Not happy"].map((v) => (
                    <button key={v} className={m.feedback === v ? "picked" : ""} onClick={() => rate(m.id, v)}>{v}</button>
                  ))}
                  {m.tokens_in != null && <span>{m.tokens_in} in, {m.tokens_out} out, ${Number(m.cost_usd).toFixed(5)}</span>}
                  {m.stages && (
                    <details>
                      <summary>by stage</summary>
                      {m.stages.map((t, k) => (
                        <div key={k}>{t.stage}: {t.in} in, {t.out} out, ${t.cost.toFixed(6)}</div>
                      ))}
                    </details>
                  )}
                </div>
              )}
            </div>
          ))}
          {busy && <div className="bubble assistant">typing…</div>}
          <div ref={bottom} />
        </section>
        <form onSubmit={send}>
          <label className="attach" title="Upload resume">
            📎
            <input type="file" accept=".pdf,.docx" onChange={upload} hidden />
          </label>
          <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Type a message" maxLength={2000} />
          <button disabled={busy}>Send</button>
        </form>
        </>}
      </main>
    </div>
  );
}