import { useEffect, useRef, useState } from "react";
import "./App.css";
import Dashboard from "./Components/Dashboard";

const API = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";
const RATINGS = [["Happy", "😊"], ["Neutral", "😐"], ["Not happy", "🙁"]];
const STARTERS = ["What programs does Alumnx offer?", "When is the next cohort?", "Find React jobs"];
const time = (d) => new Date(d || Date.now()).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
const day = (d) => new Date(d || Date.now()).toLocaleDateString([], { day: "numeric", month: "short", year: "numeric" });

const rich = (line) =>
  line.split(/(\*\*[^*]+\*\*|https?:\/\/\S+)/).map((p, i) =>
    p.startsWith("**") ? <b key={i}>{p.slice(2, -2)}</b>
      : /^https?:/.test(p) ? <a key={i} href={p} target="_blank" rel="noreferrer">{p}</a> : p);

/* A block ending in a link is a job: show it as a card */
function Content({ text }) {
  return text.split(/\n\s*\n/).map((block, i) => {
    const lines = block.trim().split("\n");
    const link = lines[lines.length - 1];
    if (lines.length > 1 && /^https?:\/\/\S+$/.test(link)) {
      const head = lines[0].replace(/^\d+\.\s*/, "");
      const score = head.match(/\((\d+)\/100\)/)?.[1];
      const [title, company] = head.replace(/\s*\(\d+\/100\)/, "").split(/ - (?=[^-]*$)/);
      return (
        <div className="job" key={i}>
          <span className="jobicon">💼</span>
          <div className="jobinfo">
            <strong>{title}</strong>
            <small>{company}{score && <em>{score}% match</em>}</small>
            {lines.slice(1, -1).map((l, k) => <small key={k}>{l}</small>)}
          </div>
          <a href={link} target="_blank" rel="noreferrer">View Job ↗</a>
        </div>
      );
    }
    return (
      <div className="para" key={i}>
        {lines.map((l, k) => /^\s*[*-]\s+/.test(l)
          ? <div className="li" key={k}>{rich(l.replace(/^\s*[*-]\s+/, ""))}</div>
          : <div key={k}>{rich(l)}</div>)}
      </div>
    );
  });
}

const Skeleton = ({ n = 3 }) =>
  Array.from({ length: n }, (_, i) => <div key={i} className="skeleton" style={{ width: `${70 - (i % 3) * 15}%` }} />);

