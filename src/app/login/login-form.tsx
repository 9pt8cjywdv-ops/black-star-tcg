"use client";

import { useActionState, useState } from "react";
import { signIn, signUp } from "./actions";

export function LoginForm({ next, passwordless }: { next: string; passwordless: boolean }) {
  const [mode, setMode] = useState<"in" | "up">("in");
  const [inState, inAction, inPending] = useActionState(signIn, null);
  const [upState, upAction, upPending] = useActionState(signUp, null);
  const state = mode === "in" ? inState : upState;
  const pending = inPending || upPending;

  return (
    <form action={mode === "in" ? inAction : upAction} className="card flex flex-col gap-4 p-6">
      <input type="hidden" name="next" value={next} />
      {(mode === "up" || passwordless) && (
        <label className="label">
          Name{passwordless ? " (shown masked on bids)" : ""}
          <input name="fullName" autoComplete="name" required={mode === "up"} className="field" />
        </label>
      )}
      <label className="label">
        Email
        <input name="email" type="email" required autoComplete="email" className="field" />
      </label>
      {!passwordless && (
        <label className="label">
          Password
          <input
            name="password"
            type="password"
            required
            minLength={8}
            autoComplete={mode === "in" ? "current-password" : "new-password"}
            className="field"
          />
        </label>
      )}
      {state?.error && <p role="alert" className="text-sm text-danger">{state.error}</p>}
      {state?.message && <p role="status" className="text-sm text-cyan">{state.message}</p>}
      <button type="submit" disabled={pending} className="btn-gold h-12">
        {pending ? "Please wait…" : mode === "in" ? "Sign in" : "Create account"}
      </button>
      {!passwordless && (
        <button type="button" onClick={() => setMode(mode === "in" ? "up" : "in")} className="text-sm text-gold underline">
          {mode === "in" ? "New here? Create an account" : "Already have an account? Sign in"}
        </button>
      )}
    </form>
  );
}
