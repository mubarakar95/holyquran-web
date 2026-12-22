"use client";

import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { GeminiToastEvent, subscribeGeminiToast, emitGeminiToast } from "@/lib/gemini-toast";
import Qalam from "@/components/glass/Qalam";
import { IconButton, Spinner } from "@/components/glass/kit";

const SIGNS = {
  fallback: ["warn", "var(--amber)"],
  success: ["check", "var(--accent)"],
  error: ["cancel", "var(--rose)"],
} as const;

export default function GeminiToast() {
  const [toast, setToast] = useState<GeminiToastEvent | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    return subscribeGeminiToast((t) => {
      setToast(t);
    });
  }, []);

  if (!mounted || !toast) return null;

  const sign = toast.status === "loading" ? null : SIGNS[toast.status];

  const content = (
    <div
      className="fixed right-3 bottom-[calc(104px+env(safe-area-inset-bottom,0px))] z-[100000] w-[340px] max-w-[calc(100vw-24px)] select-none"
      style={{ animation: "geminiToastSlideIn 0.42s cubic-bezier(0.22, 1, 0.36, 1)" }}
      role="status"
      aria-live="polite"
    >
      <div className="glass flex items-start gap-3 rounded-[26px] py-2.5 pr-2 pl-4">
        <span className="mt-2">
          {sign ? <Qalam name={sign[0]} size={22} nuqta={sign[1]} /> : <Spinner label="Working" />}
        </span>
        <div className="min-w-0 flex-1 py-1.5">
          <div className="flex flex-wrap items-center gap-x-2 text-[14px] font-semibold">
            {toast.title}
            {toast.model && (
              <span className="rounded-full bg-[var(--track)] px-2 py-0.5 text-[11px] font-medium">{toast.model}</span>
            )}
          </div>
          <p className="mt-0.5 text-[13px] leading-snug break-words text-[var(--muted)]">{toast.message}</p>
        </div>
        <IconButton icon="close" size={17} label="Dismiss notification" onClick={() => emitGeminiToast(null)} />
      </div>
    </div>
  );

  return typeof document !== "undefined" ? createPortal(content, document.body) : null;
}
