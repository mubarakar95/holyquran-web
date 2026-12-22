"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import Qalam from "@/components/glass/Qalam";
import { IconButton, LitButton, Segments } from "@/components/glass/kit";

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  onAuth: (user: { id: string; email: string }) => void;
}

export default function AuthModal({ open, onClose, onAuth }: AuthModalProps) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [mode, setMode] = useState<"signin" | "signup" | "magic">("signin");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  if (!open) return null;

  const supabase = createClient();

  async function handleEmailAuth(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    setMessage("");

    if (mode === "magic") {
      const { error } = await supabase.auth.signInWithOtp({ email });
      if (error) setError(error.message);
      else setMessage("Check your email for the login link!");
    } else if (mode === "signin") {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      if (error) setError(error.message);
      else if (data.user) {
        onAuth({ id: data.user.id, email: data.user.email || "" });
        onClose();
      }
    } else {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
      });
      if (error) setError(error.message);
      else if (data.user) {
        if (data.user.identities?.length === 0) {
          setError("An account with this email already exists.");
        } else {
          setMessage("Account created! Check your email to confirm.");
        }
      }
    }
    setLoading(false);
  }

  const heading = mode === "signin" ? "Sign In" : mode === "signup" ? "Create Account" : "Magic Link";

  return (
    <div className="scrim" onClick={onClose}>
      <div role="dialog" aria-label={heading} className="sheet !max-w-[460px]" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between px-4 pt-1 pb-2 pl-6">
          <h2 className="title">{heading}</h2>
          <IconButton icon="close" size={19} label="Close" onClick={onClose} />
        </div>
        <form onSubmit={handleEmailAuth} className="sheet-body space-y-3">
          <Segments
            label="How to sign in"
            options={[
              { value: "signin", label: "Sign In" },
              { value: "signup", label: "Create account" },
              { value: "magic", label: "Magic Link" },
            ]}
            value={mode}
            onChange={(m) => { setMode(m); setError(""); setMessage(""); }}
          />
          <div className="field">
            <Qalam name="you" size={19} />
            <input
              type="email"
              autoComplete="email"
              aria-label="Email"
              placeholder="Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          {mode !== "magic" && (
            <div className="field">
              <Qalam name="key" size={19} />
              <input
                type="password"
                autoComplete={mode === "signup" ? "new-password" : "current-password"}
                aria-label="Password"
                placeholder="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={6}
              />
            </div>
          )}

          {error && (
            <p role="alert" className="flex items-center gap-2 px-2 text-[14px]">
              <Qalam name="warn" size={19} nuqta="var(--rose)" /> {error}
            </p>
          )}
          {message && (
            <p role="status" className="flex items-center gap-2 px-2 text-[14px]">
              <Qalam name="check" size={19} className="text-[var(--accent)]" /> {message}
            </p>
          )}

          <LitButton type="submit" disabled={loading} className="w-full">
            {loading ? "Loading..." : mode === "signin" ? "Sign In" : mode === "signup" ? "Sign Up" : "Send Magic Link"}
          </LitButton>
        </form>
      </div>
    </div>
  );
}
