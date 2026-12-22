import { useMemo, useState, type FormEvent } from 'react';
import { Mail, RefreshCw, Search, Send, X } from 'lucide-react';
import { messageInputSchema } from '../lib/validation';
import type { AgencyMessage, GmailSummary, MessageChannel } from '../types/crm';

interface MessagesModuleProps {
  gmailMessages: GmailSummary[];
  gmailLoading: boolean;
  gmailError: string | null;
  onRefreshGmail: (query?: string) => void;
  onSendEmailRequest: (input: { to: string; subject: string; body: string; threadId?: string }) => void;
  chatterMessages: AgencyMessage[];
  onPostChatter: (data: { channel: MessageChannel; body: string }) => Promise<void>;
  onReconnect: () => void;
}

export function MessagesModule({
  gmailMessages,
  gmailLoading,
  gmailError,
  onRefreshGmail,
  onSendEmailRequest,
  chatterMessages,
  onPostChatter,
  onReconnect,
}: MessagesModuleProps) {
  const [tab, setTab] = useState<'gmail' | 'chatter'>('gmail');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedMailId, setSelectedMailId] = useState<string | null>(null);
  const [showCompose, setShowCompose] = useState(false);
  const [composeTo, setComposeTo] = useState('');
  const [composeSubject, setComposeSubject] = useState('');
  const [composeBody, setComposeBody] = useState('');
  const [composeThreadId, setComposeThreadId] = useState<string | undefined>(undefined);

  const [channel, setChannel] = useState<MessageChannel>('general');
  const [chatterBody, setChatterBody] = useState('');
  const [chatterError, setChatterError] = useState<string | null>(null);
  const [posting, setPosting] = useState(false);

  const selectedMail = useMemo(
    () => gmailMessages.find((m) => m.id === selectedMailId) || gmailMessages[0] || null,
    [gmailMessages, selectedMailId]
  );

  const filteredChatter = useMemo(
    () => chatterMessages.filter((m) => m.channel === channel),
    [chatterMessages, channel]
  );

  const openCompose = (reply?: GmailSummary) => {
    if (reply) {
      const emailMatch = reply.from.match(/<([^>]+)>/);
      setComposeTo(emailMatch ? emailMatch[1] : reply.from);
      setComposeSubject(reply.subject.startsWith('Re:') ? reply.subject : `Re: ${reply.subject}`);
      setComposeBody('');
      setComposeThreadId(reply.threadId);
    } else {
      setComposeTo('');
      setComposeSubject('');
      setComposeBody('');
      setComposeThreadId(undefined);
    }
    setShowCompose(true);
  };

  const handleComposeSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!composeTo.trim() || !composeSubject.trim() || !composeBody.trim()) return;
    onSendEmailRequest({
      to: composeTo.trim(),
      subject: composeSubject.trim(),
      body: composeBody.trim(),
      threadId: composeThreadId,
    });
    setShowCompose(false);
  };

  const handlePostNote = async (e: FormEvent) => {
    e.preventDefault();
    setChatterError(null);
    const parsed = messageInputSchema.safeParse({
      channel,
      body: chatterBody,
      linkedLeadId: '',
      linkedOrderId: '',
    });
    if (!parsed.success) {
      setChatterError(parsed.error.issues[0]?.message || 'Enter a message.');
      return;
    }
    setPosting(true);
    try {
      await onPostChatter({ channel, body: parsed.data.body });
      setChatterBody('');
    } finally {
      setPosting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#0A0A0A]">
            Messages
          </h1>
          <p className="mt-1 text-sm text-[#687080]">
            Live Gmail threads and internal agency chatter
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="inline-flex items-center p-1 bg-[#E9ECEF] rounded-md">
            <button
              type="button"
              onClick={() => setTab('gmail')}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                tab === 'gmail' ? 'bg-white text-[#0A0A0A] shadow-sm' : 'text-[#525866]'
              }`}
            >
              Gmail Inbox
            </button>
            <button
              type="button"
              onClick={() => setTab('chatter')}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                tab === 'chatter' ? 'bg-white text-[#0A0A0A] shadow-sm' : 'text-[#525866]'
              }`}
            >
              Agency Chatter
            </button>
          </div>
          {tab === 'gmail' && (
            <button
              type="button"
              onClick={() => openCompose()}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#0A0A0A] hover:bg-[#222222] rounded-md transition-colors whitespace-nowrap"
            >
              <Send className="w-4 h-4" />
              Compose
            </button>
          )}
        </div>
      </div>

      {tab === 'gmail' ? (
        <div className="bg-white border border-[#E5E5E2] rounded-lg overflow-hidden">
          <div className="p-3 border-b border-[#E5E5E2] flex items-center gap-2">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                onRefreshGmail(searchQuery);
              }}
              className="flex-1 flex items-center gap-2"
            >
              <div className="relative flex-1 max-w-md">
                <Search className="w-4 h-4 text-[#687080] absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
                <label htmlFor="gmail-search" className="sr-only">
                  Search Gmail
                </label>
                <input
                  id="gmail-search"
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search Gmail threads..."
                  className="w-full pl-9 pr-3 py-1.5 text-sm border border-[#D0D5DD] rounded-md focus:outline-none focus:ring-2 focus:ring-[#FECD04]/45 focus:border-[#0A0A0A]"
                />
              </div>
              <button
                type="submit"
                className="px-3 py-1.5 text-xs font-medium text-[#0A0A0A] border border-[#D0D5DD] rounded-md hover:bg-[#F7F7F5]"
              >
                Search
              </button>
            </form>
            <button
              type="button"
              onClick={() => onRefreshGmail(searchQuery)}
              aria-label="Refresh Gmail inbox"
              className="p-2 text-[#525866] hover:text-[#0A0A0A] rounded-md hover:bg-[#F7F7F5]"
            >
              <RefreshCw className={`w-4 h-4 ${gmailLoading ? 'animate-spin' : ''}`} />
            </button>
          </div>

          {gmailError ? (
            <div className="p-8 space-y-3">
              <p className="text-sm text-[#B91C1C]">{gmailError}</p>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => onRefreshGmail(searchQuery)}
                  className="px-3 py-1.5 text-xs font-medium border border-[#D0D5DD] rounded-md"
                >
                  Retry
                </button>
                <button
                  type="button"
                  onClick={onReconnect}
                  className="px-3 py-1.5 text-xs font-medium text-white bg-[#0A0A0A] rounded-md hover:bg-[#222222]"
                >
                  Reconnect Google
                </button>
              </div>
            </div>
          ) : gmailLoading ? (
            <div className="p-6 space-y-4">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="animate-pulse space-y-2 pb-3 border-b border-[#E5E5E2] last:border-b-0">
                  <div className="h-4 w-1/3 bg-[#ECEEF1] rounded" />
                  <div className="h-3 w-2/3 bg-[#F2F4F7] rounded" />
                </div>
              ))}
            </div>
          ) : gmailMessages.length === 0 ? (
            <div className="py-16 px-6 text-center">
              <Mail className="w-6 h-6 text-[#687080] mx-auto" aria-hidden="true" />
              <p className="mt-2.5 text-sm font-medium text-[#0A0A0A]">No Gmail messages found</p>
              <p className="mt-1 text-sm text-[#687080]">
                Try a broader search or compose a new message.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 min-h-[460px]">
              <ul className="lg:col-span-5 divide-y divide-[#E5E5E2] border-b lg:border-b-0 lg:border-r border-[#E5E5E2] max-h-[560px] overflow-y-auto">
                {gmailMessages.map((msg) => {
                  const isActive = selectedMail?.id === msg.id;
                  return (
                    <li key={msg.id}>
                      <button
                        type="button"
                        onClick={() => setSelectedMailId(msg.id)}
                        className={`w-full text-left px-4 py-3.5 transition-colors ${
                          isActive ? 'bg-[#FFF8D6]' : 'hover:bg-[#F7F7F5]'
                        }`}
                      >
                        <div className="flex items-baseline justify-between gap-2">
                          <p className={`text-sm truncate ${msg.unread ? 'font-semibold text-[#0A0A0A]' : 'font-medium text-[#344054]'}`}>
                            {msg.from.replace(/<[^>]+>/g, '').trim() || msg.from}
                          </p>
                          {msg.unread && <span className="text-[11px] font-medium text-[#8A6D00] shrink-0">Unread</span>}
                        </div>
                        <p className="mt-0.5 text-sm text-[#0A0A0A] truncate">{msg.subject}</p>
                        <p className="mt-1 text-xs text-[#687080] line-clamp-1">{msg.snippet}</p>
                      </button>
                    </li>
                  );
                })}
              </ul>
              <article className="lg:col-span-7 p-6 flex flex-col">
                {selectedMail ? (
                  <>
                    <div className="pb-4 border-b border-[#E5E5E2]">
                      <h2 className="font-display text-lg font-semibold text-[#0A0A0A]">
                        {selectedMail.subject}
                      </h2>
                      <p className="mt-1 text-xs text-[#525866]">
                        From: {selectedMail.from}
                      </p>
                      {selectedMail.date && (
                        <p className="mt-0.5 text-xs font-mono text-[#687080] tabular-nums">
                          {selectedMail.date}
                        </p>
                      )}
                    </div>
                    <div className="py-5 text-sm text-[#344054] leading-relaxed whitespace-pre-wrap flex-1 max-h-[400px] overflow-y-auto">
                      {selectedMail.bodyText || selectedMail.snippet}
                    </div>
                    <div className="pt-4 border-t border-[#E5E5E2]">
                      <button
                        type="button"
                        onClick={() => openCompose(selectedMail)}
                        className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#0A0A0A] hover:bg-[#222222] rounded-md"
                      >
                        Reply via Gmail
                      </button>
                    </div>
                  </>
                ) : (
                  <p className="text-sm text-[#687080]">Select a message to read.</p>
                )}
              </article>
            </div>
          )}
        </div>
      ) : (
        <div className="bg-white border border-[#E5E5E2] rounded-lg grid grid-cols-1 lg:grid-cols-12 min-h-[460px]">
          <aside className="lg:col-span-3 p-4 border-b lg:border-b-0 lg:border-r border-[#E5E5E2] flex lg:flex-col gap-1 overflow-x-auto">
            {(['general', 'deals', 'sales', 'automation'] as MessageChannel[]).map((ch) => (
              <button
                key={ch}
                type="button"
                onClick={() => setChannel(ch)}
                className={`px-3 py-2 text-sm text-left rounded-md transition-colors whitespace-nowrap ${
                  channel === ch ? 'bg-[#FFF8D6] text-[#0A0A0A] font-medium' : 'text-[#525866] hover:bg-[#F7F7F5]'
                }`}
              >
                {ch.charAt(0).toUpperCase() + ch.slice(1)}
              </button>
            ))}
          </aside>

          <div className="lg:col-span-9 p-6 flex flex-col">
            <h2 className="text-base font-semibold text-[#0A0A0A] pb-3 border-b border-[#E5E5E2]">
              {channel.charAt(0).toUpperCase() + channel.slice(1)} channel
            </h2>

            <div className="flex-1 py-4 space-y-4 max-h-[380px] overflow-y-auto">
              {filteredChatter.length === 0 ? (
                <p className="text-sm text-[#687080] py-10 text-center">
                  No notes in this channel yet. Post a team update below.
                </p>
              ) : (
                filteredChatter.map((msg) => (
                  <div key={msg.id} className="pb-4 border-b border-[#F0F1F4] last:border-b-0">
                    <p className="text-xs text-[#687080]">
                      <span className="font-semibold text-[#0A0A0A]">{msg.authorName}</span>
                      {' · '}
                      <span>{msg.channel}</span>
                    </p>
                    <p className="mt-1 text-sm text-[#344054] whitespace-pre-wrap leading-relaxed">
                      {msg.body}
                    </p>
                  </div>
                ))
              )}
            </div>

            <form onSubmit={(e) => void handlePostNote(e)} className="pt-4 border-t border-[#E5E5E2] flex gap-2.5">
              <label htmlFor="chatter-input" className="sr-only">
                Post a note to {channel}
              </label>
              <input
                id="chatter-input"
                type="text"
                value={chatterBody}
                onChange={(e) => setChatterBody(e.target.value)}
                placeholder={`Write a note in ${channel}...`}
                className="flex-1 px-3 py-2 text-sm border border-[#D0D5DD] rounded-md"
              />
              <button
                type="submit"
                disabled={posting}
                className="px-4 py-2 text-sm font-medium text-white bg-[#0A0A0A] hover:bg-[#222222] rounded-md disabled:opacity-60"
              >
                Post
              </button>
            </form>
            {chatterError && <p className="mt-1.5 text-xs text-[#DC2626]">{chatterError}</p>}
          </div>
        </div>
      )}

      {/* Compose Email Modal (passes to explicit confirmation dialog before sending) */}
      {showCompose && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#14161A]/45 px-4 py-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="compose-title"
        >
          <div className="w-full max-w-lg bg-white border border-[#E5E5E2] rounded-lg p-6">
            <div className="flex items-center justify-between pb-4 border-b border-[#E5E5E2]">
              <h2 id="compose-title" className="text-base font-semibold text-[#0A0A0A]">
                {composeThreadId ? 'Reply via Gmail' : 'New Gmail message'}
              </h2>
              <button
                type="button"
                onClick={() => setShowCompose(false)}
                aria-label="Close compose email modal"
                className="p-1 text-[#687080] hover:text-[#0A0A0A]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleComposeSubmit} className="mt-4 space-y-4">
              <div>
                <label htmlFor="mail-to" className="block text-xs font-medium text-[#525866] mb-1">
                  To *
                </label>
                <input
                  id="mail-to"
                  type="email"
                  required
                  value={composeTo}
                  onChange={(e) => setComposeTo(e.target.value)}
                  placeholder="client@company.com"
                  className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-md"
                />
              </div>
              <div>
                <label htmlFor="mail-subject" className="block text-xs font-medium text-[#525866] mb-1">
                  Subject *
                </label>
                <input
                  id="mail-subject"
                  type="text"
                  required
                  value={composeSubject}
                  onChange={(e) => setComposeSubject(e.target.value)}
                  placeholder="Creative proposal follow-up"
                  className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-md"
                />
              </div>
              <div>
                <label htmlFor="mail-body" className="block text-xs font-medium text-[#525866] mb-1">
                  Message *
                </label>
                <textarea
                  id="mail-body"
                  rows={6}
                  required
                  value={composeBody}
                  onChange={(e) => setComposeBody(e.target.value)}
                  placeholder="Write your email..."
                  className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-md"
                />
              </div>
              <p className="text-xs text-[#687080]">
                You will review and confirm recipient details before the message is sent through Gmail.
              </p>
              <div className="pt-2 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowCompose(false)}
                  className="px-4 py-2 text-sm font-medium border border-[#D0D5DD] rounded-md"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-sm font-medium text-white bg-[#0A0A0A] hover:bg-[#222222] rounded-md"
                >
                  Review & send
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
