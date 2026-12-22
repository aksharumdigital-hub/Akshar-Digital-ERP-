import { useMemo, useState, type FormEvent } from 'react';
import { Hash, MessageSquare, Send, Trash2 } from 'lucide-react';
import { MESSAGE_CHANNELS } from '../lib/domain';
import { messageInputSchema } from '../lib/validation';
import type {
  AgencyMessage,
  Lead,
  MessageChannel,
  PermissionLevel,
} from '../types/crm';

interface DiscussionsModuleProps {
  messages: AgencyMessage[];
  leads: Lead[];
  currentUserUid: string;
  currentUserName: string;
  currentUserEmail: string;
  accessLevel: PermissionLevel;
  onPostMessage: (
    data: Omit<AgencyMessage, 'id' | 'ownerId' | 'createdAt'>
  ) => Promise<void>;
  onDeleteMessage: (message: AgencyMessage) => void;
  onOpenLead: (leadId: string) => void;
}

function formatMessageTime(value: unknown): string {
  if (!value) return 'Just now';
  if (typeof value === 'object' && value !== null && 'toDate' in value) {
    const d = (value as { toDate: () => Date }).toDate();
    if (d instanceof Date && !Number.isNaN(d.getTime())) {
      return new Intl.DateTimeFormat('en-US', {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }).format(d);
    }
  }
  if (typeof value === 'string') {
    const d = new Date(value);
    if (!Number.isNaN(d.getTime())) {
      return new Intl.DateTimeFormat('en-US', {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }).format(d);
    }
  }
  return '';
}

function getMessageMs(value: unknown): number {
  if (!value) return Date.now();
  if (typeof value === 'object' && value !== null) {
    if ('toMillis' in value && typeof (value as { toMillis: () => number }).toMillis === 'function') {
      return (value as { toMillis: () => number }).toMillis();
    }
    if ('seconds' in value && typeof (value as { seconds: number }).seconds === 'number') {
      return (value as { seconds: number }).seconds * 1000;
    }
  }
  if (typeof value === 'string') {
    const t = Date.parse(value);
    return Number.isNaN(t) ? 0 : t;
  }
  return 0;
}

