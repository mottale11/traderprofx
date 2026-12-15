import React, { useState } from "react";
import { ArrowLeft, Headphones, Send } from "lucide-react";
import { useTrading } from "../../context/TradingContext";

const QUICK_TOPICS = [
  "Deposit processing times",
  "Auto Multiplier & Target Profit guide",
  "Withdrawal verification steps",
];

export const ChatPage: React.FC = () => {
  const { chatMessages, sendChatMessage, setActivePage } = useTrading();
  const [text, setText] = useState("");

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    sendChatMessage(text);
    setText("");
  };

  return (
    <div className="flex-1 overflow-y-auto thin-scrollbar p-4 sm:p-6 lg:p-8 pb-24 md:pb-8">
      <div className="max-w-4xl mx-auto space-y-5">
        <div>
          <button
            type="button"
            onClick={() => setActivePage("trade")}
            className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[var(--text-secondary)] hover:text-[var(--gold-primary)] mb-1.5"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Trading Terminal</span>
          </button>
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-[22px] sm:text-[24px] font-bold text-[var(--text-primary)]">
                Live Support Desk
              </h1>
              <p className="text-[13px] text-[var(--text-secondary)]">
                24/7 trader assistance for account funding, verification, and contract execution.
              </p>
            </div>
            <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[var(--success-bg)] border border-[var(--success-border)] text-[12px] font-semibold text-[var(--success)]">
              <Headphones className="w-4 h-4" />
              <span>Specialists Available</span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {QUICK_TOPICS.map((topic) => (
            <button
              key={topic}
              type="button"
              onClick={() => sendChatMessage(topic)}
              className="px-3 py-1.5 rounded-lg border border-[var(--border-main)] bg-[var(--bg-card)] hover:border-[var(--gold-primary)] text-[12px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
            >
              {topic}
            </button>
          ))}
        </div>

        <div className="rounded-xl bg-[var(--bg-card)] border border-[var(--border-main)] flex flex-col h-[460px]">
          <div className="flex-1 overflow-y-auto thin-scrollbar p-4 space-y-3">
            {chatMessages.map((msg) => {
              const isUser = msg.sender === "user";
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isUser ? "items-end" : "items-start"}`}
                >
                  <span className="text-[10px] text-[var(--text-muted)] mb-1 px-1">
                    {msg.author} · {new Date(msg.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                  </span>
                  <div
                    className={`max-w-[82%] px-3.5 py-2.5 rounded-xl text-[13px] ${
                      isUser
                        ? "bg-[var(--gold-primary)] text-[#111318] font-medium"
                        : "bg-[var(--bg-input)] border border-[var(--border-subtle)] text-[var(--text-primary)]"
                    }`}
                  >
                    {msg.text}
                  </div>
                </div>
              );
            })}
          </div>

          <form
            onSubmit={handleSend}
            className="p-3 border-t border-[var(--border-main)] flex items-center gap-2"
          >
            <input
              type="text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Write a message to Traderprofx Desk..."
              className="flex-1 h-10 px-3.5 rounded-lg bg-[var(--bg-input)] border border-[var(--border-main)] text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--gold-primary)]"
            />
            <button
              type="submit"
              disabled={!text.trim()}
              className="h-10 px-4 rounded-lg bg-[var(--gold-primary)] hover:bg-[var(--gold-hover)] disabled:opacity-40 text-[#111318] text-[13px] font-semibold inline-flex items-center gap-1.5"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Send</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
