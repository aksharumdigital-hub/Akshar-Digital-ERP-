import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  Bot,
  Check,
  Copy,
  Loader2,
  Send,
  Sparkles,
  Trash2,
  X,
  AlertCircle,
} from 'lucide-react';
import { auth } from '../lib/firebase';

export interface AssistantMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  createdAt: number;
}

interface ErpAssistantBotProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentUserUid: string;
  userName: string;
  activeModule: string;
  erpContext: Record<string, unknown>;
  contextSummaryLabel: string;
}

const SUGGESTED_PROMPTS = [
  'Give me a full ERP executive summary',
  'Which deals or activities need urgent follow-up?',
  'Summarize team attendance and worked hours today',
  'Show overdue invoices and finance health',
  'How do I check in multiple times a day?',
  'How do I customize my My Day shortcuts?',
];

function renderInlineFormatted(text: string, keyPrefix: string): ReactNode[] {
  const tokens = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return tokens.map((token, idx) => {
    const key = `${keyPrefix}-${idx}`;
    if (token.startsWith('**') && token.endsWith('**') && token.length > 4) {
      return (
        <strong key={key} className="font-semibold">
          {token.slice(2, -2)}
        </strong>
      );
    }
    if (token.startsWith('`') && token.endsWith('`') && token.length > 2) {
      return (
        <code
          key={key}
          className="px-1 py-0.5 text-[11px] font-mono rounded bg-[#F7F7F5] border border-[#E5E5E2] text-[#0A0A0A]"
        >
          {token.slice(1, -1)}
        </code>
      );
    }
    return token;
  });
}

