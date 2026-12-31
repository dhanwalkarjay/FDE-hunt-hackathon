import { useEffect, useState } from "react";

const COLORS = { Happy: "#16a34a", Neutral: "#facc15", "Not happy": "#ef4444" };
const sum = (o) => Object.values(o).reduce((a, b) => a + b, 0);
const pct = (n, total) => (total ? Math.round((n / total) * 100) : 0);

function Bars({ title, data }) {
  const total = sum(data);
  return (
    <div className="card">
      <h3>{title}</h3>
      {Object.entries(data).sort((a, b) => b[1] - a[1]).map(([name, n]) => (
        <div className="barrow" key={name}>
          <span>{name}</span>
          <div className="track"><div style={{ width: `${pct(n, total)}%` }} /></div>
          <b>{pct(n, total)}%</b>
        </div>
      ))}
    </div>
  );
}

function Sentiment({ data }) {
  const total = sum(data);
  let at = 0;
  const slices = Object.entries(COLORS).map(([k, c]) => `${c} ${at}% ${(at += total ? ((data[k] || 0) / total) * 100 : 0)}%`);
  return (
    <div className="card">
      <h3>Sentiment distribution</h3>
      <div className="donutwrap">
        <div className="donut" style={{ background: total ? `conic-gradient(${slices})` : "#eee" }}>
          <div><b>{total}</b><small>responses</small></div>
        </div>
        <div>{Object.entries(COLORS).map(([k, c]) => <div key={k}><i style={{ background: c }} />{k} <b>{pct(data[k] || 0, total)}%</b></div>)}</div>
      </div>
    </div>
  );
}

function Trend({ data }) {
  const maxT = Math.max(1, ...data.map((d) => d.tokens));
  const maxC = Math.max(1e-9, ...data.map((d) => d.cost));
  return (
    <div className="card wide2">
      <h3>Token usage and cost trend</h3>
      <small>Bars: tokens. Label: estimated cost (USD).</small>
      <div className="trend">
        {data.map((d) => (
          <div key={d.day} title={`${d.tokens} tokens, $${d.cost.toFixed(5)}`}>
            <small>${d.cost.toFixed(4)}</small>
            <div style={{ height: `${(d.tokens / maxT) * 110}px`, opacity: 0.4 + (d.cost / maxC) * 0.6 }} />
            <small>{d.day.slice(5)} · {(d.tokens / 1000).toFixed(1)}k</small>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function Dashboard({ api }) {
  const [s, setS] = useState(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    fetch(`${api}/stats`).then((r) => (r.ok ? r.json() : Promise.reject())).then(setS).catch(() => setError(true));
  }, [api]);

  if (error) return <section className="dash">Could not load the dashboard.</section>;
  if (!s) return <section className="dash">{[1, 2, 3, 4, 5, 6].map((i) => <div key={i} className="skeleton block" />)}</section>;

  const kpis = [["💬", "Total conversations", s.total_conversations], ["🗨️", "Total queries", s.total_queries],
    ["🧮", "Total tokens", s.total_tokens.toLocaleString()], ["💲", "Estimated cost", `$${s.cost.toFixed(4)}`]];
  return (
    <section className="dash">
      {kpis.map(([icon, label, value]) => (
        <div className="card kpi" key={label}><span>{icon}</span><div><small>{label}</small><b>{value}</b></div></div>
      ))}
      <Bars title="Question types" data={s.question_types} />
      <Sentiment data={s.sentiment} />
      <Bars title="Feedback source" data={s.sources} />
      <Trend data={s.trend} />
      <div className="card wide2">
        <h3>Recent conversations</h3>
        <div className="scroll">
          <table>
            <thead><tr><th>User question</th><th>Feedback</th><th>Sentiment source</th><th>Tokens (in / out)</th><th>Cost</th></tr></thead>
            <tbody>
              {s.recent.map((r) => (
                <tr key={r.id}>
                  <td>{r.question}</td>
                  <td style={{ color: r.sentiment === "Neutral" ? "#a16207" : COLORS[r.sentiment] }}>{r.sentiment || "pending"}</td>
                  <td>{r.sentiment_source || "-"}</td>
                  <td>{r.tokens_in ?? "-"} / {r.tokens_out ?? "-"}</td>
                  <td>{r.cost_usd != null ? `$${Number(r.cost_usd).toFixed(5)}` : "-"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <div className="card wide4">
        <h3>Per conversation</h3>
        {s.conversations.map((c) => (
          <details key={c.id}>
            <summary>{c.id.slice(0, 8)}: {c.questions} questions, {c.tokens_in} in, {c.tokens_out} out, ${c.cost.toFixed(5)}</summary>
            <div>Stages: {Object.entries(c.stages).map(([k, v]) => `${k} ${v}`).join(", ")}</div>
            <div>Sentiment: {Object.entries(c.sentiment).map(([k, v]) => `${k} ${v}`).join(", ") || "not judged yet"}</div>
          </details>
        ))}
      </div>
    </section>
  );
}