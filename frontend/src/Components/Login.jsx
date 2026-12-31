import { useState } from "react";
import App from "../App.jsx";

const API = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";
const plainFetch = window.fetch.bind(window);

// send the login with every request to our API, and nowhere else
function applyLogin(auth) {
  window.fetch = (url, options = {}) =>
    String(url).startsWith(API)
      ? plainFetch(url, { ...options, headers: { ...options.headers, Authorization: auth } })
      : plainFetch(url, options);
}

const saved = sessionStorage.getItem("auth");
if (saved) applyLogin(saved);

export default function Login() {
  const [ready, setReady] = useState(Boolean(saved));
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
    sessionStorage.setItem("auth", auth); // cleared when the tab closes
    applyLogin(auth);
    setReady(true);
  }

  if (ready) return <App />;
  return (
    <form onSubmit={submit} className="login">
      <h3>Alumnx AI Labs Assistant</h3>
      <input name="user" placeholder="Username" required />
      <input name="pass" type="password" placeholder="Password" required />
      <button>Log in</button>
      <p>{error}</p>
    </form>
  );
}