function SafeMessageBody({ text, isUser }: { text: string; isUser: boolean }) {
  if (isUser) {
    return <p className="text-xs leading-relaxed whitespace-pre-wrap">{text}</p>;
  }

  const lines = text.split('\n');
  const blocks: ReactNode[] = [];
  let listItems: string[] = [];

  const flushList = (keyBase: string) => {
    if (listItems.length === 0) return;
    blocks.push(
      <ul key={keyBase} className="list-disc pl-4 space-y-1 my-1.5 text-xs leading-relaxed">
        {listItems.map((item, idx) => (
          <li key={`${keyBase}-li-${idx}`}>
            {renderInlineFormatted(item, `${keyBase}-li-${idx}`)}
          </li>
        ))}
      </ul>
    );
    listItems = [];
  };

  lines.forEach((rawLine, idx) => {
    const line = rawLine.trim();
    if (!line) {
      flushList(`list-${idx}`);
      return;
    }

    const bulletMatch = line.match(/^[-*•]\s+(.+)$/);
    if (bulletMatch) {
      listItems.push(bulletMatch[1]);
      return;
    }

    flushList(`list-before-${idx}`);

    const headingMatch = line.match(/^#{1,4}\s+(.+)$/);
    if (headingMatch) {
      blocks.push(
        <p key={`h-${idx}`} className="text-xs font-bold text-[#0A0A0A] mt-2 first:mt-0">
          {renderInlineFormatted(headingMatch[1], `h-${idx}`)}
        </p>
      );
      return;
    }

    blocks.push(
      <p key={`p-${idx}`} className="text-xs leading-relaxed my-1 first:mt-0 last:mb-0">
        {renderInlineFormatted(line, `p-${idx}`)}
      </p>
    );
  });

  flushList('list-end');
  return <div className="space-y-0.5">{blocks}</div>;
}

export function ErpAssistantBot({
  open,
  onOpenChange,
  currentUserUid,
  userName,
  activeModule,
  erpContext,
  contextSummaryLabel,
}: ErpAssistantBotProps) {
  const storageKey = `akshar_ai_chat_${currentUserUid}`;
  const [messages, setMessages] = useState<AssistantMessage[]>(() => {
    try {
      const cached = window.localStorage.getItem(storageKey);
      if (cached) {
        const parsed = JSON.parse(cached) as AssistantMessage[];
        if (Array.isArray(parsed)) return parsed.slice(-30);
      }
    } catch {
      // Ignore malformed storage
    }
    return [];
  });
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);

  // Sync chat history when user switches accounts
  useEffect(() => {
    try {
      const cached = window.localStorage.getItem(storageKey);
      if (cached) {
        const parsed = JSON.parse(cached) as AssistantMessage[];
        setMessages(Array.isArray(parsed) ? parsed.slice(-30) : []);
      } else {
        setMessages([]);
      }
    } catch {
      setMessages([]);
    }
    setError(null);
  }, [storageKey]);

  useEffect(() => {
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(messages.slice(-30)));
    } catch {
      // Ignore storage errors
    }
  }, [messages, storageKey]);

  useEffect(() => {
    if (open && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, loading, open]);

  useEffect(() => {
    if (open) {
      const t = window.setTimeout(() => inputRef.current?.focus(), 120);
      return () => window.clearTimeout(t);
    }
  }, [open]);

  const handleSend = async (rawText?: string) => {
    const text = (rawText ?? input).trim();
    if (!text || loading) return;

    setError(null);
    const userMsg: AssistantMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text,
      createdAt: Date.now(),
    };
    const nextHistory = messages.slice(-12).map((m) => ({
      role: m.role,
      text: m.text,
    }));

    setMessages((prev) => [...prev, userMsg].slice(-30));
    setInput('');
    setLoading(true);

    try {
      const currentUser = auth.currentUser;
      const idToken = currentUser ? await currentUser.getIdToken() : '';
      if (!idToken) {
        throw new Error('Please sign in again to chat with Akshar AI.');
      }

      const response = await fetch('/api/erp-assistant', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          message: text,
          activeModule,
          history: nextHistory,
          erpContext,
        }),
      });

      const data = (await response.json().catch(() => ({}))) as {
        reply?: string;
        error?: string;
      };

      if (!response.ok || !data.reply) {
        throw new Error(data.error || 'Could not get a response from Akshar AI.');
      }

      const botMsg: AssistantMessage = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        text: data.reply,
        createdAt: Date.now(),
      };
      setMessages((prev) => [...prev, botMsg].slice(-30));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1500);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleClear = () => {
    setMessages([]);
    setError(null);
    try {
      window.localStorage.removeItem(storageKey);
    } catch {
      // Ignore storage errors
    }
  };

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => onOpenChange(true)}
        aria-label="Open Akshar AI Guide and BI Assistant"
        className="fixed bottom-5 right-5 z-40 h-12 px-4 rounded-xl bg-[#0A0A0A] text-white border border-[#FECD04] shadow-xl hover:bg-[#1C1C1C] transition-colors inline-flex items-center gap-2.5"
      >
        <span className="w-7 h-7 rounded-lg bg-[#FECD04] text-[#0A0A0A] flex items-center justify-center shrink-0">
          <Sparkles className="w-4 h-4" />
        </span>
        <span className="text-xs font-semibold tracking-tight whitespace-nowrap">Akshar AI</span>
      </button>
    );
  }

  return (
    <section
      role="dialog"
      aria-label="Akshar AI Guide and BI Assistant"
      className="animate-popout-up fixed bottom-5 right-3 sm:right-5 z-50 w-[calc(100vw-24px)] sm:w-[420px] h-[min(640px,calc(100vh-84px))] bg-white border border-[#E5E5E2] rounded-2xl shadow-2xl flex flex-col overflow-hidden"
    >
      {/* Header */}
      <header className="px-4 py-3 bg-[#0A0A0A] text-white flex items-center justify-between gap-2 shrink-0 border-b border-[#262626]">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-[#FECD04] text-[#0A0A0A] flex items-center justify-center shrink-0">
            <Bot className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold tracking-tight truncate">Akshar AI · Guide &amp; BI</p>
            <p className="text-[10px] font-mono text-[#FECD04] truncate">
              {contextSummaryLabel}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {messages.length > 0 && (
            <button
              type="button"
              onClick={handleClear}
              title="Clear chat history"
              aria-label="Clear chat history"
              className="p-1.5 text-[#A3A3A3] hover:text-white hover:bg-white/10 rounded-md transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            aria-label="Close Akshar AI"
            className="p-1.5 text-[#A3A3A3] hover:text-white hover:bg-white/10 rounded-md transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Messages */}
      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto px-4 py-4 space-y-3 bg-[#F7F7F5]"
      >
        {messages.length === 0 ? (
          <div className="space-y-4">
            <div className="p-3.5 bg-white border border-[#E5E5E2] rounded-xl">
              <div className="flex items-center gap-2 mb-1.5">
                <Sparkles className="w-4 h-4 text-[#0A0A0A] shrink-0" />
                <p className="text-xs font-bold text-[#0A0A0A]">
                  Hi {userName.split(' ')[0] || 'there'}, ask me anything
                </p>
              </div>
              <p className="text-[11px] text-[#525252] leading-relaxed">
                I can guide you through any ERP feature step-by-step and analyze your live leads,
                deals, activities, attendance, worked hours, tasks, projects, approvals, and finance
                numbers in real time.
              </p>
            </div>

            <div className="space-y-1.5">
              <p className="text-[10px] font-mono uppercase tracking-wider text-[#666666] px-1">
                Try asking
              </p>
              <div className="grid grid-cols-1 gap-1.5">
                {SUGGESTED_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => void handleSend(prompt)}
                    className="text-left px-3 py-2 bg-white hover:bg-[#FFF8D6] border border-[#E5E5E2] hover:border-[#FECD04] rounded-lg text-xs text-[#0A0A0A] font-medium transition-colors"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          messages.map((msg) => {
            const isUser = msg.role === 'user';
            return (
              <div
                key={msg.id}
                className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[88%] rounded-xl px-3.5 py-2.5 border ${
                    isUser
                      ? 'bg-[#0A0A0A] text-white border-[#0A0A0A]'
                      : 'bg-white text-[#0A0A0A] border-[#E5E5E2] shadow-sm'
                  }`}
                >
                  <SafeMessageBody text={msg.text} isUser={isUser} />
                  {!isUser && (
                    <div className="mt-2 pt-1.5 border-t border-[#F0F0ED] flex items-center justify-end">
                      <button
                        type="button"
                        onClick={() => void handleCopy(msg.id, msg.text)}
                        className="inline-flex items-center gap-1 text-[10px] font-medium text-[#666666] hover:text-[#0A0A0A] transition-colors"
                      >
                        {copiedId === msg.id ? (
                          <>
                            <Check className="w-3 h-3" />
                            Copied
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" />
                            Copy
                          </>
                        )}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}

        {loading && (
          <div className="flex justify-start">
            <div className="px-3.5 py-2.5 rounded-xl bg-white border border-[#E5E5E2] text-xs text-[#525252] inline-flex items-center gap-2">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#0A0A0A]" />
              Analyzing live ERP data...
            </div>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="p-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-xs flex items-start gap-2"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <p className="leading-relaxed">{error}</p>
          </div>
        )}
      </div>

      {/* Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void handleSend();
        }}
        className="p-3 bg-white border-t border-[#E5E5E2] shrink-0"
      >
        <div className="flex items-end gap-2">
          <textarea
            ref={inputRef}
            rows={1}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                void handleSend();
              }
            }}
            placeholder="Ask for a guide or BI insight..."
            disabled={loading}
            className="flex-1 resize-none max-h-24 px-3 py-2 text-xs text-[#0A0A0A] bg-[#F7F7F5] border border-[#E5E5E2] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#FECD04]/60 focus:border-[#0A0A0A] disabled:opacity-60"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            aria-label="Send message"
            className="h-9 px-3 rounded-lg bg-[#FECD04] hover:bg-[#E5B800] text-[#0A0A0A] font-semibold inline-flex items-center justify-center transition-colors disabled:opacity-40 shrink-0"
          >
            <Send className="w-4 h-4" />
          </button>
        </div>
        <p className="mt-1.5 text-[10px] text-[#666666]">
          Powered by your live ERP snapshot · Enter to send
        </p>
      </form>
    </section>
  );
}
