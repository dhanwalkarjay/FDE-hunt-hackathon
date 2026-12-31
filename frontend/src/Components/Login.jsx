import { useState } from "react";
import App from "../App.jsx";

const API = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";
const plainFetch = window.fetch.bind(window);

export default function Login() {
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");

  async function submit(e) {
    e.preventDefault();
    const { user, pass } = e.target.elements;
    const auth = "Basic " + btoa(`${user.value}:${pass.value}`);
    setError("Checking… the server may take a minute to wake up.");
    try {
      const res = await plainFetch(`${API}/login`, { headers: { Authorization: auth } });
      if (!res.ok) return setError("Wrong username or password.");
    } catch {
      return setError("Cannot reach the server.");
    }
    // send the login with every request to our API, and nowhere else
    window.fetch = (url, options = {}) =>
      String(url).startsWith(API)
        ? plainFetch(url, { ...options, headers: { ...options.headers, Authorization: auth } })
        : plainFetch(url, options);
    setReady(true);
  }

  if (ready) return <App />;
  return (
    <form onSubmit={submit} style={{ display: "grid", gap: 10, maxWidth: 280, margin: "20vh auto", padding: 16 }}>
      <h3>Alumnx AI Labs Assistant</h3>
      <input name="user" placeholder="Username" required style={{ border: "1px solid #ccc", padding: 10 }} />
      <input name="pass" type="password" placeholder="Password" required style={{ border: "1px solid #ccc", padding: 10 }} />
      <button style={{ padding: 10 }}>Log in</button>
      <p>{error}</p>
    </form>
  );
}