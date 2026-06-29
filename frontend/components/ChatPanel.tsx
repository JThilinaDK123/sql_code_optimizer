"use client";

import { useEffect, useRef, useState } from "react";
import { api, type Message } from "@/lib/api";
import Markdown from "./Markdown";

export default function ChatPanel({ projectId }: { projectId: string }) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    api.chatHistory(projectId).then(setMessages).catch(() => {});
  }, [projectId]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  async function send() {
    const content = input.trim();
    if (!content || sending) return;
    setInput("");
    setSending(true);

    const optimistic: Message = {
      id: `tmp-${Date.now()}`,
      role: "user",
      content,
      created_at: new Date().toISOString(),
    };
    setMessages((m) => [...m, optimistic]);

    try {
      const res = await api.sendChat(projectId, { content });
      setMessages((m) => [...m, res.reply]);
    } catch (e) {
      setMessages((m) => [
        ...m,
        {
          id: `err-${Date.now()}`,
          role: "assistant",
          content: `Error: ${(e as Error).message}`,
          created_at: new Date().toISOString(),
        },
      ]);
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="flex h-full flex-col">
      <div className="flex-1 space-y-3 overflow-y-auto pr-1">
        {messages.length === 0 && (
          <p className="text-sm text-faint">
            Ask about indexing strategy, planner behaviour, or schema design.
            The assistant remembers this project across sessions.
          </p>
        )}
        {messages.map((m) => (
          <div
            key={m.id}
            className={`rounded-lg p-3 text-sm leading-relaxed ${
              m.role === "user"
                ? "ml-6 bg-surface-2 text-text"
                : "mr-6 border border-line-soft bg-surface text-text/90"
            }`}
          >
            <div className="mb-1 text-[10px] uppercase tracking-wider text-faint">
              {m.role}
            </div>
            {m.role === "user" ? (
              <div className="whitespace-pre-wrap">{m.content}</div>
            ) : (
              <Markdown content={m.content} />
            )}
          </div>
        ))}
        <div ref={endRef} />
      </div>

      <div className="mt-3 flex gap-2">
        <textarea
          className="input min-h-[44px] resize-none"
          placeholder="Ask a question…"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              send();
            }
          }}
        />
        <button className="btn-primary" onClick={send} disabled={sending}>
          {sending ? "…" : "Send"}
        </button>
      </div>
    </div>
  );
}
