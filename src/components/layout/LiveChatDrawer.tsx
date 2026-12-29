import React, { useEffect, useRef, useState } from "react";
import { Headphones, Send, X } from "lucide-react";
import { useTrading } from "../../context/TradingContext";

export const LiveChatDrawer: React.FC = () => {
  const { chatOpen, setChatOpen, chatMessages, sendChatMessage } = useTrading();
  const [text, setText] = useState("");
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (chatOpen) {
      endRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [chatOpen, chatMessages.length]);

  if (!chatOpen) return null;

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    sendChatMessage(text);
    setText("");
  };

  return (
    <aside
      aria-label="Live Support Chat"
      className="fixed top-[58px] md:top-[72px] right-2.5 md:right-4 bottom-[66px] md:bottom-4 w-[calc(100vw-20px)] sm:w-[380px] z-40 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-main)] shadow-2xl flex flex-col overflow-hidden"
    >
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 bg-[var(--bg-secondary)] border-b border-[var(--border-main)] shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[var(--gold-tint)] border border-[var(--gold-border)] text-[var(--gold-primary)] flex items-center justify-center">
            <Headphones className="w-4 h-4" />
          </div>
          <div>
            <div className="text-[14px] font-bold text-[var(--text-primary)] leading-tight">
              Live Support
            </div>
            <div className="text-[11px] font-medium text-[var(--success)]">
              Traderprofx Desk · Human support
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setChatOpen(false)}
          aria-label="Close live support chat"
          className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto thin-scrollbar p-3.5 space-y-3 bg-[var(--bg-main)]/40">
        {chatMessages.map((msg) => {
          const isUser = msg.sender === "user";
          return (
            <div
              key={msg.id}
              className={`flex flex-col ${isUser ? "items-end" : "items-start"}`}
            >
              <span className="text-[10px] text-[var(--text-muted)] mb-1 px-1">
                {msg.author} ·{" "}
                {new Date(msg.timestamp).toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </span>
              <div
                className={`max-w-[85%] px-3 py-2 rounded-xl text-[12.5px] leading-relaxed ${
                  isUser
                    ? "bg-[var(--gold-primary)] text-[#111318] font-medium"
                    : "bg-[var(--bg-card)] border border-[var(--border-main)] text-[var(--text-primary)]"
                }`}
              >
                {msg.text}
              </div>
            </div>
          );
        })}
        <div ref={endRef} />
      </div>

      {/* Composer */}
      <form
        onSubmit={handleSend}
        className="p-2.5 border-t border-[var(--border-main)] bg-[var(--bg-secondary)] flex items-center gap-2 shrink-0"
      >
        <input
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Message Traderprofx Support..."
          className="flex-1 h-9 px-3 rounded-lg bg-[var(--bg-input)] border border-[var(--border-main)] text-[12.5px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--gold-primary)]"
        />
        <button
          type="submit"
          disabled={!text.trim()}
          aria-label="Send message"
          className="h-9 px-3.5 rounded-lg bg-[var(--gold-primary)] hover:bg-[var(--gold-hover)] disabled:opacity-40 text-[#111318] text-[12px] font-semibold inline-flex items-center gap-1.5 shrink-0"
        >
          <Send className="w-3.5 h-3.5" />
          <span>Send</span>
        </button>
      </form>
    </aside>
  );
};
