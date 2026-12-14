// The username + password form, shared by the login and sign-up pages.
import { useState } from "react";

export default function AuthForm({ title, submitLabel, onSubmit, footer, validate = false }) {
  // "Controlled inputs": React state holds what's typed, and the inputs show it.
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault(); // stop the browser from reloading the page
    setError(null);
    setSubmitting(true);
    try {
      await onSubmit(username, password);
    } catch (err) {
      setError(err.message); // e.g. "Incorrect username or password"
      setSubmitting(false);
    }
    // On success the page navigates away, so there's nothing to reset.
  }

  // On the sign-up page, the browser checks the same rules as the API
  // before sending. The API still checks too: never trust the browser alone.
  const usernameRules = validate ? { minLength: 3, maxLength: 30, pattern: "[A-Za-z0-9_]+" } : {};
  const passwordRules = validate ? { minLength: 8, maxLength: 128 } : {};

  return (
    <section className="mx-auto max-w-sm rounded-xl bg-white p-6 shadow-sm">
      <h1 className="text-2xl font-bold text-pitch-900">{title}</h1>

      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        <label className="block">
          <span className="text-sm font-medium text-slate-700">Username</span>
          <input
            type="text"
            required
            autoComplete="username"
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            title={validate ? "3–30 letters, numbers or underscores" : undefined}
            className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 focus:border-pitch-600 focus:outline-none focus:ring-2 focus:ring-pitch-100"
            {...usernameRules}
          />
          {validate && <span className="mt-1 block text-xs text-slate-500">3–30 letters, numbers or _</span>}
        </label>

        <label className="block">
          <span className="text-sm font-medium text-slate-700">Password</span>
          <input
            type="password"
            required
            autoComplete={validate ? "new-password" : "current-password"}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 focus:border-pitch-600 focus:outline-none focus:ring-2 focus:ring-pitch-100"
            {...passwordRules}
          />
          {validate && <span className="mt-1 block text-xs text-slate-500">At least 8 characters</span>}
        </label>

        {error && (
          <p role="alert" className="rounded-md bg-red-50 p-3 text-sm text-red-700">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-md bg-pitch-700 px-4 py-2 font-semibold text-white hover:bg-pitch-800 disabled:opacity-60"
        >
          {submitting ? "Please wait…" : submitLabel}
        </button>
      </form>

      <p className="mt-4 text-center text-sm text-slate-600">{footer}</p>
    </section>
  );
}