export function DiscussionsModule({
  messages,
  leads,
  currentUserUid,
  currentUserName,
  currentUserEmail,
  accessLevel,
  onPostMessage,
  onDeleteMessage,
  onOpenLead,
}: DiscussionsModuleProps) {
  const canPost = accessLevel === 'edit' || accessLevel === 'admin';
  const [activeChannel, setActiveChannel] = useState<MessageChannel>('general');
  const [body, setBody] = useState('');
  const [linkedLeadId, setLinkedLeadId] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  const channelMeta =
    MESSAGE_CHANNELS.find((c) => c.id === activeChannel) ?? MESSAGE_CHANNELS[0];

  const countsByChannel = useMemo(() => {
    const map = new Map<MessageChannel, number>();
    for (const m of messages) {
      map.set(m.channel, (map.get(m.channel) ?? 0) + 1);
    }
    return map;
  }, [messages]);

  const channelMessages = useMemo(
    () =>
      messages
        .filter((m) => m.channel === activeChannel)
        .sort((a, b) => getMessageMs(a.createdAt) - getMessageMs(b.createdAt)),
    [messages, activeChannel]
  );

  const leadMap = useMemo(() => {
    const map = new Map<string, Lead>();
    for (const l of leads) map.set(l.id, l);
    return map;
  }, [leads]);

  const handleSend = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const parsed = messageInputSchema.safeParse({
      channel: activeChannel,
      body,
      linkedLeadId,
      linkedOrderId: '',
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || 'Enter a message.');
      return;
    }
    setSending(true);
    try {
      await onPostMessage({
        channel: parsed.data.channel,
        body: parsed.data.body,
        authorName: currentUserName,
        authorEmail: currentUserEmail,
        linkedLeadId: parsed.data.linkedLeadId,
        linkedOrderId: '',
      });
      setBody('');
      setLinkedLeadId('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send message.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight text-[#0A0A0A]">
          Internal Team Discussions
        </h1>
        <p className="mt-1 text-sm text-[#687080]">
          Shared channels across Creative, Production, Projects, Sales, and Finance. Every post earns +10 XP.
        </p>
      </div>

      {!canPost && (
        <div className="px-4 py-2.5 text-xs font-medium text-[#8A6D00] bg-[#FFF8D6] border border-[#FECD04]/60 rounded-md">
          View-only access enabled for Team Discussions.
        </div>
      )}

      <div className="bg-white border border-[#E5E5E2] rounded-xl overflow-hidden grid grid-cols-1 lg:grid-cols-[240px_1fr] min-h-[540px]">
        {/* Channels Sidebar */}
        <div className="bg-[#0A0A0A] text-white p-3 space-y-1">
          <p className="px-2.5 py-2 text-[10px] font-semibold uppercase tracking-wider text-[#8C8C8C]">
            Agency Channels
          </p>
          {MESSAGE_CHANNELS.map((ch) => {
            const count = countsByChannel.get(ch.id) ?? 0;
            const active = ch.id === activeChannel;
            return (
              <button
                key={ch.id}
                type="button"
                onClick={() => setActiveChannel(ch.id)}
                className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 text-sm rounded-md transition-colors ${
                  active
                    ? 'bg-[#FECD04] text-[#0A0A0A] font-semibold'
                    : 'text-[#C4C4C4] hover:bg-[#1C1C1C] hover:text-white'
                }`}
              >
                <span className="inline-flex items-center gap-2 truncate">
                  <Hash className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{ch.label}</span>
                </span>
                {count > 0 && (
                  <span
                    className={`font-mono text-[10px] tabular-nums ${
                      active ? 'text-[#0A0A0A]/80' : 'text-[#8C8C8C]'
                    }`}
                  >
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Feed & Composer */}
        <div className="flex flex-col min-h-[460px]">
          <div className="px-5 py-3.5 border-b border-[#E5E5E2] bg-[#F7F7F5] flex items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-[#0A0A0A] flex items-center gap-1.5">
                <Hash className="w-4 h-4 text-[#8A6D00]" />
                {channelMeta.label}
              </h2>
              <p className="text-xs text-[#687080]">{channelMeta.description}</p>
            </div>
            <span className="font-mono text-xs text-[#687080] shrink-0">
              {channelMessages.length} msg{channelMessages.length === 1 ? '' : 's'}
            </span>
          </div>

          <div className="flex-1 overflow-y-auto p-5 space-y-4 max-h-[440px]">
            {channelMessages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center py-14 text-[#687080]">
                <MessageSquare className="w-8 h-8 mb-2 text-[#A3A3A3]" />
                <p className="text-sm font-medium text-[#0A0A0A]">
                  No messages in #{channelMeta.label} yet
                </p>
                <p className="text-xs mt-1">
                  Start a creative critique, handoff note, or team announcement.
                </p>
              </div>
            ) : (
              channelMessages.map((msg) => {
                const linkedLead = msg.linkedLeadId ? leadMap.get(msg.linkedLeadId) : null;
                const isMine = msg.ownerId === currentUserUid;
                return (
                  <div
                    key={msg.id}
                    className={`flex gap-3 p-3 rounded-lg border ${
                      isMine
                        ? 'bg-[#FFFDF0] border-[#FECD04]/50'
                        : 'bg-[#FAF9F6] border-[#E5E5E2]'
                    }`}
                  >
                    <div className="w-8 h-8 rounded-full bg-[#0A0A0A] text-[#FECD04] text-xs font-bold flex items-center justify-center shrink-0">
                      {(msg.authorName || 'A').slice(0, 1).toUpperCase()}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-baseline gap-2 min-w-0">
                          <span className="text-sm font-semibold text-[#0A0A0A] truncate">
                            {msg.authorName}
                          </span>
                          <span className="text-[11px] text-[#687080] shrink-0">
                            {formatMessageTime(msg.createdAt)}
                          </span>
                        </div>
                        {isMine && (
                          <button
                            type="button"
                            onClick={() => onDeleteMessage(msg)}
                            aria-label="Delete message"
                            className="p-1 text-[#A3A3A3] hover:text-[#DC2626]"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                      <p className="mt-1 text-sm text-[#1F2937] whitespace-pre-wrap break-words">
                        {msg.body}
                      </p>
                      {linkedLead && (
                        <button
                          type="button"
                          onClick={() => onOpenLead(linkedLead.id)}
                          className="mt-2 inline-flex items-center gap-1.5 px-2 py-1 text-[11px] font-semibold bg-white border border-[#E5E5E2] hover:border-[#FECD04] rounded text-[#0A0A0A]"
                        >
                          Linked Lead: {linkedLead.company}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {canPost && (
            <form
              onSubmit={(e) => void handleSend(e)}
              className="p-4 border-t border-[#E5E5E2] bg-white space-y-2.5"
            >
              {error && (
                <p className="text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] px-3 py-1.5 rounded">
                  {error}
                </p>
              )}
              <div className="flex flex-col sm:flex-row gap-2">
                <select
                  aria-label="Link a lead or deal"
                  value={linkedLeadId}
                  onChange={(e) => setLinkedLeadId(e.target.value)}
                  className="sm:w-52 px-2.5 py-2 text-xs bg-[#F7F7F5] border border-[#E5E5E2] rounded-md"
                >
                  <option value="">Link lead (optional)</option>
                  {leads.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.company} — {l.title}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  placeholder={`Message #${channelMeta.label}...`}
                  className="flex-1 px-3 py-2 text-sm border border-[#E5E5E2] rounded-md focus:outline-none focus:ring-2 focus:ring-[#FECD04]/45"
                />
                <button
                  type="submit"
                  disabled={sending || !body.trim()}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-semibold text-[#0A0A0A] bg-[#FECD04] hover:bg-[#E5B800] rounded-md disabled:opacity-50"
                >
                  <Send className="w-4 h-4" />
                  Send
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
