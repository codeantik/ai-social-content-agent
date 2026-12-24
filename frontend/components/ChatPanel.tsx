"use client";

import { useEffect, useRef, useState } from "react";
import { Send } from "lucide-react";
import type { ChatMessage } from "@/lib/api";
import { VoiceRecorder } from "./VoiceRecorder";

export const GREETING: ChatMessage = {
  role: "assistant",
  content:
    "Hi! Tell me what you'd like to post on LinkedIn, Facebook or Instagram. " +
    "I'll ask a question if I need more details, or you can generate it straight away.",
};

const EXAMPLES = [
  "Thank our volunteers on LinkedIn",
  "Announce a weekend food drive on Facebook",
  "Share a student success story on Instagram",
  "Invite companies to partner with us on LinkedIn",
];

type Props = {
  messages: ChatMessage[];
  onSendMessage: (text: string) => void;
  onGenerate: () => void;
  isClarifying: boolean;
  isGenerating: boolean;
  progressLabel: string | null;
  error: string | null;
};

export function ChatPanel({ messages, onSendMessage, onGenerate, isClarifying, isGenerating, progressLabel, error }: Props) {
  const [input, setInput] = useState("");
  const logRef = useRef<HTMLDivElement>(null);
  const hasUserMessage = messages.some((m) => m.role === "user");
  const busy = isClarifying || isGenerating;

  useEffect(() => {
    logRef.current?.scrollTo({ top: logRef.current.scrollHeight });
  }, [messages, isClarifying]);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const text = input.trim();
    if (!text || busy) return;
    setInput("");
    onSendMessage(text);
  }

  return (
    <section aria-label="Describe your post" className="flex min-w-0 flex-col rounded-xl border border-line bg-surface">
      <div ref={logRef} role="log" className="flex max-h-[calc(100dvh-20rem)] min-h-72 flex-1 flex-col gap-3 overflow-y-auto p-4 sm:p-6">
        {messages.map((m, i) => (
          <p
            key={i}
            className={`max-w-[85%] rounded-lg px-4 py-2.5 text-[15px] leading-relaxed break-words whitespace-pre-wrap ${
              m.role === "user" ? "self-end bg-accent text-white" : "self-start bg-canvas"
            }`}
          >
            {/* Replies carry markdown emphasis meant for the Streamlit app */}
            {m.role === "assistant" ? m.content.replace(/\*/g, "") : m.content}
          </p>
        ))}
        {isClarifying && <p className="self-start rounded-lg bg-canvas px-4 py-2.5 text-[15px] text-muted">Thinking…</p>}
        {!hasUserMessage && (
          <div className="mt-auto pt-4">
            <p className="mb-2 text-sm text-muted">Try one of these</p>
            <div className="grid gap-2 sm:grid-cols-2">
              {EXAMPLES.map((text) => (
                <button key={text} type="button" onClick={() => onSendMessage(text)} className="btn justify-start text-left">
                  {text}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="flex flex-col gap-3 border-t border-line p-4">
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
        <form onSubmit={submit} className="flex flex-wrap gap-2">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            aria-label="Describe the post you want"
            placeholder="Describe the post you want…"
            disabled={isGenerating}
            className="input min-w-0 flex-1 basis-56"
          />
          <button type="submit" disabled={busy || !input.trim()} className="btn">
            <Send size={16} aria-hidden="true" /> Send
          </button>
          <VoiceRecorder onTranscript={onSendMessage} disabled={busy} />
        </form>
        {hasUserMessage && (
          <button type="button" onClick={onGenerate} disabled={busy} className="btn btn-primary w-full">
            <span aria-live="polite">{isGenerating ? progressLabel || "Generating…" : "Generate now"}</span>
          </button>
        )}
      </div>
    </section>
  );
}
