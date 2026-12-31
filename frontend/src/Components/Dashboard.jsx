import { useEffect, useState } from "react";

function Bars({ title, data }) {
  const max = Math.max(1, ...Object.values(data));
  return (
    <div className="card">
      <h3>{title}</h3>
      {Object.entries(data).map(([name, n]) => (
        <div key={name}>
          {name}: {n}
          <div className="bar" style={{ width: `${(n / max) * 100}%` }} />
        </div>
      ))}
    </div>
  );
}

export default function Dashboard({ api }) {
  const [s, setS] = useState(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    fetch(`${api}/stats`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then(setS)
      .catch(() => setError(true));
  }, [api]);
  if (!s) return <section>{error ? "Could not load the dashboard." : "Loading…"}</section>;
  return (
    <section>
      <div className="card"><h3>Estimated total cost: ${s.cost.toFixed(4)}</h3></div>
      <Bars title="Question types" data={s.question_types} />
      <Bars title="Sentiment" data={s.sentiment} />
      <Bars title="Feedback source" data={s.sources} />
      <Bars title="Tokens by stage" data={s.stages} />
      <div className="card">
        <h3>Conversations</h3>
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