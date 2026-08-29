"use client";

import { useState, useRef, useEffect } from "react";

interface Msg { role: "user" | "assistant"; content: string; }

export default function AssistantPage() {
  const [messages, setMessages] = useState<Msg[]>([
    { role: "assistant", content: "Ask me anything about your pipeline -- lead counts, drafts waiting on you, recent runs, at-risk accounts, whatever." },
  ]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
  }, [messages]);

  async function send() {
    if (!input.trim() || sending) return;
    const userMsg: Msg = { role: "user", content: input };
    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    setInput("");
    setSending(true);

    const res = await fetch("/api/assistant/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: userMsg.content, history: messages }),
    });
    const data = await res.json();
    setMessages([...nextMessages, { role: "assistant", content: data.reply ?? "Something went wrong." }]);
    setSending(false);
  }

  return (
    <main className="page">
      <h2 className="section-title" style={{ marginTop: 0 }}>Assistant</h2>
      <p style={{ color: "var(--gray-500)", marginBottom: 20 }}>
        Always up to date with your live pipeline data -- not a general chatbot.
      </p>

      <div className="chat-window" style={{ maxWidth: 640 }}>
        <div className="chat-messages" ref={scrollRef}>
          {messages.map((m, i) => (
            <div key={i} className={`chat-bubble ${m.role}`}>{m.content}</div>
          ))}
          {sending && <div className="chat-bubble assistant">...</div>}
        </div>
        <div className="chat-input-row">
          <input
            className="field-input"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && send()}
            placeholder="How many high-priority leads came in today?"
          />
          <button className="btn" onClick={send} disabled={sending}>Send</button>
        </div>
      </div>
    </main>
  );
}