export default function App() {
  const [chats, setChats] = useState(null);
  const [activeId, setActiveId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(false);
  const [dash, setDash] = useState(false);
  const [open, setOpen] = useState(window.innerWidth > 760);
  const bottom = useRef(null);

  useEffect(() => {
    fetch(`${API}/conversations`).then((r) => (r.ok ? r.json() : [])).then(setChats).catch(() => setChats([]));
  }, []);
  useEffect(() => { bottom.current?.scrollIntoView({ behavior: "smooth" }); }, [messages, busy, dash]);

  const closeOnPhone = () => window.innerWidth <= 760 && setOpen(false);
  const say = (role, content) => setMessages((m) => [...m, { role, content, created_at: new Date() }]);

  async function refresh(id) {
    const res = await fetch(`${API}/conversations/${id}`);
    if (res.ok) setMessages((await res.json()).messages);
  }

  async function openChat(id) {
    if (busy) return;
    setDash(false);
    closeOnPhone();
    setActiveId(id);
    setMessages([]);
    if (!id) return;
    setBusy(true);
    setLoading(true);
    try { await refresh(id); } catch { say("assistant", "Could not load this chat."); }
    setLoading(false);
    setBusy(false);
  }

  async function request(path, options, shown, title) {
    setBusy(true);
    say("user", shown);
    try {
      const res = await fetch(`${API}${path}`, options);
      const data = await res.json();
      if (!res.ok) throw new Error(typeof data.detail === "string" ? data.detail : "");
      if (!activeId) {
        setActiveId(data.conversation_id);
        setChats((c) => [{ id: data.conversation_id, title: title.slice(0, 40) }, ...(c || [])]);
      }
      say("assistant", data.reply);
      await refresh(data.conversation_id);
    } catch (err) {
      say("assistant", err.message || "Something went wrong. Please try again.");
    }
    setBusy(false);
  }

  function send(message) {
    if (!message.trim() || busy) return;
    setText("");
    request("/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: message.trim(), conversation_id: activeId }),
    }, message.trim(), message.trim());
  }

  function upload(e) {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file || busy) return;
    const body = new FormData();
    body.append("file", file);
    if (activeId) body.append("conversation_id", activeId);
    request("/resume", { method: "POST", body }, `Uploaded resume: ${file.name}`, file.name);
  }

  async function rate(id, value) {
    const res = await fetch(`${API}/feedback`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message_id: id, conversation_id: activeId, value }),
    });
    if (res.ok) setMessages((m) => m.map((x) => (x.id === id ? { ...x, feedback: value } : x)));
  }

  return (
    <div className={`app ${open ? "open" : ""}`}>
      <aside>
        <button className="primary" onClick={() => openChat(null)}>＋ New chat</button>
        <button onClick={() => { setDash(true); closeOnPhone(); }}>📊 Dashboard</button>
        <small className="label">Recent chats</small>
        {!chats ? <Skeleton n={5} /> : chats.map((c) => (
          <button key={c.id} className={c.id === activeId && !dash ? "active" : ""} onClick={() => openChat(c.id)} title={c.title}>
            {c.title}
          </button>
        ))}
      </aside>
      <div className="backdrop" onClick={() => setOpen(false)} />
      <main>
        <header>
          <button onClick={() => setOpen(!open)} aria-label="Toggle sidebar">☰</button>
          {/* {dash && <button onClick={() => setDash(false)} aria-label="Back to chat">←</button>} */}
          <span className="avatar">A</span>
          <div>
            <b>{dash ? "Agent Analytics Dashboard" : "Alumnx AI Labs Assistant"}</b>
            <small>{dash ? "Interactions, sentiment, tokens and cost" : busy ? "typing…" : "online"}</small>
          </div>
        </header>
        {dash ? <Dashboard api={API} /> : <>
          <section className="chat">
            {loading && <Skeleton n={5} />}
            {!loading && !messages.length && (
              <div className="empty">
                <p>👋 Ask about Alumnx programs, find jobs, or upload your resume.</p>
                {STARTERS.map((s) => <button key={s} onClick={() => send(s)}>{s}</button>)}
              </div>
            )}
            {messages.map((m, i) => (
              <div className="row" key={i}>
                {(i === 0 || day(m.created_at) !== day(messages[i - 1].created_at)) && <span className="date">{day(m.created_at)}</span>}
                <div className={`bubble ${m.role}`}>
                  {m.role === "user" && m.content.startsWith("Uploaded resume: ")
                    ? <div className="file"><span>📄</span>{m.content.slice(17)}</div>
                    : <Content text={m.content} />}
                  <div className="stamp">{time(m.created_at)}{m.role === "user" && <i> ✓✓</i>}</div>
                  {m.role === "assistant" && m.id && (
                    <div className="meta">
                      {RATINGS.map(([v, icon]) => (
                        <button key={v} className={m.feedback === v ? "picked" : ""} onClick={() => rate(m.id, v)}>{icon} {v}</button>
                      ))}
                      {m.tokens_in != null && (
                        <details>
                          <summary>{m.tokens_in} in · {m.tokens_out} out · ${Number(m.cost_usd).toFixed(5)}</summary>
                          {m.stages?.map((t, k) => <div key={k}>{t.stage}: {t.in} in, {t.out} out, ${t.cost.toFixed(6)}</div>)}
                        </details>
                      )}
                    </div>
                  )}
                </div>
              </div>
            ))}
            {busy && !loading && <div className="bubble assistant wait"><Skeleton n={3} /></div>}
            <div ref={bottom} />
          </section>
          <form onSubmit={(e) => { e.preventDefault(); send(text); }}>
            <label title="Upload resume (PDF or DOCX)">📎<input type="file" accept=".pdf,.docx" onChange={upload} hidden /></label>
            <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Type a message" maxLength={2000} />
            <button disabled={busy || !text.trim()} aria-label="Send">➤</button>
          </form>
        </>}
      </main>
    </div>
  );
}