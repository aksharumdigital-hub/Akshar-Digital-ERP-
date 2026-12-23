import { useMemo, useState, type FormEvent } from 'react';
import {
  BarChart3,
  Check,
  CheckCheck,
  ExternalLink,
  FileText,
  Forward,
  Image as ImageIcon,
  Link2,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Plus,
  Search,
  Smile,
  Trash2,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import {
  buildSafeMailtoUrl,
  CHAT_QUICK_REACTIONS,
  getSafeHttpUrl,
  MESSAGE_CHANNELS,
  summarizePoll,
  summarizeReactions,
  tokenizeWhatsAppText,
} from '../lib/domain';
import {
  chatAttachmentInputSchema,
  chatLocationInputSchema,
  chatPollInputSchema,
} from '../lib/validation';
import type {
  ChatAttachment,
  ChatContactCard,
  ChatLocationCard,
  ChatPoll,
  MessageChannel,
  TeamMember,
} from '../types/crm';

// --- Safe WhatsApp Markdown Renderer (no dangerouslySetInnerHTML) ---

function highlightSearchSegments(text: string, query: string) {
  const q = query.trim();
  if (!q) return text;
  const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const parts = text.split(new RegExp(`(${escaped})`, 'gi'));
  if (parts.length <= 1) return text;
  return parts.map((part, idx) =>
    part.toLowerCase() === q.toLowerCase() ? (
      <mark key={idx} className="bg-[#FECD04] text-[#0A0A0A] rounded px-0.5">
        {part}
      </mark>
    ) : (
      part
    )
  );
}

export function FormattedWhatsAppText({
  text,
  searchQuery = '',
  isDark = false,
}: {
  text: string;
  searchQuery?: string;
  isDark?: boolean;
}) {
  const tokens = useMemo(() => tokenizeWhatsAppText(text), [text]);
  if (tokens.length === 0) return null;

  return (
    <span className="whitespace-pre-wrap break-words">
      {tokens.map((tok, i) => {
        if (tok.type === 'bold') {
          return (
            <strong key={i} className="font-bold">
              {highlightSearchSegments(tok.value, searchQuery)}
            </strong>
          );
        }
        if (tok.type === 'italic') {
          return (
            <em key={i} className="italic">
              {highlightSearchSegments(tok.value, searchQuery)}
            </em>
          );
        }
        if (tok.type === 'strike') {
          return (
            <del key={i} className="line-through opacity-80">
              {highlightSearchSegments(tok.value, searchQuery)}
            </del>
          );
        }
        if (tok.type === 'code') {
          return (
            <code
              key={i}
              className={`font-mono text-[12px] px-1 py-0.5 rounded ${
                isDark ? 'bg-white/15 text-[#FECD04]' : 'bg-black/8 text-[#0A0A0A]'
              }`}
            >
              {tok.value}
            </code>
          );
        }
        if (tok.type === 'codeblock') {
          return (
            <pre
              key={i}
              className="my-1.5 p-2 rounded-md bg-[#0A0A0A] text-[#F7F7F5] font-mono text-[12px] overflow-x-auto"
            >
              <code>{tok.value}</code>
            </pre>
          );
        }
        if (tok.type === 'url') {
          return (
            <a
              key={i}
              href={tok.value}
              target="_blank"
              rel="noopener noreferrer"
              className="underline decoration-dotted underline-offset-2 text-[#0369A1] hover:text-[#075985] break-all font-medium"
            >
              {highlightSearchSegments(tok.value, searchQuery)}
            </a>
          );
        }
        if (tok.type === 'mention') {
          return (
            <span
              key={i}
              className="inline-block font-semibold px-1 rounded bg-[#0A0A0A]/10 text-[#0A0A0A]"
            >
              {tok.value}
            </span>
          );
        }
        return <span key={i}>{highlightSearchSegments(tok.value, searchQuery)}</span>;
      })}
    </span>
  );
}

// --- Emoji Picker ---

const EMOJI_GROUPS: { id: string; label: string; emojis: string[] }[] = [
  {
    id: 'smileys',
    label: 'Smileys',
    emojis: [
      '😀', '😁', '😂', '🤣', '😊', '😍', '🥰', '😎',
      '🤔', '🤩', '🥳', '😅', '🙌', '🤗', '😇', '😉',
      '😮', '😢', '😡', '🤯', '😴', '🙏', '💯', '✨',
    ],
  },
  {
    id: 'gestures',
    label: 'Reactions',
    emojis: [
      '👍', '👎', '👏', '🤝', '✌️', '👌', '💪', '🤞',
      '❤️', '🧡', '💛', '💚', '💙', '💜', '🖤', '🔥',
      '⭐', '🌟', '🎉', '🎊', '✅', '❌', '⚠️', '🚀',
    ],
  },
  {
    id: 'work',
    label: 'Work & Creative',
    emojis: [
      '💼', '📊', '📈', '💰', '🧾', '📌', '📍', '📅',
      '⏰', '📝', '📎', '📁', '💡', '🎯', '🏆', '📣',
      '🎬', '🎥', '📸', '🎨', '✏️', '💻', '📱', '☕',
    ],
  },
];

export function EmojiPickerPopover({
  onSelect,
  onClose,
}: {
  onSelect: (emoji: string) => void;
  onClose: () => void;
}) {
  const [tab, setTab] = useState(EMOJI_GROUPS[0].id);
  const current = EMOJI_GROUPS.find((g) => g.id === tab) ?? EMOJI_GROUPS[0];

  return (
    <div className="w-72 bg-white border border-[#E5E5E2] rounded-xl shadow-xl overflow-hidden z-40">
      <div className="flex items-center justify-between px-3 py-2 border-b border-[#E5E5E2] bg-[#F7F7F5]">
        <div className="flex items-center gap-1">
          {EMOJI_GROUPS.map((g) => (
            <button
              key={g.id}
              type="button"
              onClick={() => setTab(g.id)}
              className={`px-2 py-1 text-[10px] font-semibold rounded-md transition-colors ${
                tab === g.id ? 'bg-[#0A0A0A] text-[#FECD04]' : 'text-[#525866] hover:bg-[#E5E5E2]/60'
              }`}
            >
              {g.label}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close emoji picker"
          className="p-0.5 text-[#687080] hover:text-[#0A0A0A]"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
      <div className="p-2.5 grid grid-cols-8 gap-1 max-h-48 overflow-y-auto">
        {current.emojis.map((emoji) => (
          <button
            key={emoji}
            type="button"
            onClick={() => onSelect(emoji)}
            className="w-8 h-8 flex items-center justify-center text-lg rounded-md hover:bg-[#FFF8D6] transition-colors"
          >
            {emoji}
          </button>
        ))}
      </div>
      <div className="px-3 py-1.5 bg-[#FAF9F6] border-t border-[#F1F1EE] flex items-center gap-1">
        <Smile className="w-3 h-3 text-[#687080]" />
        <span className="text-[10px] text-[#687080]">Quick:</span>
        {CHAT_QUICK_REACTIONS.slice(0, 6).map((e) => (
          <button
            key={e}
            type="button"
            onClick={() => onSelect(e)}
            className="text-xs px-1 hover:scale-110 transition-transform"
          >
            {e}
          </button>
        ))}
      </div>
    </div>
  );
}

// --- Rich Message Cards ---

export function PollCard({
  poll,
  currentUserUid,
  canVote,
  onVote,
}: {
  poll: ChatPoll;
  currentUserUid: string;
  canVote: boolean;
  onVote: (optionIndex: number) => void;
}) {
  const summary = useMemo(() => summarizePoll(poll, currentUserUid), [poll, currentUserUid]);

  return (
    <div className="min-w-[230px] max-w-[320px] space-y-2.5">
      <div className="flex items-start gap-2">
        <BarChart3 className="w-4 h-4 text-[#0A0A0A] shrink-0 mt-0.5" />
        <div>
          <p className="text-sm font-semibold text-[#0A0A0A] leading-snug">{poll.question}</p>
          <p className="text-[10px] text-[#687080]">
            {poll.allowMultiple ? 'Select one or more' : 'Select one'} · {summary.totalVoters} voter
            {summary.totalVoters === 1 ? '' : 's'}
          </p>
        </div>
      </div>

      <div className="space-y-2">
        {summary.options.map((opt) => (
          <button
            key={opt.index}
            type="button"
            disabled={!canVote}
            onClick={() => onVote(opt.index)}
            className="w-full text-left group disabled:cursor-default"
          >
            <div className="flex items-center justify-between gap-2 text-xs mb-1">
              <span className="inline-flex items-center gap-2 min-w-0">
                <span
                  className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                    opt.selectedByMe
                      ? 'bg-[#0A0A0A] border-[#0A0A0A] text-[#FECD04]'
                      : 'border-[#9CA3AF] bg-white group-hover:border-[#0A0A0A]'
                  }`}
                >
                  {opt.selectedByMe && <Check className="w-2.5 h-2.5" />}
                </span>
                <span className="font-medium text-[#0A0A0A] truncate">{opt.label}</span>
              </span>
              <span className="font-mono text-[10px] text-[#525866] shrink-0 tabular-nums">
                {opt.votes} ({opt.percent}%)
              </span>
            </div>
            <div className="w-full h-1.5 bg-black/10 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  opt.selectedByMe ? 'bg-[#0A0A0A]' : 'bg-[#687080]/60'
                }`}
                style={{ width: `${opt.percent}%` }}
              />
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}

export function AttachmentCard({ attachment }: { attachment: ChatAttachment }) {
  const safeUrl = getSafeHttpUrl(attachment.url);
  const [imgFailed, setImgFailed] = useState(false);

  if (!safeUrl) return null;

  if (attachment.kind === 'image' && !imgFailed) {
    return (
      <div className="mb-1.5 rounded-lg overflow-hidden border border-black/10 bg-white max-w-[300px]">
        <a href={safeUrl} target="_blank" rel="noopener noreferrer" className="block">
          <img
            src={safeUrl}
            alt={attachment.title}
            onError={() => setImgFailed(true)}
            className="w-full max-h-60 object-cover"
            loading="lazy"
          />
        </a>
        <div className="px-2.5 py-1.5 flex items-center justify-between gap-2 text-[11px] bg-white">
          <span className="font-medium text-[#0A0A0A] truncate">{attachment.title}</span>
          <a
            href={safeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#0369A1] hover:underline shrink-0 inline-flex items-center gap-0.5"
          >
            Open <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      </div>
    );
  }

  return (
    <a
      href={safeUrl}
      target="_blank"
      rel="noopener noreferrer"
      className="mb-1.5 flex items-center gap-2.5 p-2.5 rounded-lg bg-white/95 border border-black/10 hover:border-[#0A0A0A] transition-colors min-w-[220px] max-w-[320px]"
    >
      <div className="w-9 h-9 rounded-lg bg-[#0A0A0A] text-[#FECD04] flex items-center justify-center shrink-0">
        {attachment.kind === 'image' ? (
          <ImageIcon className="w-4 h-4" />
        ) : attachment.kind === 'file' ? (
          <FileText className="w-4 h-4" />
        ) : (
          <Link2 className="w-4 h-4" />
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold text-[#0A0A0A] truncate">{attachment.title}</p>
        <p className="text-[10px] text-[#687080] truncate">{safeUrl.replace(/^https?:\/\//i, '')}</p>
      </div>
      <ExternalLink className="w-3.5 h-3.5 text-[#687080] shrink-0" />
    </a>
  );
}

export function ContactShareCard({
  contact,
  onStartDm,
}: {
  contact: ChatContactCard;
  onStartDm?: () => void;
}) {
  const safeMail = buildSafeMailtoUrl({
    to: contact.email,
    subject: '',
    body: '',
  });
  return (
    <div className="mb-1.5 p-2.5 rounded-lg bg-white/95 border border-black/10 min-w-[220px] max-w-[300px] space-y-2">
      <div className="flex items-center gap-2.5">
        <div className="w-9 h-9 rounded-full bg-[#0A0A0A] text-[#FECD04] text-xs font-bold flex items-center justify-center shrink-0">
          {contact.name.slice(0, 2).toUpperCase()}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold text-[#0A0A0A] truncate">{contact.name}</p>
          <p className="text-[10px] text-[#687080] truncate">{contact.role || 'Contact'}</p>
        </div>
      </div>
      {(contact.phone || contact.email) && (
        <div className="text-[11px] text-[#525866] space-y-0.5 pt-1 border-t border-[#F1F1EE]">
          {contact.phone && (
            <p className="flex items-center gap-1.5 truncate">
              <Phone className="w-3 h-3 shrink-0" />
              {contact.phone}
            </p>
          )}
          {contact.email && (
            <p className="flex items-center gap-1.5 truncate">
              <Mail className="w-3 h-3 shrink-0" />
              {contact.email}
            </p>
          )}
        </div>
      )}
      {(onStartDm || safeMail) && (
        <div className="flex items-center gap-1.5 pt-1">
          {onStartDm && (
            <button
              type="button"
              onClick={onStartDm}
              className="flex-1 inline-flex items-center justify-center gap-1 py-1 text-[11px] font-semibold bg-[#FECD04] text-[#0A0A0A] rounded-md hover:bg-[#E5B800]"
            >
              <MessageCircle className="w-3 h-3" />
              Message
            </button>
          )}
          {safeMail && (
            <a
              href={safeMail}
              className="flex-1 inline-flex items-center justify-center gap-1 py-1 text-[11px] font-semibold bg-[#F7F7F5] text-[#0A0A0A] border border-[#E5E5E2] rounded-md hover:border-[#0A0A0A]"
            >
              <Mail className="w-3 h-3" />
              Email
            </a>
          )}
        </div>
      )}
    </div>
  );
}

export function LocationShareCard({ location }: { location: ChatLocationCard }) {
  const safeUrl = getSafeHttpUrl(location.url);
  return (
    <div className="mb-1.5 rounded-lg overflow-hidden bg-white/95 border border-black/10 min-w-[220px] max-w-[300px]">
      <div className="h-20 bg-[#EAE6DC] relative flex items-center justify-center">
        <div className="w-9 h-9 rounded-full bg-[#DC2626] text-white flex items-center justify-center shadow-md">
          <MapPin className="w-4 h-4" />
        </div>
      </div>
      <div className="p-2.5 flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-[#0A0A0A] truncate">{location.label}</p>
          {location.address && (
            <p className="text-[10px] text-[#687080] line-clamp-2">{location.address}</p>
          )}
        </div>
        {safeUrl && (
          <a
            href={safeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[10px] font-semibold text-[#0369A1] hover:underline shrink-0 inline-flex items-center gap-0.5 mt-0.5"
          >
            Map <ExternalLink className="w-3 h-3" />
          </a>
        )}
      </div>
    </div>
  );
}

// --- Modal Shell ---

function ChatModalShell({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-xl border border-[#E5E5E2] shadow-2xl overflow-hidden">
        <div className="px-4 py-3 bg-[#0A0A0A] text-white flex items-center justify-between">
          <h3 className="text-sm font-semibold">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1 text-[#A3A3A3] hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-4">{children}</div>
      </div>
    </div>
  );
}

// --- Create Poll Modal ---

export function CreatePollModal({
  onSubmit,
  onClose,
}: {
  onSubmit: (poll: { question: string; allowMultiple: boolean; options: string[] }) => Promise<void>;
  onClose: () => void;
}) {
  const [question, setQuestion] = useState('');
  const [options, setOptions] = useState(['', '']);
  const [allowMultiple, setAllowMultiple] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const cleaned = options.map((o) => o.trim()).filter(Boolean);
    const parsed = chatPollInputSchema.safeParse({
      question,
      allowMultiple,
      options: cleaned,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || 'Fill in the poll question and at least 2 options.');
      return;
    }
    setBusy(true);
    try {
      await onSubmit(parsed.data);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send poll.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <ChatModalShell title="Create Poll" onClose={onClose}>
      <form onSubmit={(e) => void handleSave(e)} className="space-y-3">
        {error && (
          <p className="text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] px-3 py-1.5 rounded">
            {error}
          </p>
        )}
        <div>
          <label className="block text-xs font-medium text-[#525866] mb-1">Question</label>
          <input
            autoFocus
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="e.g. Which creative concept should we pitch?"
            className="w-full px-3 py-2 text-sm border border-[#E5E5E2] rounded-md"
          />
        </div>
        <div className="space-y-2">
          <label className="block text-xs font-medium text-[#525866]">Options</label>
          {options.map((opt, idx) => (
            <div key={idx} className="flex items-center gap-1.5">
              <input
                value={opt}
                onChange={(e) => {
                  const next = [...options];
                  next[idx] = e.target.value;
                  setOptions(next);
                }}
                placeholder={`Option ${idx + 1}`}
                className="flex-1 px-3 py-1.5 text-sm border border-[#E5E5E2] rounded-md"
              />
              {options.length > 2 && (
                <button
                  type="button"
                  onClick={() => setOptions(options.filter((_, i) => i !== idx))}
                  className="p-1.5 text-[#8C8C8C] hover:text-[#DC2626]"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          ))}
          {options.length < 8 && (
            <button
              type="button"
              onClick={() => setOptions([...options, ''])}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#0A0A0A] hover:underline"
            >
              <Plus className="w-3.5 h-3.5" /> Add option
            </button>
          )}
        </div>
        <label className="flex items-center gap-2 text-xs text-[#525866] cursor-pointer">
          <input
            type="checkbox"
            checked={allowMultiple}
            onChange={(e) => setAllowMultiple(e.target.checked)}
            className="rounded border-[#D0D5DD]"
          />
          Allow multiple answers
        </label>
        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 text-xs font-semibold text-[#525866] bg-[#F7F7F5] rounded-md"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={busy}
            className="px-4 py-1.5 text-xs font-semibold text-[#0A0A0A] bg-[#FECD04] hover:bg-[#E5B800] rounded-md disabled:opacity-50"
          >
            {busy ? 'Sending...' : 'Send Poll'}
          </button>
        </div>
      </form>
    </ChatModalShell>
  );
}

// --- Attachment Modal ---

export function AttachmentModal({
  onSubmit,
  onClose,
}: {
  onSubmit: (attachment: ChatAttachment, caption: string) => Promise<void>;
  onClose: () => void;
}) {
  const [kind, setKind] = useState<'link' | 'image' | 'file'>('link');
  const [title, setTitle] = useState('');
  const [url, setUrl] = useState('');
  const [caption, setCaption] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const parsed = chatAttachmentInputSchema.safeParse({ kind, title, url });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || 'Enter a valid title and https:// URL.');
      return;
    }
    setBusy(true);
    try {
      await onSubmit(parsed.data, caption.trim() || parsed.data.title);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send attachment.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <ChatModalShell title="Share Image, File or Link" onClose={onClose}>
      <form onSubmit={(e) => void handleSave(e)} className="space-y-3">
        {error && (
          <p className="text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] px-3 py-1.5 rounded">
            {error}
          </p>
        )}
        <div className="grid grid-cols-3 gap-1.5">
          {(
            [
              { id: 'link', label: 'Link', icon: Link2 },
              { id: 'image', label: 'Image URL', icon: ImageIcon },
              { id: 'file', label: 'Document', icon: FileText },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setKind(item.id)}
                className={`flex items-center justify-center gap-1.5 py-2 text-xs font-semibold rounded-md border ${
                  kind === item.id
                    ? 'bg-[#0A0A0A] text-[#FECD04] border-[#0A0A0A]'
                    : 'bg-[#F7F7F5] text-[#525866] border-[#E5E5E2]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>
        <div>
          <label className="block text-xs font-medium text-[#525866] mb-1">Title / Filename</label>
          <input
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={kind === 'image' ? 'Campaign Banner v2' : 'Q1 Brand Deck.pdf'}
            className="w-full px-3 py-2 text-sm border border-[#E5E5E2] rounded-md"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-[#525866] mb-1">
            URL (https:// Drive, Figma, Docs, Image...)
          </label>
          <input
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://..."
            className="w-full px-3 py-2 text-sm border border-[#E5E5E2] rounded-md"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-[#525866] mb-1">Caption (optional)</label>
          <input
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            placeholder="Add a short note..."
            className="w-full px-3 py-2 text-sm border border-[#E5E5E2] rounded-md"
          />
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 text-xs font-semibold text-[#525866] bg-[#F7F7F5] rounded-md"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={busy}
            className="px-4 py-1.5 text-xs font-semibold text-[#0A0A0A] bg-[#FECD04] hover:bg-[#E5B800] rounded-md disabled:opacity-50"
          >
            {busy ? 'Sending...' : 'Send'}
          </button>
        </div>
      </form>
    </ChatModalShell>
  );
}

// --- Share Contact Modal ---

export function ShareContactModal({
  members,
  onSubmit,
  onClose,
}: {
  members: TeamMember[];
  onSubmit: (contact: ChatContactCard) => Promise<void>;
  onClose: () => void;
}) {
  const [search, setSearch] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return members.filter(
      (m) =>
        !q ||
        m.name.toLowerCase().includes(q) ||
        m.role.toLowerCase().includes(q) ||
        m.email.toLowerCase().includes(q)
    );
  }, [members, search]);

  return (
    <ChatModalShell title="Share Contact Card" onClose={onClose}>
      <div className="space-y-3">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-[#8C8C8C] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            autoFocus
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search employee..."
            className="w-full pl-8 pr-3 py-1.5 text-xs border border-[#E5E5E2] rounded-md"
          />
        </div>
        <div className="max-h-64 overflow-y-auto divide-y divide-[#F1F1EE] border border-[#E5E5E2] rounded-lg">
          {filtered.length === 0 ? (
            <p className="p-4 text-xs text-center text-[#8C8C8C]">No contacts found.</p>
          ) : (
            filtered.map((m) => (
              <button
                key={m.id}
                type="button"
                disabled={busyId !== null}
                onClick={async () => {
                  setBusyId(m.id);
                  try {
                    await onSubmit({
                      name: m.name,
                      role: m.role,
                      email: m.email || '',
                      phone: m.phone || '',
                      memberId: m.id,
                    });
                    onClose();
                  } finally {
                    setBusyId(null);
                  }
                }}
                className="w-full flex items-center justify-between gap-2 px-3 py-2 text-left hover:bg-[#FFF8D6]"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#0A0A0A] truncate">{m.name}</p>
                  <p className="text-[11px] text-[#687080] truncate">{m.role}</p>
                </div>
                <UserCheck className="w-4 h-4 text-[#8A6D00] shrink-0" />
              </button>
            ))
          )}
        </div>
      </div>
    </ChatModalShell>
  );
}

// --- Share Location Modal ---

export function ShareLocationModal({
  onSubmit,
  onClose,
}: {
  onSubmit: (loc: ChatLocationCard) => Promise<void>;
  onClose: () => void;
}) {
  const [label, setLabel] = useState('');
  const [address, setAddress] = useState('');
  const [url, setUrl] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const computedUrl =
      url.trim() ||
      `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
        `${label} ${address}`.trim()
      )}`;
    const parsed = chatLocationInputSchema.safeParse({
      label,
      address,
      url: computedUrl,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || 'Enter a location name.');
      return;
    }
    setBusy(true);
    try {
      await onSubmit(parsed.data);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to share location.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <ChatModalShell title="Share Location" onClose={onClose}>
      <form onSubmit={(e) => void handleSave(e)} className="space-y-3">
        {error && (
          <p className="text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] px-3 py-1.5 rounded">
            {error}
          </p>
        )}
        <div>
          <label className="block text-xs font-medium text-[#525866] mb-1">Place / Studio Name</label>
          <input
            autoFocus
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="SurtieBhaiyo Studio A"
            className="w-full px-3 py-2 text-sm border border-[#E5E5E2] rounded-md"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-[#525866] mb-1">Address (optional)</label>
          <input
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="Street, Area, City"
            className="w-full px-3 py-2 text-sm border border-[#E5E5E2] rounded-md"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-[#525866] mb-1">
            Google Maps URL (optional)
          </label>
          <input
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="Auto-generated if left blank"
            className="w-full px-3 py-2 text-sm border border-[#E5E5E2] rounded-md"
          />
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 text-xs font-semibold text-[#525866] bg-[#F7F7F5] rounded-md"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={busy}
            className="px-4 py-1.5 text-xs font-semibold text-[#0A0A0A] bg-[#FECD04] hover:bg-[#E5B800] rounded-md disabled:opacity-50"
          >
            {busy ? 'Sharing...' : 'Share Location'}
          </button>
        </div>
      </form>
    </ChatModalShell>
  );
}

// --- Forward Message Modal ---

export function ForwardMessageModal({
  peers,
  onForwardToChannel,
  onForwardToPeer,
  onClose,
}: {
  peers: { uid: string; name: string; role: string }[];
  onForwardToChannel: (channel: MessageChannel) => Promise<void>;
  onForwardToPeer: (peerUid: string) => Promise<void>;
  onClose: () => void;
}) {
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState(false);

  const q = search.trim().toLowerCase();
  const channels = MESSAGE_CHANNELS.filter(
    (c) => c.kind !== 'legacy' && (!q || c.label.toLowerCase().includes(q))
  );
  const filteredPeers = peers.filter(
    (p) => !q || p.name.toLowerCase().includes(q) || p.role.toLowerCase().includes(q)
  );

  return (
    <ChatModalShell title="Forward message to..." onClose={onClose}>
      <div className="space-y-3">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-[#8C8C8C] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            autoFocus
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search team group or teammate..."
            className="w-full pl-8 pr-3 py-1.5 text-xs border border-[#E5E5E2] rounded-md"
          />
        </div>
        <div className="max-h-72 overflow-y-auto divide-y divide-[#F1F1EE] border border-[#E5E5E2] rounded-lg">
          <p className="px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#687080] bg-[#FAF9F6]">
            Team Groups
          </p>
          {channels.map((ch) => (
            <button
              key={ch.id}
              type="button"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await onForwardToChannel(ch.id);
                  onClose();
                } finally {
                  setBusy(false);
                }
              }}
              className="w-full flex items-center justify-between gap-2 px-3 py-2 text-left hover:bg-[#FFF8D6]"
            >
              <span className="inline-flex items-center gap-2 text-xs font-semibold text-[#0A0A0A]">
                <Users className="w-3.5 h-3.5 text-[#687080]" />
                {ch.label}
              </span>
              <Forward className="w-3.5 h-3.5 text-[#8C8C8C]" />
            </button>
          ))}
          {filteredPeers.length > 0 && (
            <>
              <p className="px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#687080] bg-[#FAF9F6]">
                Direct Chats
              </p>
              {filteredPeers.map((p) => (
                <button
                  key={p.uid}
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    try {
                      await onForwardToPeer(p.uid);
                      onClose();
                    } finally {
                      setBusy(false);
                    }
                  }}
                  className="w-full flex items-center justify-between gap-2 px-3 py-2 text-left hover:bg-[#FFF8D6]"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#0A0A0A] truncate">{p.name}</p>
                    <p className="text-[10px] text-[#687080] truncate">{p.role}</p>
                  </div>
                  <Forward className="w-3.5 h-3.5 text-[#8C8C8C] shrink-0" />
                </button>
              ))}
            </>
          )}
        </div>
      </div>
    </ChatModalShell>
  );
}

// --- Message Info Modal ---

export function MessageInfoModal({
  authorName,
  body,
  createdAtLabel,
  editedAtMs,
  isDm,
  readByRecipient,
  readAtMs,
  reactions,
  currentUserUid,
  resolveUserName,
  onClose,
}: {
  authorName: string;
  body: string;
  createdAtLabel: string;
  editedAtMs?: number;
  isDm: boolean;
  readByRecipient?: boolean;
  readAtMs?: number;
  reactions?: Record<string, string>;
  currentUserUid: string;
  resolveUserName: (uid: string) => string;
  onClose: () => void;
}) {
  const reactionSummary = useMemo(
    () => summarizeReactions(reactions, currentUserUid),
    [reactions, currentUserUid]
  );

  return (
    <ChatModalShell title="Message Info" onClose={onClose}>
      <div className="space-y-4">
        <div className="p-3 rounded-lg bg-[#FFF3B8] border border-[#F2D35B] text-sm text-[#0A0A0A]">
          <p className="text-[11px] font-bold text-[#687080] mb-1">{authorName}</p>
          <p className="whitespace-pre-wrap break-words text-xs">{body}</p>
        </div>

        <div className="space-y-2 text-xs">
          <div className="flex items-center justify-between py-1.5 border-b border-[#F1F1EE]">
            <span className="text-[#687080]">Sent</span>
            <span className="font-medium text-[#0A0A0A]">{createdAtLabel}</span>
          </div>
          {editedAtMs && (
            <div className="flex items-center justify-between py-1.5 border-b border-[#F1F1EE]">
              <span className="text-[#687080]">Last Edited</span>
              <span className="font-medium text-[#0A0A0A]">
                {new Intl.DateTimeFormat('en-US', {
                  month: 'short',
                  day: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                }).format(new Date(editedAtMs))}
              </span>
            </div>
          )}
          {isDm && (
            <div className="flex items-center justify-between py-1.5 border-b border-[#F1F1EE]">
              <span className="text-[#687080]">Read Receipt</span>
              <span className="inline-flex items-center gap-1 font-semibold">
                {readByRecipient ? (
                  <>
                    <CheckCheck className="w-4 h-4 text-[#0284C7]" />
                    <span className="text-[#0284C7]">
                      Read
                      {readAtMs
                        ? ` · ${new Intl.DateTimeFormat('en-US', {
                            hour: '2-digit',
                            minute: '2-digit',
                          }).format(new Date(readAtMs))}`
                        : ''}
                    </span>
                  </>
                ) : (
                  <>
                    <CheckCheck className="w-4 h-4 text-[#687080]" />
                    <span className="text-[#687080]">Delivered</span>
                  </>
                )}
              </span>
            </div>
          )}
        </div>

        {reactionSummary.length > 0 && (
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#687080] mb-2">
              Reactions
            </p>
            <div className="space-y-1.5 max-h-36 overflow-y-auto">
              {reactionSummary.map((item) => (
                <div
                  key={item.emoji}
                  className="flex items-center justify-between gap-2 text-xs px-2.5 py-1.5 rounded-md bg-[#FAF9F6] border border-[#F1F1EE]"
                >
                  <span className="text-base">{item.emoji}</span>
                  <span className="text-[#525866] truncate flex-1">
                    {item.uids.map((uid) => (uid === currentUserUid ? 'You' : resolveUserName(uid))).join(', ')}
                  </span>
                  <span className="font-mono text-[10px] font-semibold text-[#0A0A0A]">
                    {item.count}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </ChatModalShell>
  );
}
