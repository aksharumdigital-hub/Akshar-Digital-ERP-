import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import {
  Archive,
  ArchiveRestore,
  ArrowLeft,
  BarChart3,
  Bell,
  BellOff,
  Check,
  CheckCheck,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  ExternalLink,
  Forward,
  Info,
  Link2,
  LogIn,
  MapPin,
  MessageCircle,
  MessageSquare,
  Mic,
  MicOff,
  MoreVertical,
  Paperclip,
  Pencil,
  Pin,
  PinOff,
  Plus,
  Reply,
  Search,
  Send,
  Smile,
  Star,
  Trash2,
  UserCheck,
  UserMinus,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  CHAT_QUICK_REACTIONS,
  countUnreadDirectMessages,
  countUnreadGroupMessages,
  extractSafeUrlsFromText,
  formatHoursCompact,
  getDirectChatThreadId,
  getFunctionalTeamMeta,
  getMemberTeams,
  getTeamRemovalUpdate,
  memberBelongsToTeam,
  MESSAGE_CHANNELS,
  normalizeFunctionalTeam,
  summarizeReactions,
  toggleMemberTeam,
  togglePollVote,
  toggleReactionMap,
} from '../lib/domain';
import { directMessageInputSchema, messageInputSchema } from '../lib/validation';
import {
  AttachmentCard,
  AttachmentModal,
  ContactShareCard,
  CreatePollModal,
  EmojiPickerPopover,
  FormattedWhatsAppText,
  ForwardMessageModal,
  LocationShareCard,
  MessageInfoModal,
  PollCard,
  ShareContactModal,
  ShareLocationModal,
} from './ChatHelpers';
import { NotificationsModule } from './NotificationsModule';
import type {
  AgencyMessage,
  AppNotification,
  ChatAttachment,
  ChatContactCard,
  ChatLocationCard,
  ChatMessageType,
  ChatPoll,
  DirectMessage,
  FunctionalTeam,
  Lead,
  MessageChannel,
  PermissionLevel,
  TeamMember,
  WorkspaceUser,
} from '../types/crm';

interface DiscussionsModuleProps {
  messages: AgencyMessage[];
  directMessages: DirectMessage[];
  teamMembers: TeamMember[];
  users: WorkspaceUser[];
  leads: Lead[];
  currentUserUid: string;
  currentUserName: string;
  currentUserEmail: string;
  accessLevel: PermissionLevel;
  isAdmin: boolean;
  onUpdateMemberTeams: (
    memberId: string,
    nextDepartments: FunctionalTeam[],
    nextPrimary?: FunctionalTeam
  ) => Promise<void>;
  hasCheckedInToday: boolean;
  isCurrentlyCheckedIn: boolean;
  todayWorkedHours: number;
  dailyTargetHours: number;
  notCheckedInMembers: TeamMember[];
  onQuickCheckIn: () => Promise<void>;
  onSendCheckInReminder: (channel: MessageChannel, missingMembers: TeamMember[]) => Promise<void>;
  notifications: AppNotification[];
  unreadNotificationsCount: number;
  assignableUsers: { uid: string; name: string; email: string }[];
  onSendInMail: (
    data: Omit<AppNotification, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onMarkNotificationRead: (item: AppNotification, read: boolean) => Promise<void>;
  onMarkAllNotificationsRead: () => Promise<void>;
  onAutoDeleteNotifications?: (items: AppNotification[]) => Promise<void>;
  onDeleteNotification: (item: AppNotification) => void;
  initialTab?: 'chats' | 'alerts';
  initialTabToken?: number;
  onPostMessage: (
    data: Omit<AgencyMessage, 'id' | 'ownerId' | 'createdAt'>
  ) => Promise<void>;
  onUpdateMessageBody: (messageId: string, body: string) => Promise<void>;
  onUpdateMessageReactions: (messageId: string, nextReactions: Record<string, string>) => Promise<void>;
  onSetMessagePinned: (messageId: string, pinned: boolean) => Promise<void>;
  onUpdateMessagePoll: (messageId: string, poll: ChatPoll) => Promise<void>;
  onDeleteMessage: (message: AgencyMessage) => void;
  onPostDirectMessage: (
    data: Omit<DirectMessage, 'id' | 'ownerId' | 'createdAt'>
  ) => Promise<void>;
  onUpdateDirectMessageBody: (dmId: string, body: string) => Promise<void>;
  onUpdateDirectMessageReactions: (dmId: string, nextReactions: Record<string, string>) => Promise<void>;
  onSetDirectMessagePinned: (dmId: string, pinned: boolean) => Promise<void>;
  onUpdateDirectMessagePoll: (dmId: string, poll: ChatPoll) => Promise<void>;
  onMarkDirectMessageRead: (dmId: string) => Promise<void>;
  onDeleteDirectMessage: (dm: DirectMessage) => void;
  onOpenLead: (leadId: string) => void;
}

type ActiveChat =
  | { kind: 'channel'; channel: MessageChannel }
  | { kind: 'dm'; peerUid: string };

type SidebarTab = 'all' | 'unread' | 'teams' | 'direct' | 'alerts' | 'starred' | 'archived';
type InfoTab = 'overview' | 'members' | 'media' | 'starred';
type WallpaperTheme = 'warm' | 'light' | 'sand' | 'dark';

interface PeerContact {
  uid: string;
  name: string;
  email: string;
  role: string;
  teams: FunctionalTeam[];
}

interface ReplyTarget {
  id: string;
  author: string;
  preview: string;
}

interface NormalizedChatMessage {
  id: string;
  chatKey: string;
  isDm: boolean;
  ownerId: string;
  authorName: string;
  authorEmail: string;
  body: string;
  createdAt: unknown;
  messageType?: ChatMessageType;
  linkedLeadId?: string;
  replyToId?: string;
  replyToAuthor?: string;
  replyToPreview?: string;
  forwarded?: boolean;
  edited?: boolean;
  editedAtMs?: number;
  pinned?: boolean;
  reactions?: Record<string, string>;
  poll?: ChatPoll;
  attachment?: ChatAttachment;
  contact?: ChatContactCard;
  location?: ChatLocationCard;
  readByRecipient?: boolean;
  readAtMs?: number;
  rawAgency?: AgencyMessage;
  rawDm?: DirectMessage;
}

interface LocalChatPrefs {
  pinnedChats: string[];
  mutedChats: string[];
  archivedChats: string[];
  starredIds: string[];
  lastReadByChat: Record<string, number>;
  wallpaper: WallpaperTheme;
}

const DEFAULT_PREFS: LocalChatPrefs = {
  pinnedChats: ['ch:general'],
  mutedChats: [],
  archivedChats: [],
  starredIds: [],
  lastReadByChat: {},
  wallpaper: 'warm',
};

const WALLPAPER_CLASSES: Record<WallpaperTheme, { label: string; className: string; isDark: boolean }> = {
  warm: {
    label: 'Classic',
    className:
      'bg-[#EFECE5] bg-[radial-gradient(#D9D4C8_1px,transparent_1px)] [background-size:16px_16px]',
    isDark: false,
  },
  light: {
    label: 'Minimal',
    className: 'bg-[#F4F4F2]',
    isDark: false,
  },
  sand: {
    label: 'Sand',
    className:
      'bg-[#F5EFE0] bg-[radial-gradient(#DFD3B5_1px,transparent_1px)] [background-size:18px_18px]',
    isDark: false,
  },
  dark: {
    label: 'Midnight',
    className:
      'bg-[#141414] bg-[radial-gradient(#262626_1px,transparent_1px)] [background-size:16px_16px]',
    isDark: true,
  },
};

const AUTHOR_COLORS = [
  '#0F766E',
  '#1D4ED8',
  '#B45309',
  '#7C3AED',
  '#BE123C',
  '#0369A1',
  '#15803D',
  '#9333EA',
];

function getAuthorColor(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }
  return AUTHOR_COLORS[Math.abs(hash) % AUTHOR_COLORS.length];
}

function getInitials(name: string): string {
  const parts = name
    .replace(/\(.*\)/g, '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'A';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

function getMessageDate(value: unknown): Date | null {
  if (!value) return new Date();
  if (typeof value === 'object' && value !== null) {
    if ('toDate' in value && typeof (value as { toDate: () => Date }).toDate === 'function') {
      const d = (value as { toDate: () => Date }).toDate();
      return d instanceof Date && !Number.isNaN(d.getTime()) ? d : null;
    }
    if ('seconds' in value && typeof (value as { seconds: number }).seconds === 'number') {
      return new Date((value as { seconds: number }).seconds * 1000);
    }
  }
  if (typeof value === 'string') {
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  return null;
}

function getMessageMs(value: unknown): number {
  const d = getMessageDate(value);
  return d ? d.getTime() : 0;
}

function formatClock(value: unknown): string {
  const d = getMessageDate(value);
  if (!d) return '';
  return new Intl.DateTimeFormat('en-US', { hour: '2-digit', minute: '2-digit' }).format(d);
}

function formatFullDateTime(value: unknown): string {
  const d = getMessageDate(value);
  if (!d) return 'Just now';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

function formatListTime(value: unknown): string {
  const d = getMessageDate(value);
  if (!d) return '';
  const now = new Date();
  if (d.toDateString() === now.toDateString()) return formatClock(d);
  const yest = new Date(now);
  yest.setDate(now.getDate() - 1);
  if (d.toDateString() === yest.toDateString()) return 'Yesterday';
  return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' }).format(d);
}

function formatDayDivider(value: unknown): string {
  const d = getMessageDate(value);
  if (!d) return 'Today';
  const now = new Date();
  if (d.toDateString() === now.toDateString()) return 'Today';
  const yest = new Date(now);
  yest.setDate(now.getDate() - 1);
  if (d.toDateString() === yest.toDateString()) return 'Yesterday';
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: d.getFullYear() !== now.getFullYear() ? 'numeric' : undefined,
  }).format(d);
}

function isDepartmentTeamId(id: string): id is FunctionalTeam {
  return (
    id === 'founding' ||
    id === 'operation' ||
    id === 'marketing' ||
    id === 'ads' ||
    id === 'sales' ||
    id === 'content' ||
    id === 'video' ||
    id === 'photo' ||
    id === 'design' ||
    id === 'finance' ||
    id === 'surtiebhaiyo' ||
    id === 'surtiebhaiyo_studios'
  );
}

function getPreviewText(m: {
  body: string;
  messageType?: ChatMessageType;
  poll?: ChatPoll;
  attachment?: ChatAttachment;
  contact?: ChatContactCard;
  location?: ChatLocationCard;
}): string {
  if (m.poll) return `Poll: ${m.poll.question}`;
  if (m.attachment) {
    if (m.attachment.kind === 'image') return `Image: ${m.attachment.title}`;
    if (m.attachment.kind === 'file') return `Doc: ${m.attachment.title}`;
    return `Link: ${m.attachment.title}`;
  }
  if (m.contact) return `Contact: ${m.contact.name}`;
  if (m.location) return `Location: ${m.location.label}`;
  return m.body;
}

function loadChatPrefs(uid: string): LocalChatPrefs {
  try {
    const raw = window.localStorage.getItem(`akshar_chat_prefs_${uid}`);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw) as Partial<LocalChatPrefs>;
    return {
      pinnedChats: Array.isArray(parsed.pinnedChats) ? parsed.pinnedChats : DEFAULT_PREFS.pinnedChats,
      mutedChats: Array.isArray(parsed.mutedChats) ? parsed.mutedChats : [],
      archivedChats: Array.isArray(parsed.archivedChats) ? parsed.archivedChats : [],
      starredIds: Array.isArray(parsed.starredIds) ? parsed.starredIds : [],
      lastReadByChat:
        parsed.lastReadByChat && typeof parsed.lastReadByChat === 'object'
          ? parsed.lastReadByChat
          : {},
      wallpaper:
        parsed.wallpaper === 'warm' ||
        parsed.wallpaper === 'light' ||
        parsed.wallpaper === 'sand' ||
        parsed.wallpaper === 'dark'
          ? parsed.wallpaper
          : 'warm',
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

interface SpeechRecognitionInstance {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((ev: { results: ArrayLike<{ 0: { transcript: string }; isFinal: boolean }> }) => void) | null;
  onerror: ((ev: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

function getSpeechRecognitionCtor(): (new () => SpeechRecognitionInstance) | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionInstance;
    webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function DiscussionsModule({
  messages,
  directMessages,
  teamMembers,
  users,
  leads,
  currentUserUid,
  currentUserName,
  currentUserEmail,
  accessLevel,
  isAdmin,
  onUpdateMemberTeams,
  hasCheckedInToday,
  isCurrentlyCheckedIn,
  todayWorkedHours,
  dailyTargetHours,
  notCheckedInMembers,
  onQuickCheckIn,
  onSendCheckInReminder,
  notifications,
  unreadNotificationsCount,
  assignableUsers,
  onSendInMail,
  onMarkNotificationRead,
  onMarkAllNotificationsRead,
  onAutoDeleteNotifications,
  onDeleteNotification,
  initialTab,
  initialTabToken,
  onPostMessage,
  onUpdateMessageBody,
  onUpdateMessageReactions,
  onSetMessagePinned,
  onUpdateMessagePoll,
  onDeleteMessage,
  onPostDirectMessage,
  onUpdateDirectMessageBody,
  onUpdateDirectMessageReactions,
  onSetDirectMessagePinned,
  onUpdateDirectMessagePoll,
  onMarkDirectMessageRead,
  onDeleteDirectMessage,
  onOpenLead,
}: DiscussionsModuleProps) {
  const canPost = accessLevel === 'edit' || accessLevel === 'admin';
  const [prefs, setPrefs] = useState<LocalChatPrefs>(() => loadChatPrefs(currentUserUid));
  const [mainView, setMainView] = useState<'chats' | 'alerts'>(initialTab === 'alerts' ? 'alerts' : 'chats');
  const [sidebarTab, setSidebarTab] = useState<SidebarTab>(initialTab === 'alerts' ? 'alerts' : 'all');
  const [search, setSearch] = useState('');
  const [activeChat, setActiveChat] = useState<ActiveChat>({ kind: 'channel', channel: 'general' });
  const [mobileShowChat, setMobileShowChat] = useState(initialTab === 'alerts');
  const [showInfo, setShowInfo] = useState(false);
  const [infoTab, setInfoTab] = useState<InfoTab>('overview');
  const [memberSearch, setMemberSearch] = useState('');
  const [showAddMemberPicker, setShowAddMemberPicker] = useState(false);
  const [addMemberSearch, setAddMemberSearch] = useState('');
  const [busyMemberId, setBusyMemberId] = useState<string | null>(null);
  const [checkInBusy, setCheckInBusy] = useState(false);
  const [reminderBusy, setReminderBusy] = useState(false);

  // Sync external navigation into Alerts or Chats tab whenever triggered
  useEffect(() => {
    if (!initialTabToken) return;
    if (initialTab === 'alerts') {
      setMainView('alerts');
      setSidebarTab('alerts');
      setMobileShowChat(true);
    } else if (initialTab === 'chats') {
      setMainView('chats');
      if (sidebarTab === 'alerts') setSidebarTab('all');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialTab, initialTabToken]);

  // Composer state
  const [body, setBody] = useState('');
  const [linkedLeadId, setLinkedLeadId] = useState('');
  const [replyTo, setReplyTo] = useState<ReplyTarget | null>(null);
  const [editingMsg, setEditingMsg] = useState<NormalizedChatMessage | null>(null);
  const [showLeadPicker, setShowLeadPicker] = useState(false);
  const [showAttachMenu, setShowAttachMenu] = useState(false);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [reactionPickerMsgId, setReactionPickerMsgId] = useState<string | null>(null);
  const [menuMsgId, setMenuMsgId] = useState<string | null>(null);
  const [showNewChatMenu, setShowNewChatMenu] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);

  // In-chat search state
  const [showChatSearch, setShowChatSearch] = useState(false);
  const [chatSearch, setChatSearch] = useState('');
  const [chatSearchIdx, setChatSearchIdx] = useState(0);
  const [highlightedMsgId, setHighlightedMsgId] = useState<string | null>(null);

  // Modals
  const [showPollModal, setShowPollModal] = useState(false);
  const [showAttachmentModal, setShowAttachmentModal] = useState(false);
  const [showContactModal, setShowContactModal] = useState(false);
  const [showLocationModal, setShowLocationModal] = useState(false);
  const [forwardMsg, setForwardMsg] = useState<NormalizedChatMessage | null>(null);
  const [infoMsg, setInfoMsg] = useState<NormalizedChatMessage | null>(null);

  // Voice dictation
  const [listening, setListening] = useState(false);
  const [listenSeconds, setListenSeconds] = useState(0);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);
  const markedReadIdsRef = useRef<Set<string>>(new Set());

  // Persist local chat prefs per user
  useEffect(() => {
    setPrefs(loadChatPrefs(currentUserUid));
  }, [currentUserUid]);

  const updatePrefs = useCallback(
    (updater: (prev: LocalChatPrefs) => LocalChatPrefs) => {
      setPrefs((prev) => {
        const next = updater(prev);
        try {
          window.localStorage.setItem(`akshar_chat_prefs_${currentUserUid}`, JSON.stringify(next));
        } catch {
          // ignore storage quota errors
        }
        return next;
      });
    },
    [currentUserUid]
  );

  // Stop voice recognition timer cleanly
  useEffect(() => {
    if (!listening) {
      setListenSeconds(0);
      return;
    }
    const id = window.setInterval(() => setListenSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [listening]);

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore
      }
    };
  }, []);

  const activeTeamMembers = useMemo(
    () => teamMembers.filter((m) => m.active !== false),
    [teamMembers]
  );

  const userNameMap = useMemo(() => {
    const map = new Map<string, string>();
    map.set(currentUserUid, currentUserName);
    for (const u of users) {
      if (u.uid) map.set(u.uid, u.displayName || u.email || 'Teammate');
    }
    for (const m of teamMembers) {
      if (m.linkedUserId) map.set(m.linkedUserId, m.name || map.get(m.linkedUserId) || 'Teammate');
    }
    return map;
  }, [users, teamMembers, currentUserUid, currentUserName]);

  const resolveUserName = useCallback(
    (uid: string) => userNameMap.get(uid) || 'Teammate',
    [userNameMap]
  );

  const currentMemberTeams = useMemo(() => {
    const emailLower = currentUserEmail.trim().toLowerCase();
    const matched = activeTeamMembers.filter(
      (m) =>
        m.linkedUserId === currentUserUid ||
        (emailLower && m.email.trim().toLowerCase() === emailLower)
    );
    const set = new Set<FunctionalTeam>();
    for (const m of matched) {
      for (const t of getMemberTeams(m)) set.add(t);
    }
    return set;
  }, [activeTeamMembers, currentUserUid, currentUserEmail]);

  const peerContacts = useMemo<PeerContact[]>(() => {
    const map = new Map<string, PeerContact>();
    for (const u of users) {
      if (!u.uid || u.uid === currentUserUid) continue;
      map.set(u.uid, {
        uid: u.uid,
        name: u.displayName || u.email || 'Teammate',
        email: u.email || '',
        role: 'Team Member',
        teams: [],
      });
    }
    for (const m of activeTeamMembers) {
      const uid = m.linkedUserId?.trim();
      if (!uid || uid === currentUserUid) continue;
      const existing = map.get(uid);
      const memberTeams = getMemberTeams(m);
      if (existing) {
        const merged = new Set<FunctionalTeam>([...existing.teams, ...memberTeams]);
        map.set(uid, {
          uid,
          name: m.name || existing.name,
          email: m.email || existing.email,
          role: m.role || existing.role,
          teams: Array.from(merged),
        });
      } else {
        map.set(uid, {
          uid,
          name: m.name || m.email || 'Teammate',
          email: m.email || '',
          role: m.role || 'Team Member',
          teams: memberTeams,
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [users, activeTeamMembers, currentUserUid]);

  const peerMap = useMemo(() => {
    const map = new Map<string, PeerContact>();
    for (const p of peerContacts) map.set(p.uid, p);
    return map;
  }, [peerContacts]);

  const leadMap = useMemo(() => {
    const map = new Map<string, Lead>();
    for (const l of leads) map.set(l.id, l);
    return map;
  }, [leads]);

  const allNormalizedMessages = useMemo<NormalizedChatMessage[]>(() => {
    const groupMsgs: NormalizedChatMessage[] = messages.map((m) => ({
      id: m.id,
      chatKey: `ch:${m.channel}`,
      isDm: false,
      ownerId: m.ownerId,
      authorName: m.authorName,
      authorEmail: m.authorEmail,
      body: m.body,
      createdAt: m.createdAt,
      messageType: m.messageType,
      linkedLeadId: m.linkedLeadId,
      replyToId: m.replyToId,
      replyToAuthor: m.replyToAuthor,
      replyToPreview: m.replyToPreview,
      forwarded: m.forwarded,
      edited: m.edited,
      editedAtMs: m.editedAtMs,
      pinned: m.pinned,
      reactions: m.reactions,
      poll: m.poll,
      attachment: m.attachment,
      contact: m.contact,
      location: m.location,
      rawAgency: m,
    }));
    const dmMsgs: NormalizedChatMessage[] = directMessages.map((dm) => {
      const peerUid = dm.ownerId === currentUserUid ? dm.recipientUid : dm.ownerId;
      return {
        id: dm.id,
        chatKey: `dm:${peerUid}`,
        isDm: true,
        ownerId: dm.ownerId,
        authorName: dm.authorName,
        authorEmail: dm.authorEmail,
        body: dm.body,
        createdAt: dm.createdAt,
        messageType: dm.messageType,
        linkedLeadId: dm.linkedLeadId,
        replyToId: dm.replyToId,
        replyToAuthor: dm.replyToAuthor,
        replyToPreview: dm.replyToPreview,
        forwarded: dm.forwarded,
        edited: dm.edited,
        editedAtMs: dm.editedAtMs,
        pinned: dm.pinned,
        reactions: dm.reactions,
        poll: dm.poll,
        attachment: dm.attachment,
        contact: dm.contact,
        location: dm.location,
        readByRecipient: dm.readByRecipient,
        readAtMs: dm.readAtMs,
        rawDm: dm,
      };
    });
    return [...groupMsgs, ...dmMsgs].sort(
      (a, b) => getMessageMs(a.createdAt) - getMessageMs(b.createdAt)
    );
  }, [messages, directMessages, currentUserUid]);

  const channelStats = useMemo(() => {
    const byChannel = new Map<MessageChannel, AgencyMessage[]>();
    const lastMap = new Map<MessageChannel, AgencyMessage>();
    const unreadMap = new Map<MessageChannel, number>();
    for (const m of messages) {
      const list = byChannel.get(m.channel) ?? [];
      list.push(m);
      byChannel.set(m.channel, list);
      const prev = lastMap.get(m.channel);
      if (!prev || getMessageMs(m.createdAt) >= getMessageMs(prev.createdAt)) {
        lastMap.set(m.channel, m);
      }
    }
    for (const [ch, list] of byChannel.entries()) {
      const lastRead = prefs.lastReadByChat[`ch:${ch}`] ?? 0;
      unreadMap.set(ch, countUnreadGroupMessages(list, currentUserUid, lastRead));
    }
    return { byChannel, lastMap, unreadMap };
  }, [messages, prefs.lastReadByChat, currentUserUid]);

  const dmStats = useMemo(() => {
    const byPeer = new Map<string, DirectMessage[]>();
    const lastMap = new Map<string, DirectMessage>();
    const unreadMap = new Map<string, number>();
    for (const dm of directMessages) {
      const peerUid = dm.ownerId === currentUserUid ? dm.recipientUid : dm.ownerId;
      if (!peerUid) continue;
      const list = byPeer.get(peerUid) ?? [];
      list.push(dm);
      byPeer.set(peerUid, list);
      const prev = lastMap.get(peerUid);
      if (!prev || getMessageMs(dm.createdAt) >= getMessageMs(prev.createdAt)) {
        lastMap.set(peerUid, dm);
      }
    }
    for (const [peerUid, list] of byPeer.entries()) {
      unreadMap.set(peerUid, countUnreadDirectMessages(list, currentUserUid));
    }
    return { byPeer, lastMap, unreadMap };
  }, [directMessages, currentUserUid]);

  const allDirectPeers = useMemo<PeerContact[]>(() => {
    const map = new Map<string, PeerContact>();
    for (const p of peerContacts) map.set(p.uid, p);
    for (const dm of directMessages) {
      const peerUid = dm.ownerId === currentUserUid ? dm.recipientUid : dm.ownerId;
      if (!peerUid || peerUid === currentUserUid || map.has(peerUid)) continue;
      const isOutgoing = dm.ownerId === currentUserUid;
      map.set(peerUid, {
        uid: peerUid,
        name: (isOutgoing ? dm.recipientName : dm.authorName) || 'Teammate',
        email: (isOutgoing ? dm.recipientEmail : dm.authorEmail) || '',
        role: 'Team Member',
        teams: [],
      });
    }
    return Array.from(map.values());
  }, [peerContacts, directMessages, currentUserUid]);

  const groupMembersMap = useMemo(() => {
    const map = new Map<MessageChannel, TeamMember[]>();
    for (const ch of MESSAGE_CHANNELS) {
      if (ch.id === 'general') {
        map.set(ch.id, activeTeamMembers);
      } else if (isDepartmentTeamId(ch.id)) {
        map.set(
          ch.id,
          activeTeamMembers.filter((m) => memberBelongsToTeam(m, ch.id as FunctionalTeam))
        );
      } else {
        map.set(ch.id, []);
      }
    }
    return map;
  }, [activeTeamMembers]);

  const activeChatKey =
    activeChat.kind === 'channel' ? `ch:${activeChat.channel}` : `dm:${activeChat.peerUid}`;

  const activeChannelMeta =
    activeChat.kind === 'channel'
      ? MESSAGE_CHANNELS.find((c) => c.id === activeChat.channel) ?? MESSAGE_CHANNELS[0]
      : null;

  const activePeer =
    activeChat.kind === 'dm'
      ? peerMap.get(activeChat.peerUid) ??
        allDirectPeers.find((p) => p.uid === activeChat.peerUid) ?? {
          uid: activeChat.peerUid,
          name: 'Teammate',
          email: '',
          role: 'Team Member',
          teams: [],
        }
      : null;

  const activeGroupMembers = useMemo(() => {
    if (activeChat.kind !== 'channel') return [];
    return groupMembersMap.get(activeChat.channel) ?? [];
  }, [activeChat, groupMembersMap]);

  const activeMessages = useMemo<NormalizedChatMessage[]>(() => {
    if (activeChat.kind === 'channel') {
      return allNormalizedMessages.filter(
        (m) => !m.isDm && m.chatKey === `ch:${activeChat.channel}`
      );
    }
    return allNormalizedMessages.filter(
      (m) => m.isDm && m.chatKey === `dm:${activeChat.peerUid}`
    );
  }, [activeChat, allNormalizedMessages]);

  // Mark active group chat read in localStorage
  useEffect(() => {
    if (activeChat.kind !== 'channel') return;
    const key = `ch:${activeChat.channel}`;
    const latestMs = activeMessages.length > 0 ? getMessageMs(activeMessages[activeMessages.length - 1].createdAt) : Date.now();
    if ((prefs.lastReadByChat[key] ?? 0) < latestMs) {
      updatePrefs((prev) => ({
        ...prev,
        lastReadByChat: { ...prev.lastReadByChat, [key]: Math.max(Date.now(), latestMs) },
      }));
    }
  }, [activeChat, activeMessages.length]); // eslint-disable-line react-hooks/exhaustive-deps

  // Real-time DM read receipts (mark incoming unread DMs as read once when thread is open)
  useEffect(() => {
    if (activeChat.kind !== 'dm') return;
    const unread = activeMessages.filter(
      (m) =>
        m.isDm &&
        m.rawDm &&
        m.ownerId !== currentUserUid &&
        m.rawDm.recipientUid === currentUserUid &&
        !m.readByRecipient &&
        !markedReadIdsRef.current.has(m.id)
    );
    for (const msg of unread) {
      markedReadIdsRef.current.add(msg.id);
      void onMarkDirectMessageRead(msg.id).catch(() => {
        markedReadIdsRef.current.delete(msg.id);
      });
    }
  }, [activeChat, activeMessages, currentUserUid, onMarkDirectMessageRead]);

  // Auto-scroll on chat switch or new message
  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [activeMessages.length, activeChatKey]);

  const jumpToMessage = useCallback((msgId: string) => {
    const el = document.getElementById(`chat-msg-${msgId}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setHighlightedMsgId(msgId);
      window.setTimeout(() => {
        setHighlightedMsgId((curr) => (curr === msgId ? null : curr));
      }, 1800);
    }
  }, []);

  // In-chat search matches
  const chatSearchMatches = useMemo(() => {
    const q = chatSearch.trim().toLowerCase();
    if (!q) return [];
    return activeMessages
      .filter(
        (m) =>
          m.body.toLowerCase().includes(q) ||
          m.authorName.toLowerCase().includes(q) ||
          m.poll?.question.toLowerCase().includes(q) ||
          m.attachment?.title.toLowerCase().includes(q)
      )
      .map((m) => m.id);
  }, [activeMessages, chatSearch]);

  const handleChatSearchStep = (dir: 1 | -1) => {
    if (chatSearchMatches.length === 0) return;
    const next = (chatSearchIdx + dir + chatSearchMatches.length) % chatSearchMatches.length;
    setChatSearchIdx(next);
    jumpToMessage(chatSearchMatches[next]);
  };

  // Pinned messages in active chat
  const pinnedMessages = useMemo(
    () => activeMessages.filter((m) => m.pinned),
    [activeMessages]
  );

  // Starred messages across all chats & inside active chat
  const starredSet = useMemo(() => new Set(prefs.starredIds), [prefs.starredIds]);
  const allStarredMessages = useMemo(
    () => allNormalizedMessages.filter((m) => starredSet.has(m.id)).reverse(),
    [allNormalizedMessages, starredSet]
  );
  const activeStarredMessages = useMemo(
    () => activeMessages.filter((m) => starredSet.has(m.id)).reverse(),
    [activeMessages, starredSet]
  );

  // Aggregated Media, Links & Docs for active chat
  const activeMediaGallery = useMemo(() => {
    const attachments: { msgId: string; att: ChatAttachment; author: string }[] = [];
    const links: { msgId: string; url: string; author: string }[] = [];
    const sharedLeads: { msgId: string; lead: Lead }[] = [];
    const polls: { msgId: string; question: string }[] = [];
    const locations: { msgId: string; loc: ChatLocationCard }[] = [];
    const contacts: { msgId: string; contact: ChatContactCard }[] = [];
    const seenUrls = new Set<string>();

    for (const m of activeMessages) {
      if (m.attachment) {
        attachments.push({ msgId: m.id, att: m.attachment, author: m.authorName });
        seenUrls.add(m.attachment.url);
      }
      for (const u of extractSafeUrlsFromText(m.body)) {
        if (!seenUrls.has(u)) {
          seenUrls.add(u);
          links.push({ msgId: m.id, url: u, author: m.authorName });
        }
      }
      if (m.linkedLeadId) {
        const lead = leadMap.get(m.linkedLeadId);
        if (lead) sharedLeads.push({ msgId: m.id, lead });
      }
      if (m.poll) polls.push({ msgId: m.id, question: m.poll.question });
      if (m.location) locations.push({ msgId: m.id, loc: m.location });
      if (m.contact) contacts.push({ msgId: m.id, contact: m.contact });
    }
    return { attachments, links, sharedLeads, polls, locations, contacts };
  }, [activeMessages, leadMap]);

  // Sidebar filtering & sorting (pinned first, then recent activity)
  const pinnedChatSet = useMemo(() => new Set(prefs.pinnedChats), [prefs.pinnedChats]);
  const mutedChatSet = useMemo(() => new Set(prefs.mutedChats), [prefs.mutedChats]);
  const archivedChatSet = useMemo(() => new Set(prefs.archivedChats), [prefs.archivedChats]);

  const totalUnreadCount = useMemo(() => {
    let sum = 0;
    for (const [ch, cnt] of channelStats.unreadMap.entries()) {
      if (!mutedChatSet.has(`ch:${ch}`) && !archivedChatSet.has(`ch:${ch}`)) sum += cnt;
    }
    for (const [peerUid, cnt] of dmStats.unreadMap.entries()) {
      if (!mutedChatSet.has(`dm:${peerUid}`) && !archivedChatSet.has(`dm:${peerUid}`)) sum += cnt;
    }
    return sum;
  }, [channelStats.unreadMap, dmStats.unreadMap, mutedChatSet, archivedChatSet]);

  const visibleChannels = useMemo(() => {
    const q = search.trim().toLowerCase();
    return MESSAGE_CHANNELS.filter((ch) => {
      const key = `ch:${ch.id}`;
      const isArchived = archivedChatSet.has(key);
      if (sidebarTab === 'archived') {
        if (!isArchived) return false;
      } else if (isArchived) {
        return false;
      }
      if (ch.kind === 'legacy' && (channelStats.byChannel.get(ch.id)?.length ?? 0) === 0) {
        return false;
      }
      if (sidebarTab === 'unread' && (channelStats.unreadMap.get(ch.id) ?? 0) === 0) {
        return false;
      }
      if (!q) return true;
      return (
        ch.label.toLowerCase().includes(q) ||
        ch.description.toLowerCase().includes(q) ||
        ch.id.toLowerCase().includes(q)
      );
    }).sort((a, b) => {
      const pinA = pinnedChatSet.has(`ch:${a.id}`) ? 1 : 0;
      const pinB = pinnedChatSet.has(`ch:${b.id}`) ? 1 : 0;
      if (pinA !== pinB) return pinB - pinA;
      const lastA = channelStats.lastMap.get(a.id);
      const lastB = channelStats.lastMap.get(b.id);
      if (lastA && lastB) return getMessageMs(lastB.createdAt) - getMessageMs(lastA.createdAt);
      if (lastA) return -1;
      if (lastB) return 1;
      return 0;
    });
  }, [search, sidebarTab, channelStats, archivedChatSet, pinnedChatSet]);

  const visiblePeers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allDirectPeers
      .filter((p) => {
        const key = `dm:${p.uid}`;
        const isArchived = archivedChatSet.has(key);
        if (sidebarTab === 'archived') {
          if (!isArchived) return false;
        } else if (isArchived) {
          return false;
        }
        if (sidebarTab === 'unread' && (dmStats.unreadMap.get(p.uid) ?? 0) === 0) {
          return false;
        }
        if (!q) return true;
        return (
          p.name.toLowerCase().includes(q) ||
          p.email.toLowerCase().includes(q) ||
          p.role.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const pinA = pinnedChatSet.has(`dm:${a.uid}`) ? 1 : 0;
        const pinB = pinnedChatSet.has(`dm:${b.uid}`) ? 1 : 0;
        if (pinA !== pinB) return pinB - pinA;
        const lastA = dmStats.lastMap.get(a.uid);
        const lastB = dmStats.lastMap.get(b.uid);
        if (lastA && lastB) return getMessageMs(lastB.createdAt) - getMessageMs(lastA.createdAt);
        if (lastA) return -1;
        if (lastB) return 1;
        return a.name.localeCompare(b.name);
      });
  }, [allDirectPeers, search, sidebarTab, dmStats, archivedChatSet, pinnedChatSet]);

  const archivedCount = prefs.archivedChats.length;

  // @Mention autocomplete detection in group composer
  const mentionQuery = useMemo(() => {
    if (activeChat.kind !== 'channel') return null;
    const match = body.match(/(?:^|\s)@([A-Za-z0-9_.-]*)$/);
    return match ? match[1].toLowerCase() : null;
  }, [body, activeChat.kind]);

  const mentionSuggestions = useMemo(() => {
    if (mentionQuery === null) return [];
    const options: { handle: string; label: string; sub: string }[] = [
      { handle: 'all', label: '@all', sub: 'Notify everyone in this team' },
    ];
    for (const m of activeGroupMembers) {
      const first = m.name.trim().split(/\s+/)[0].replace(/[^A-Za-z0-9_.-]/g, '');
      if (!first) continue;
      options.push({ handle: first, label: m.name, sub: m.role });
    }
    return options
      .filter(
        (o) =>
          !mentionQuery ||
          o.handle.toLowerCase().includes(mentionQuery) ||
          o.label.toLowerCase().includes(mentionQuery)
      )
      .slice(0, 6);
  }, [mentionQuery, activeGroupMembers]);

  const insertMention = (handle: string) => {
    setBody((prev) => prev.replace(/@([A-Za-z0-9_.-]*)$/, `@${handle} `));
    textareaRef.current?.focus();
  };

  // Switch chat helper
  const openChatKey = (key: string, focusMsgId?: string) => {
    if (key.startsWith('ch:')) {
      setActiveChat({ kind: 'channel', channel: key.slice(3) as MessageChannel });
    } else if (key.startsWith('dm:')) {
      setActiveChat({ kind: 'dm', peerUid: key.slice(3) });
    }
    setMainView('chats');
    if (sidebarTab === 'alerts') setSidebarTab('all');
    setMobileShowChat(true);
    setShowAddMemberPicker(false);
    setAddMemberSearch('');
    setReplyTo(null);
    setEditingMsg(null);
    setError(null);
    setShowLeadPicker(false);
    setShowAttachMenu(false);
    setShowEmojiPicker(false);
    setShowNewChatMenu(false);
    if (focusMsgId) {
      window.setTimeout(() => jumpToMessage(focusMsgId), 160);
    }
  };

  const toggleListPref = (field: 'pinnedChats' | 'mutedChats' | 'archivedChats' | 'starredIds', id: string) => {
    updatePrefs((prev) => {
      const set = new Set(prev[field]);
      if (set.has(id)) set.delete(id);
      else set.add(id);
      return { ...prev, [field]: Array.from(set) };
    });
  };

  const markChatUnread = (key: string) => {
    updatePrefs((prev) => ({
      ...prev,
      lastReadByChat: { ...prev.lastReadByChat, [key]: 0 },
    }));
  };

  // Unified send helper for text, polls, attachments, contacts, locations, forwards
  const dispatchRichMessage = async (params: {
    target: ActiveChat;
    text: string;
    messageType?: ChatMessageType;
    reply?: ReplyTarget | null;
    leadId?: string;
    forwarded?: boolean;
    poll?: { question: string; allowMultiple: boolean; options: string[] };
    attachment?: ChatAttachment;
    contact?: ChatContactCard;
    location?: ChatLocationCard;
  }) => {
    const cleanBody = params.text.trim();
    if (params.target.kind === 'channel') {
      const parsed = messageInputSchema.safeParse({
        channel: params.target.channel,
        body: cleanBody,
        linkedLeadId: params.leadId ?? '',
        linkedOrderId: '',
        ...(params.messageType ? { messageType: params.messageType } : {}),
        ...(params.forwarded ? { forwarded: true } : {}),
        ...(params.poll ? { poll: params.poll } : {}),
        ...(params.attachment ? { attachment: params.attachment } : {}),
        ...(params.contact ? { contact: params.contact } : {}),
        ...(params.location ? { location: params.location } : {}),
        ...(params.reply
          ? {
              replyToId: params.reply.id,
              replyToAuthor: params.reply.author.slice(0, 100),
              replyToPreview: params.reply.preview.slice(0, 200),
            }
          : {}),
      });
      if (!parsed.success) {
        throw new Error(parsed.error.issues[0]?.message || 'Check your message.');
      }
      await onPostMessage({
        channel: parsed.data.channel,
        body: parsed.data.body,
        authorName: currentUserName,
        authorEmail: currentUserEmail,
        linkedLeadId: parsed.data.linkedLeadId,
        linkedOrderId: '',
        ...(parsed.data.messageType ? { messageType: parsed.data.messageType } : {}),
        ...(parsed.data.forwarded ? { forwarded: true } : {}),
        ...(parsed.data.poll ? { poll: { ...parsed.data.poll, votes: {} } } : {}),
        ...(parsed.data.attachment ? { attachment: parsed.data.attachment } : {}),
        ...(parsed.data.contact ? { contact: parsed.data.contact } : {}),
        ...(parsed.data.location ? { location: parsed.data.location } : {}),
        ...(parsed.data.replyToId
          ? {
              replyToId: parsed.data.replyToId,
              replyToAuthor: parsed.data.replyToAuthor,
              replyToPreview: parsed.data.replyToPreview,
            }
          : {}),
      });
      return;
    }

    const targetPeerUid = params.target.peerUid;
    const peer =
      peerMap.get(targetPeerUid) ??
      allDirectPeers.find((p) => p.uid === targetPeerUid);
    if (!peer) throw new Error('Recipient not found.');
    const threadId = getDirectChatThreadId(currentUserUid, peer.uid);
    const parsed = directMessageInputSchema.safeParse({
      recipientUid: peer.uid,
      recipientName: peer.name,
      recipientEmail: peer.email,
      body: cleanBody,
      linkedLeadId: params.leadId ?? '',
      ...(params.messageType ? { messageType: params.messageType } : {}),
      ...(params.forwarded ? { forwarded: true } : {}),
      ...(params.poll ? { poll: params.poll } : {}),
      ...(params.attachment ? { attachment: params.attachment } : {}),
      ...(params.contact ? { contact: params.contact } : {}),
      ...(params.location ? { location: params.location } : {}),
      ...(params.reply
        ? {
            replyToId: params.reply.id,
            replyToAuthor: params.reply.author.slice(0, 100),
            replyToPreview: params.reply.preview.slice(0, 200),
          }
        : {}),
    });
    if (!parsed.success) {
      throw new Error(parsed.error.issues[0]?.message || 'Check your message.');
    }
    await onPostDirectMessage({
      threadId,
      body: parsed.data.body,
      authorName: currentUserName,
      authorEmail: currentUserEmail,
      recipientUid: parsed.data.recipientUid,
      recipientName: parsed.data.recipientName,
      recipientEmail: parsed.data.recipientEmail,
      ...(parsed.data.linkedLeadId ? { linkedLeadId: parsed.data.linkedLeadId } : {}),
      ...(parsed.data.messageType ? { messageType: parsed.data.messageType } : {}),
      ...(parsed.data.forwarded ? { forwarded: true } : {}),
      ...(parsed.data.poll ? { poll: { ...parsed.data.poll, votes: {} } } : {}),
      ...(parsed.data.attachment ? { attachment: parsed.data.attachment } : {}),
      ...(parsed.data.contact ? { contact: parsed.data.contact } : {}),
      ...(parsed.data.location ? { location: parsed.data.location } : {}),
      ...(parsed.data.replyToId
        ? {
            replyToId: parsed.data.replyToId,
            replyToAuthor: parsed.data.replyToAuthor,
            replyToPreview: parsed.data.replyToPreview,
          }
        : {}),
    });
  };

  const submitMessage = async () => {
    if (!canPost || sending) return;
    setError(null);
    const trimmed = body.trim();
    if (!trimmed) {
      setError('Type a message before sending.');
      return;
    }

    setSending(true);
    try {
      if (editingMsg) {
        if (editingMsg.isDm) {
          await onUpdateDirectMessageBody(editingMsg.id, trimmed);
        } else {
          await onUpdateMessageBody(editingMsg.id, trimmed);
        }
        setEditingMsg(null);
        setBody('');
        return;
      }
      await dispatchRichMessage({
        target: activeChat,
        text: trimmed,
        messageType: 'text',
        reply: replyTo,
        leadId: linkedLeadId,
      });
      setBody('');
      setLinkedLeadId('');
      setReplyTo(null);
      setShowLeadPicker(false);
      setShowEmojiPicker(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send message.');
    } finally {
      setSending(false);
    }
  };

  const handleToggleReaction = async (msg: NormalizedChatMessage, emoji: string) => {
    if (!canPost) return;
    const nextMap = toggleReactionMap(msg.reactions, currentUserUid, emoji);
    try {
      if (msg.isDm) {
        await onUpdateDirectMessageReactions(msg.id, nextMap);
      } else {
        await onUpdateMessageReactions(msg.id, nextMap);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to react.');
    } finally {
      setReactionPickerMsgId(null);
      setMenuMsgId(null);
    }
  };

  const handleTogglePinMessage = async (msg: NormalizedChatMessage) => {
    if (!canPost) return;
    try {
      if (msg.isDm) {
        await onSetDirectMessagePinned(msg.id, !msg.pinned);
      } else {
        await onSetMessagePinned(msg.id, !msg.pinned);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update pin.');
    } finally {
      setMenuMsgId(null);
    }
  };

  const handleVotePoll = async (msg: NormalizedChatMessage, optionIndex: number) => {
    if (!canPost || !msg.poll) return;
    const nextUserVotes = togglePollVote(msg.poll, currentUserUid, optionIndex);
    const nextPoll: ChatPoll = {
      ...msg.poll,
      votes: {
        ...(msg.poll.votes ?? {}),
        [currentUserUid]: nextUserVotes,
      },
    };
    try {
      if (msg.isDm) {
        await onUpdateDirectMessagePoll(msg.id, nextPoll);
      } else {
        await onUpdateMessagePoll(msg.id, nextPoll);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit vote.');
    }
  };

  const handleCopyText = async (msg: NormalizedChatMessage) => {
    try {
      await navigator.clipboard.writeText(msg.body);
      setCopiedMsgId(msg.id);
      window.setTimeout(() => setCopiedMsgId((c) => (c === msg.id ? null : c)), 1500);
    } catch {
      // clipboard unavailable
    }
    setMenuMsgId(null);
  };

  const toggleVoiceDictation = () => {
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setError('Voice-to-text dictation is not supported in this browser. Try Chrome or Edge.');
      return;
    }
    setError(null);
    const recognition = new Ctor();
    recognition.continuous = true;
    recognition.interimResults = false;
    recognition.lang = 'en-US';
    recognition.onresult = (ev) => {
      let chunk = '';
      for (let i = 0; i < ev.results.length; i += 1) {
        if (ev.results[i].isFinal) {
          chunk += `${ev.results[i][0].transcript} `;
        }
      }
      if (chunk.trim()) {
        setBody((prev) => `${prev}${prev.endsWith(' ') || !prev ? '' : ' '}${chunk.trim()}`);
      }
    };
    recognition.onerror = () => setListening(false);
    recognition.onend = () => setListening(false);
    recognitionRef.current = recognition;
    try {
      recognition.start();
      setListening(true);
    } catch {
      setListening(false);
    }
  };

  const applyFormatWrap = (marker: string) => {
    const el = textareaRef.current;
    if (!el) {
      setBody((prev) => `${prev}${marker}text${marker}`);
      return;
    }
    const start = el.selectionStart ?? body.length;
    const end = el.selectionEnd ?? body.length;
    const selected = body.slice(start, end) || 'text';
    const next = `${body.slice(0, start)}${marker}${selected}${marker}${body.slice(end)}`;
    setBody(next);
    window.setTimeout(() => {
      el.focus();
      el.setSelectionRange(start + marker.length, start + marker.length + selected.length);
    }, 0);
  };

  const handleFormSubmit = (e: FormEvent) => {
    e.preventDefault();
    void submitMessage();
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Escape') {
      setEditingMsg(null);
      setReplyTo(null);
      setShowEmojiPicker(false);
      setShowAttachMenu(false);
      return;
    }
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void submitMessage();
    }
  };

  const wallpaperMeta = WALLPAPER_CLASSES[prefs.wallpaper];
  const isChatPinned = pinnedChatSet.has(activeChatKey);
  const isChatMuted = mutedChatSet.has(activeChatKey);
  const isChatArchived = archivedChatSet.has(activeChatKey);

  const headerSubtitle = useMemo(() => {
    if (activeChat.kind === 'dm' && activePeer) {
      const teamLabels = activePeer.teams.map((t) => getFunctionalTeamMeta(t).label).join(', ');
      return teamLabels ? `${activePeer.role} · ${teamLabels}` : activePeer.role;
    }
    if (activeGroupMembers.length === 0) {
      return activeChannelMeta?.description || 'Agency discussion group';
    }
    const previewNames = activeGroupMembers.slice(0, 4).map((m) => m.name.split(' ')[0]);
    const suffix = activeGroupMembers.length > 4 ? ` +${activeGroupMembers.length - 4}` : '';
    return `${activeGroupMembers.length} member${activeGroupMembers.length === 1 ? '' : 's'} · ${previewNames.join(', ')}${suffix}`;
  }, [activeChat, activePeer, activeGroupMembers, activeChannelMeta]);

  const showTeamsSection =
    sidebarTab === 'all' || sidebarTab === 'unread' || sidebarTab === 'teams' || sidebarTab === 'archived';
  const showDirectSection =
    sidebarTab === 'all' || sidebarTab === 'unread' || sidebarTab === 'direct' || sidebarTab === 'archived';

  const filteredGroupMembers = useMemo(() => {
    const q = memberSearch.trim().toLowerCase();
    if (!q) return activeGroupMembers;
    return activeGroupMembers.filter(
      (m) => m.name.toLowerCase().includes(q) || m.role.toLowerCase().includes(q)
    );
  }, [activeGroupMembers, memberSearch]);

  const activeDepartmentTeam: FunctionalTeam | null =
    activeChat.kind === 'channel' && isDepartmentTeamId(activeChat.channel)
      ? activeChat.channel
      : null;

  const nonGroupActiveMembers = useMemo(() => {
    if (!activeDepartmentTeam) return [];
    const q = addMemberSearch.trim().toLowerCase();
    return teamMembers
      .filter((m) => m.active && !memberBelongsToTeam(m, activeDepartmentTeam))
      .filter((m) => !q || m.name.toLowerCase().includes(q) || m.role.toLowerCase().includes(q))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [activeDepartmentTeam, teamMembers, addMemberSearch]);

  const handleAddMemberToGroup = async (member: TeamMember) => {
    if (!activeDepartmentTeam || !isAdmin) return;
    setBusyMemberId(member.id);
    setError(null);
    try {
      const nextDepartments = toggleMemberTeam(
        getMemberTeams(member),
        activeDepartmentTeam,
        normalizeFunctionalTeam(member.department)
      );
      await onUpdateMemberTeams(member.id, nextDepartments);
      setAddMemberSearch('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add member to group.');
    } finally {
      setBusyMemberId(null);
    }
  };

  const handleRemoveMemberFromGroup = async (member: TeamMember) => {
    if (!activeDepartmentTeam || !isAdmin) return;
    const removal = getTeamRemovalUpdate(member, activeDepartmentTeam);
    if (!removal) {
      setError(`${member.name} must belong to at least one team. Assign another team first.`);
      return;
    }
    setBusyMemberId(member.id);
    setError(null);
    try {
      await onUpdateMemberTeams(member.id, removal.departments, removal.nextPrimary);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not remove member from group.');
    } finally {
      setBusyMemberId(null);
    }
  };

  const handleQuickCheckInClick = async () => {
    setCheckInBusy(true);
    try {
      await onQuickCheckIn();
    } finally {
      setCheckInBusy(false);
    }
  };

  const handleSendReminderClick = async () => {
    if (!isAdmin || notCheckedInMembers.length === 0) return;
    setReminderBusy(true);
    try {
      const targetChannel: MessageChannel =
        activeChat.kind === 'channel' ? activeChat.channel : 'general';
      await onSendCheckInReminder(targetChannel, notCheckedInMembers);
    } finally {
      setReminderBusy(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-semibold tracking-tight text-[#0A0A0A]">
            Team Discussions &amp; Alerts
          </h1>
          <p className="mt-0.5 text-xs sm:text-sm text-[#687080]">
            Department groups, direct chats, check-in reminders, and all ERP alerts in one hub.
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => {
              setMainView('alerts');
              setSidebarTab('alerts');
              setMobileShowChat(true);
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md border transition-colors ${
              mainView === 'alerts'
                ? 'bg-[#0A0A0A] text-[#FECD04] border-[#0A0A0A]'
                : 'bg-white text-[#0A0A0A] border-[#E5E5E2] hover:border-[#0A0A0A]'
            }`}
          >
            <Bell className="w-3.5 h-3.5" />
            Alerts{unreadNotificationsCount > 0 ? ` (${unreadNotificationsCount})` : ''}
          </button>
          {!canPost && (
            <div className="px-3 py-1.5 text-xs font-medium text-[#8A6D00] bg-[#FFF8D6] border border-[#FECD04]/60 rounded-md">
              View-only access
            </div>
          )}
        </div>
      </div>

      {/* Main WhatsApp Web Workspace */}
      <div className="bg-white border border-[#E5E5E2] rounded-xl overflow-hidden grid grid-cols-1 lg:grid-cols-[336px_1fr] h-[calc(100dvh-165px)] sm:h-[calc(100vh-180px)] min-h-[540px]">
        {/* LEFT SIDEBAR */}
        <aside
          className={`${
            mobileShowChat ? 'hidden lg:flex' : 'flex'
          } flex-col border-r border-[#E5E5E2] bg-white min-h-0 relative`}
        >
          {/* Sidebar Header */}
          <div className="px-3.5 py-2.5 bg-[#0A0A0A] text-white flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-full bg-[#FECD04] text-[#0A0A0A] text-xs font-bold flex items-center justify-center shrink-0">
                {getInitials(currentUserName)}
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold truncate">{currentUserName}</p>
                <p className="text-[10px] text-[#A3A3A3] truncate">
                  {totalUnreadCount > 0 ? `${totalUnreadCount} unread` : 'All caught up'} ·{' '}
                  {allDirectPeers.length} people
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0 relative">
              <button
                type="button"
                title="Starred messages"
                onClick={() => setSidebarTab(sidebarTab === 'starred' ? 'all' : 'starred')}
                className={`p-1.5 rounded-md transition-colors ${
                  sidebarTab === 'starred'
                    ? 'bg-[#FECD04] text-[#0A0A0A]'
                    : 'text-[#C4C4C4] hover:text-white hover:bg-white/10'
                }`}
              >
                <Star className="w-4 h-4" />
              </button>
              <button
                type="button"
                title="New chat"
                onClick={() => setShowNewChatMenu((v) => !v)}
                className="p-1.5 rounded-md text-[#C4C4C4] hover:text-white hover:bg-white/10"
              >
                <Plus className="w-4 h-4" />
              </button>

              {showNewChatMenu && (
                <div className="absolute right-0 top-10 w-64 bg-white text-[#0A0A0A] border border-[#E5E5E2] rounded-xl shadow-xl z-40 overflow-hidden">
                  <div className="px-3 py-2 bg-[#F7F7F5] border-b border-[#E5E5E2] flex items-center justify-between">
                    <span className="text-xs font-semibold">Start New Chat</span>
                    <button
                      type="button"
                      onClick={() => setShowNewChatMenu(false)}
                      className="text-[#687080] hover:text-[#0A0A0A]"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="max-h-64 overflow-y-auto divide-y divide-[#F1F1EE]">
                    {allDirectPeers.length === 0 ? (
                      <p className="p-3 text-xs text-[#687080]">No teammates linked yet.</p>
                    ) : (
                      allDirectPeers.map((peer) => (
                        <button
                          key={peer.uid}
                          type="button"
                          onClick={() => openChatKey(`dm:${peer.uid}`)}
                          className="w-full flex items-center gap-2.5 px-3 py-2 text-left hover:bg-[#FFF8D6]"
                        >
                          <div
                            className="w-7 h-7 rounded-full text-white text-[10px] font-bold flex items-center justify-center shrink-0"
                            style={{ backgroundColor: getAuthorColor(peer.uid) }}
                          >
                            {getInitials(peer.name)}
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-semibold truncate">{peer.name}</p>
                            <p className="text-[10px] text-[#687080] truncate">{peer.role}</p>
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Search & Filter Pills */}
          <div className="p-2.5 border-b border-[#E5E5E2] space-y-2 bg-[#F7F7F5] shrink-0">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#8C8C8C] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search chats, teams or people..."
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-[#E5E5E2] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#FECD04]/50"
              />
            </div>
            <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'unread', label: totalUnreadCount > 0 ? `Unread (${totalUnreadCount})` : 'Unread' },
                  { id: 'teams', label: 'Teams' },
                  { id: 'direct', label: 'Direct' },
                  {
                    id: 'alerts',
                    label: unreadNotificationsCount > 0 ? `Alerts (${unreadNotificationsCount})` : 'Alerts',
                  },
                  { id: 'starred', label: 'Starred' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setSidebarTab(tab.id);
                    if (tab.id === 'alerts') {
                      setMainView('alerts');
                      setMobileShowChat(true);
                    } else if (mainView === 'alerts') {
                      setMainView('chats');
                    }
                  }}
                  className={`px-2.5 py-1 text-[11px] font-semibold rounded-md whitespace-nowrap transition-colors ${
                    sidebarTab === tab.id
                      ? 'bg-[#0A0A0A] text-[#FECD04]'
                      : tab.id === 'alerts' && unreadNotificationsCount > 0
                        ? 'bg-[#FFF8D6] text-[#8A6D00] border border-[#FECD04]/60'
                        : 'text-[#525866] hover:bg-[#E5E5E2]/60'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* Archived shortcut row */}
          {archivedCount > 0 && sidebarTab !== 'archived' && sidebarTab !== 'starred' && (
            <button
              type="button"
              onClick={() => setSidebarTab('archived')}
              className="w-full flex items-center justify-between px-4 py-2 text-xs font-semibold text-[#525866] bg-[#FAF9F6] hover:bg-[#F1F1EE] border-b border-[#E5E5E2] shrink-0"
            >
              <span className="inline-flex items-center gap-2">
                <Archive className="w-3.5 h-3.5 text-[#8A6D00]" />
                Archived
              </span>
              <span className="font-mono text-[10px]">{archivedCount}</span>
            </button>
          )}
          {sidebarTab === 'archived' && (
            <button
              type="button"
              onClick={() => setSidebarTab('all')}
              className="w-full flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#0A0A0A] bg-[#FFF8D6] border-b border-[#E5E5E2] shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to active chats
            </button>
          )}

          {/* Chat List / Starred / Alerts Preview */}
          <div className="flex-1 overflow-y-auto divide-y divide-[#F1F1EE]">
            {sidebarTab === 'alerts' ? (
              notifications.length === 0 ? (
                <div className="p-6 text-center text-xs text-[#687080]">
                  <Bell className="w-6 h-6 mx-auto mb-2 text-[#A3A3A3]" />
                  No alerts or notifications yet.
                </div>
              ) : (
                notifications.slice(0, 40).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setMainView('alerts');
                      setMobileShowChat(true);
                    }}
                    className={`w-full text-left px-3.5 py-2.5 hover:bg-[#FFF8D6]/60 space-y-0.5 ${
                      !item.read ? 'bg-[#FFFDF0]' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#0A0A0A] truncate flex items-center gap-1.5">
                        {!item.read && (
                          <span className="w-2 h-2 rounded-full bg-[#FECD04] border border-[#0A0A0A]/20 shrink-0" />
                        )}
                        <span className="truncate">{item.title}</span>
                      </span>
                    </div>
                    <p className="text-[11px] text-[#525866] line-clamp-2">{item.body}</p>
                    <p className="text-[10px] text-[#8A6D00] font-medium">
                      {item.senderName || 'System'}
                    </p>
                  </button>
                ))
              )
            ) : sidebarTab === 'starred' ? (
              allStarredMessages.length === 0 ? (
                <div className="p-6 text-center text-xs text-[#687080]">
                  <Star className="w-6 h-6 mx-auto mb-2 text-[#A3A3A3]" />
                  No starred messages yet. Hover any message and click the star icon to save it here.
                </div>
              ) : (
                allStarredMessages.map((msg) => (
                  <button
                    key={msg.id}
                    type="button"
                    onClick={() => openChatKey(msg.chatKey, msg.id)}
                    className="w-full text-left px-3.5 py-2.5 hover:bg-[#FFF8D6]/60 space-y-0.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#0A0A0A] truncate">
                        {msg.authorName}
                      </span>
                      <span className="text-[10px] text-[#687080] tabular-nums">
                        {formatListTime(msg.createdAt)}
                      </span>
                    </div>
                    <p className="text-xs text-[#525866] line-clamp-2">{getPreviewText(msg)}</p>
                    <p className="text-[10px] text-[#8A6D00] font-medium">
                      {msg.isDm
                        ? `Direct chat`
                        : MESSAGE_CHANNELS.find((c) => `ch:${c.id}` === msg.chatKey)?.label || 'Group'}
                    </p>
                  </button>
                ))
              )
            ) : (
              <>
                {showTeamsSection && (
                  <div>
                    <p className="px-3.5 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#687080] bg-[#FAF9F6] sticky top-0 z-10 border-b border-[#F1F1EE]">
                      Team Groups ({visibleChannels.length})
                    </p>
                    {visibleChannels.length === 0 ? (
                      <p className="px-4 py-3 text-xs text-[#8C8C8C]">No matching team groups.</p>
                    ) : (
                      visibleChannels.map((ch) => {
                        const key = `ch:${ch.id}`;
                        const active = activeChatKey === key;
                        const last = channelStats.lastMap.get(ch.id);
                        const unread = channelStats.unreadMap.get(ch.id) ?? 0;
                        const pinned = pinnedChatSet.has(key);
                        const muted = mutedChatSet.has(key);
                        const isMyTeam =
                          isDepartmentTeamId(ch.id) && currentMemberTeams.has(ch.id);
                        return (
                          <button
                            key={ch.id}
                            type="button"
                            onClick={() => openChatKey(key)}
                            className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-left transition-colors ${
                              active ? 'bg-[#FFF8D6]' : 'hover:bg-[#F7F7F5]'
                            }`}
                          >
                            <div
                              className={`w-10 h-10 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                                ch.id === 'general'
                                  ? 'bg-[#0A0A0A] text-[#FECD04]'
                                  : 'bg-[#F0F0EC] text-[#0A0A0A] border border-[#E5E5E2]'
                              }`}
                            >
                              {ch.id === 'general' ? (
                                <Users className="w-4 h-4" />
                              ) : (
                                getInitials(ch.label.replace(/\s+Team$/i, ''))
                              )}
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-1 min-w-0">
                                  <span className="text-sm font-semibold text-[#0A0A0A] truncate">
                                    {ch.label}
                                  </span>
                                  {isMyTeam && (
                                    <span className="px-1 py-0.5 text-[8px] font-bold uppercase rounded bg-[#FECD04] text-[#0A0A0A] shrink-0">
                                      Mine
                                    </span>
                                  )}
                                </div>
                                <span
                                  className={`text-[10px] shrink-0 tabular-nums ${
                                    unread > 0 ? 'font-bold text-[#0A0A0A]' : 'text-[#687080]'
                                  }`}
                                >
                                  {last ? formatListTime(last.createdAt) : ''}
                                </span>
                              </div>
                              <div className="flex items-center justify-between gap-1.5 mt-0.5">
                                <p className="text-xs text-[#687080] truncate">
                                  {last
                                    ? `${last.ownerId === currentUserUid ? 'You' : last.authorName.split(' ')[0]}: ${getPreviewText(last)}`
                                    : ch.description}
                                </p>
                                <div className="flex items-center gap-1 shrink-0">
                                  {muted && <BellOff className="w-3 h-3 text-[#8C8C8C]" />}
                                  {pinned && <Pin className="w-3 h-3 text-[#8A6D00]" />}
                                  {unread > 0 && (
                                    <span
                                      className={`font-mono text-[10px] font-bold min-w-[18px] text-center px-1.5 py-0.5 rounded-full tabular-nums ${
                                        muted
                                          ? 'bg-[#A3A3A3] text-white'
                                          : 'bg-[#0A0A0A] text-[#FECD04]'
                                      }`}
                                    >
                                      {unread}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>
                          </button>
                        );
                      })
                    )}
                  </div>
                )}

                {showDirectSection && (
                  <div>
                    <p className="px-3.5 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#687080] bg-[#FAF9F6] sticky top-0 z-10 border-b border-[#F1F1EE]">
                      Direct Chats ({visiblePeers.length})
                    </p>
                    {visiblePeers.length === 0 ? (
                      <p className="px-4 py-3 text-xs text-[#8C8C8C]">No matching teammates.</p>
                    ) : (
                      visiblePeers.map((peer) => {
                        const key = `dm:${peer.uid}`;
                        const active = activeChatKey === key;
                        const last = dmStats.lastMap.get(peer.uid);
                        const unread = dmStats.unreadMap.get(peer.uid) ?? 0;
                        const pinned = pinnedChatSet.has(key);
                        const muted = mutedChatSet.has(key);
                        return (
                          <button
                            key={peer.uid}
                            type="button"
                            onClick={() => openChatKey(key)}
                            className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-left transition-colors ${
                              active ? 'bg-[#FFF8D6]' : 'hover:bg-[#F7F7F5]'
                            }`}
                          >
                            <div
                              className="w-10 h-10 rounded-full text-white text-xs font-bold flex items-center justify-center shrink-0"
                              style={{ backgroundColor: getAuthorColor(peer.uid) }}
                            >
                              {getInitials(peer.name)}
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-sm font-semibold text-[#0A0A0A] truncate">
                                  {peer.name}
                                </span>
                                <span
                                  className={`text-[10px] shrink-0 tabular-nums ${
                                    unread > 0 ? 'font-bold text-[#0A0A0A]' : 'text-[#687080]'
                                  }`}
                                >
                                  {last ? formatListTime(last.createdAt) : ''}
                                </span>
                              </div>
                              <div className="flex items-center justify-between gap-1.5 mt-0.5">
                                <p className="text-xs text-[#687080] truncate flex items-center gap-1">
                                  {last && last.ownerId === currentUserUid && (
                                    <CheckCheck
                                      className={`w-3.5 h-3.5 shrink-0 ${
                                        last.readByRecipient ? 'text-[#0284C7]' : 'text-[#8C8C8C]'
                                      }`}
                                    />
                                  )}
                                  <span className="truncate">
                                    {last
                                      ? getPreviewText(last)
                                      : peer.teams.length > 0
                                      ? peer.teams.map((t) => getFunctionalTeamMeta(t).label).join(', ')
                                      : peer.role}
                                  </span>
                                </p>
                                <div className="flex items-center gap-1 shrink-0">
                                  {muted && <BellOff className="w-3 h-3 text-[#8C8C8C]" />}
                                  {pinned && <Pin className="w-3 h-3 text-[#8A6D00]" />}
                                  {unread > 0 && (
                                    <span
                                      className={`font-mono text-[10px] font-bold min-w-[18px] text-center px-1.5 py-0.5 rounded-full tabular-nums ${
                                        muted
                                          ? 'bg-[#A3A3A3] text-white'
                                          : 'bg-[#0A0A0A] text-[#FECD04]'
                                      }`}
                                    >
                                      {unread}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>
                          </button>
                        );
                      })
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        </aside>

        {/* RIGHT PANE: ALERTS OR ACTIVE CHAT */}
        <section
          className={`${
            mobileShowChat ? 'flex' : 'hidden lg:flex'
          } flex-col min-h-0 min-w-0 relative`}
        >
          {mainView === 'alerts' ? (
            <div className="flex-1 flex flex-col min-h-0 bg-[#F7F7F5]">
              <div className="px-3.5 py-2.5 border-b border-[#E5E5E2] bg-white flex items-center justify-between gap-2 shrink-0">
                <div className="flex items-center gap-2 min-w-0">
                  <button
                    type="button"
                    onClick={() => setMobileShowChat(false)}
                    aria-label="Back to chats"
                    className="lg:hidden p-1.5 rounded-md text-[#0A0A0A] hover:bg-[#E5E5E2]"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                  <Bell className="w-4 h-4 text-[#8A6D00] shrink-0" />
                  <h2 className="text-sm font-semibold text-[#0A0A0A] truncate">
                    Notifications &amp; ERP Alerts
                  </h2>
                  {unreadNotificationsCount > 0 && (
                    <span className="px-1.5 py-0.5 text-[10px] font-bold bg-[#FECD04] text-[#0A0A0A] rounded-full">
                      {unreadNotificationsCount}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setMainView('chats');
                    if (sidebarTab === 'alerts') setSidebarTab('all');
                  }}
                  className="px-2.5 py-1 text-xs font-semibold text-[#0A0A0A] bg-[#F7F7F5] border border-[#E5E5E2] hover:border-[#0A0A0A] rounded-md whitespace-nowrap"
                >
                  Back to Chats
                </button>
              </div>
              <div className="flex-1 overflow-y-auto p-3 sm:p-5">
                <NotificationsModule
                  notifications={notifications}
                  assignableUsers={assignableUsers}
                  currentUserUid={currentUserUid}
                  currentUserName={currentUserName}
                  currentUserEmail={currentUserEmail}
                  isCrmAdmin={isAdmin}
                  onSendMessage={onSendInMail}
                  onMarkRead={onMarkNotificationRead}
                  onMarkAllRead={onMarkAllNotificationsRead}
                  onAutoDeleteItems={onAutoDeleteNotifications}
                  onDeleteNotification={onDeleteNotification}
                  onOpenLead={onOpenLead}
                />
              </div>
            </div>
          ) : (
          <>
          {/* Chat Header */}
          <div className="px-3.5 py-2.5 border-b border-[#E5E5E2] bg-[#F7F7F5] flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() => setMobileShowChat(false)}
                aria-label="Back to chats"
                className="lg:hidden p-1.5 rounded-md text-[#0A0A0A] hover:bg-[#E5E5E2]"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowInfo(true);
                  setInfoTab('overview');
                }}
                className="flex items-center gap-2.5 min-w-0 text-left"
              >
                {activeChat.kind === 'channel' && activeChannelMeta ? (
                  <div
                    className={`w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                      activeChannelMeta.id === 'general'
                        ? 'bg-[#0A0A0A] text-[#FECD04]'
                        : 'bg-white text-[#0A0A0A] border border-[#E5E5E2]'
                    }`}
                  >
                    {activeChannelMeta.id === 'general' ? (
                      <Users className="w-4 h-4" />
                    ) : (
                      getInitials(activeChannelMeta.label.replace(/\s+Team$/i, ''))
                    )}
                  </div>
                ) : (
                  <div
                    className="w-9 h-9 rounded-full text-white text-xs font-bold flex items-center justify-center shrink-0"
                    style={{
                      backgroundColor: activePeer ? getAuthorColor(activePeer.uid) : '#0A0A0A',
                    }}
                  >
                    {getInitials(activePeer?.name || 'T')}
                  </div>
                )}
                <div className="min-w-0">
                  <h2 className="text-sm font-semibold text-[#0A0A0A] truncate flex items-center gap-1.5">
                    <span>
                      {activeChat.kind === 'channel' ? activeChannelMeta?.label : activePeer?.name}
                    </span>
                    {activeChat.kind === 'dm' && (
                      <span className="px-1.5 py-0.5 text-[9px] font-semibold uppercase rounded bg-[#0A0A0A] text-[#FECD04]">
                        Private
                      </span>
                    )}
                    {isChatMuted && <BellOff className="w-3.5 h-3.5 text-[#8C8C8C]" />}
                  </h2>
                  <p className="text-[11px] text-[#687080] truncate">{headerSubtitle}</p>
                </div>
              </button>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                title="Search in conversation"
                onClick={() => {
                  setShowChatSearch((v) => !v);
                  setChatSearch('');
                  setChatSearchIdx(0);
                }}
                className={`p-2 rounded-md border transition-colors ${
                  showChatSearch
                    ? 'bg-[#0A0A0A] text-[#FECD04] border-[#0A0A0A]'
                    : 'bg-white text-[#525866] border-[#E5E5E2] hover:text-[#0A0A0A]'
                }`}
              >
                <Search className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                title={isChatPinned ? 'Unpin chat' : 'Pin chat'}
                onClick={() => toggleListPref('pinnedChats', activeChatKey)}
                className={`hidden sm:inline-flex p-2 rounded-md border transition-colors ${
                  isChatPinned
                    ? 'bg-[#FFF8D6] text-[#0A0A0A] border-[#FECD04]'
                    : 'bg-white text-[#525866] border-[#E5E5E2] hover:text-[#0A0A0A]'
                }`}
              >
                {isChatPinned ? <PinOff className="w-3.5 h-3.5" /> : <Pin className="w-3.5 h-3.5" />}
              </button>
              <button
                type="button"
                onClick={() => setShowInfo((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-md border transition-colors ${
                  showInfo
                    ? 'bg-[#0A0A0A] text-[#FECD04] border-[#0A0A0A]'
                    : 'bg-white text-[#0A0A0A] border-[#E5E5E2] hover:border-[#0A0A0A]'
                }`}
              >
                <Info className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">
                  {activeChat.kind === 'channel' ? 'Group Info' : 'Info'}
                </span>
              </button>
            </div>
          </div>

          {/* In-chat Search Bar */}
          {showChatSearch && (
            <div className="px-4 py-2 bg-white border-b border-[#E5E5E2] flex items-center gap-2 shrink-0">
              <Search className="w-3.5 h-3.5 text-[#687080]" />
              <input
                autoFocus
                value={chatSearch}
                onChange={(e) => {
                  setChatSearch(e.target.value);
                  setChatSearchIdx(0);
                }}
                placeholder="Search messages in this chat..."
                className="flex-1 text-xs bg-transparent focus:outline-none"
              />
              {chatSearch.trim() && (
                <span className="font-mono text-[10px] text-[#687080]">
                  {chatSearchMatches.length === 0
                    ? '0 hits'
                    : `${chatSearchIdx + 1} / ${chatSearchMatches.length}`}
                </span>
              )}
              <button
                type="button"
                disabled={chatSearchMatches.length === 0}
                onClick={() => handleChatSearchStep(-1)}
                className="p-1 text-[#525866] hover:text-[#0A0A0A] disabled:opacity-40"
              >
                <ChevronUp className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                disabled={chatSearchMatches.length === 0}
                onClick={() => handleChatSearchStep(1)}
                className="p-1 text-[#525866] hover:text-[#0A0A0A] disabled:opacity-40"
              >
                <ChevronDown className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowChatSearch(false);
                  setChatSearch('');
                }}
                className="p-1 text-[#687080] hover:text-[#0A0A0A]"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Check-In Reminder Alert Banners */}
          {!hasCheckedInToday && (
            <div className="px-3 sm:px-4 py-2 bg-[#FFF8D6] border-b border-[#F2D35B] flex flex-wrap items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <Clock className="w-4 h-4 text-[#8A6D00] shrink-0" />
                <p className="text-xs font-medium text-[#0A0A0A]">
                  <span className="font-semibold">Check-In Reminder:</span> You haven&apos;t checked in today yet (Target {formatHoursCompact(dailyTargetHours)}).
                </p>
              </div>
              <button
                type="button"
                disabled={checkInBusy}
                onClick={() => void handleQuickCheckInClick()}
                className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold text-[#0A0A0A] bg-[#FECD04] hover:bg-[#E5B800] rounded-md shrink-0 disabled:opacity-60"
              >
                <LogIn className="w-3.5 h-3.5" />
                {checkInBusy ? 'Checking in...' : 'Check In Now'}
              </button>
            </div>
          )}

          {hasCheckedInToday && isAdmin && notCheckedInMembers.length > 0 && (
            <div className="px-3 sm:px-4 py-2 bg-[#FEF2F2] border-b border-[#FECACA] flex flex-wrap items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <Bell className="w-3.5 h-3.5 text-[#DC2626] shrink-0" />
                <p className="text-xs text-[#991B1B] truncate">
                  <span className="font-semibold">{notCheckedInMembers.length} employee{notCheckedInMembers.length === 1 ? '' : 's'} not checked in today:</span>{' '}
                  {notCheckedInMembers.slice(0, 4).map((m) => m.name.split(' ')[0]).join(', ')}
                  {notCheckedInMembers.length > 4 ? ` +${notCheckedInMembers.length - 4}` : ''}
                </p>
              </div>
              <button
                type="button"
                disabled={reminderBusy}
                onClick={() => void handleSendReminderClick()}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold text-white bg-[#DC2626] hover:bg-[#B91C1C] rounded-md shrink-0 disabled:opacity-60"
              >
                <Bell className="w-3 h-3" />
                {reminderBusy ? 'Sending...' : 'Send Reminder Alert'}
              </button>
            </div>
          )}

          {!hasCheckedInToday && isAdmin && notCheckedInMembers.length > 0 && (
            <div className="px-3 sm:px-4 py-1.5 bg-[#FEF2F2] border-b border-[#FECACA] flex flex-wrap items-center justify-between gap-2 shrink-0">
              <p className="text-[11px] text-[#991B1B] truncate">
                <span className="font-semibold">{notCheckedInMembers.length} team member{notCheckedInMembers.length === 1 ? '' : 's'} missing check-in:</span>{' '}
                {notCheckedInMembers.slice(0, 3).map((m) => m.name.split(' ')[0]).join(', ')}
                {notCheckedInMembers.length > 3 ? ` +${notCheckedInMembers.length - 3}` : ''}
              </p>
              <button
                type="button"
                disabled={reminderBusy}
                onClick={() => void handleSendReminderClick()}
                className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold text-[#DC2626] bg-white border border-[#FECACA] hover:bg-[#FEE2E2] rounded shrink-0 disabled:opacity-60"
              >
                {reminderBusy ? 'Sending...' : 'Alert Team'}
              </button>
            </div>
          )}

          {hasCheckedInToday && isCurrentlyCheckedIn && !isAdmin && (
            <div className="px-3 sm:px-4 py-1.5 bg-[#F0FDF4] border-b border-[#BBF7D0] flex items-center justify-between gap-2 text-[11px] text-[#166534] shrink-0">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[#15803D]" />
                Checked in · Worked {formatHoursCompact(todayWorkedHours)} of {formatHoursCompact(dailyTargetHours)} today
              </span>
            </div>
          )}

          {/* Pinned Message Banner */}
          {pinnedMessages.length > 0 && (
            <div className="px-4 py-1.5 bg-[#FFFDF0] border-b border-[#F2D35B]/70 flex items-center justify-between gap-2 shrink-0">
              <button
                type="button"
                onClick={() => jumpToMessage(pinnedMessages[pinnedMessages.length - 1].id)}
                className="flex items-center gap-2 min-w-0 text-left flex-1"
              >
                <Pin className="w-3.5 h-3.5 text-[#8A6D00] shrink-0" />
                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase text-[#8A6D00]">
                    Pinned Message{pinnedMessages.length > 1 ? ` (${pinnedMessages.length})` : ''}
                  </p>
                  <p className="text-xs text-[#0A0A0A] truncate">
                    {pinnedMessages[pinnedMessages.length - 1].authorName}:{' '}
                    {getPreviewText(pinnedMessages[pinnedMessages.length - 1])}
                  </p>
                </div>
              </button>
              {canPost && (
                <button
                  type="button"
                  title="Unpin"
                  onClick={() => void handleTogglePinMessage(pinnedMessages[pinnedMessages.length - 1])}
                  className="p-1 text-[#8A6D00] hover:text-[#0A0A0A]"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}

          {/* Feed + Right Drawer */}
          <div className="flex-1 flex min-h-0">
            <div className={`flex-1 flex flex-col min-w-0 min-h-0 ${wallpaperMeta.className}`}>
              {/* Message Feed */}
              <div
                className="flex-1 overflow-y-auto px-3 sm:px-6 py-4 space-y-2.5"
                onClick={() => {
                  setReactionPickerMsgId(null);
                  setMenuMsgId(null);
                }}
              >
                {activeMessages.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center py-12">
                    <div className="bg-white/95 border border-[#E5E5E2] rounded-xl px-6 py-5 max-w-sm shadow-sm">
                      <MessageSquare className="w-7 h-7 mx-auto mb-2 text-[#8A6D00]" />
                      <p className="text-sm font-semibold text-[#0A0A0A]">
                        {activeChat.kind === 'channel'
                          ? `Welcome to ${activeChannelMeta?.label}`
                          : `Start a private chat with ${activePeer?.name}`}
                      </p>
                      <p className="text-xs text-[#687080] mt-1">
                        Send formatted text, polls, links, image cards, contacts, locations, or voice-to-text notes.
                      </p>
                    </div>
                  </div>
                ) : (
                  activeMessages.map((msg, idx) => {
                    const isMine = msg.ownerId === currentUserUid;
                    const linkedLead = msg.linkedLeadId ? leadMap.get(msg.linkedLeadId) : null;
                    const prev = idx > 0 ? activeMessages[idx - 1] : null;
                    const dayLabel = formatDayDivider(msg.createdAt);
                    const prevDayLabel = prev ? formatDayDivider(prev.createdAt) : '';
                    const showDay = idx === 0 || dayLabel !== prevDayLabel;
                    const showAuthorHeader =
                      !isMine &&
                      activeChat.kind === 'channel' &&
                      (showDay || !prev || prev.ownerId !== msg.ownerId);
                    const authorColor = getAuthorColor(msg.ownerId || msg.authorName);
                    const isStarred = starredSet.has(msg.id);
                    const reactions = summarizeReactions(msg.reactions, currentUserUid);
                    const isHighlighted = highlightedMsgId === msg.id;

                    return (
                      <div key={msg.id} id={`chat-msg-${msg.id}`}>
                        {showDay && (
                          <div className="flex justify-center my-3">
                            <span
                              className={`px-3 py-1 text-[11px] font-medium border rounded-md shadow-xs ${
                                wallpaperMeta.isDark
                                  ? 'bg-[#262626] text-[#D4D4D4] border-[#383838]'
                                  : 'bg-white/95 text-[#525866] border-[#E5E5E2]'
                              }`}
                            >
                              {dayLabel}
                            </span>
                          </div>
                        )}

                        <div className={`flex flex-col ${isMine ? 'items-end' : 'items-start'} group`}>
                          <div
                            className={`relative max-w-[88%] sm:max-w-[72%] rounded-xl px-3.5 py-2 shadow-xs border transition-all ${
                              isMine
                                ? 'bg-[#FFF3B8] border-[#F2D35B] rounded-tr-xs text-[#0A0A0A]'
                                : wallpaperMeta.isDark
                                ? 'bg-[#242424] border-[#363636] rounded-tl-xs text-white'
                                : 'bg-white border-[#E5E5E2] rounded-tl-xs text-[#0A0A0A]'
                            } ${isHighlighted ? 'ring-2 ring-[#FECD04] ring-offset-2' : ''}`}
                            onClick={(e) => e.stopPropagation()}
                          >
                            {/* Hover Floating Action Bar */}
                            <div
                              className={`${
                                reactionPickerMsgId === msg.id || menuMsgId === msg.id
                                  ? 'flex'
                                  : 'hidden group-hover:flex'
                              } items-center gap-0.5 absolute -top-4 ${
                                isMine ? 'right-1' : 'left-1'
                              } bg-white text-[#0A0A0A] border border-[#E5E5E2] rounded-full shadow-md px-1.5 py-0.5 z-20`}
                            >
                              {canPost &&
                                CHAT_QUICK_REACTIONS.slice(0, 4).map((em) => (
                                  <button
                                    key={em}
                                    type="button"
                                    onClick={() => void handleToggleReaction(msg, em)}
                                    className="w-6 h-6 flex items-center justify-center text-xs rounded-full hover:bg-[#FFF8D6]"
                                    title={`React ${em}`}
                                  >
                                    {em}
                                  </button>
                                ))}
                              {canPost && (
                                <button
                                  type="button"
                                  title="More reactions"
                                  onClick={() =>
                                    setReactionPickerMsgId(
                                      reactionPickerMsgId === msg.id ? null : msg.id
                                    )
                                  }
                                  className="p-1 text-[#525866] hover:text-[#0A0A0A]"
                                >
                                  <Smile className="w-3.5 h-3.5" />
                                </button>
                              )}
                              {canPost && (
                                <button
                                  type="button"
                                  title="Reply"
                                  onClick={() =>
                                    setReplyTo({
                                      id: msg.id,
                                      author: isMine ? 'You' : msg.authorName,
                                      preview: getPreviewText(msg).slice(0, 120),
                                    })
                                  }
                                  className="p-1 text-[#525866] hover:text-[#0A0A0A]"
                                >
                                  <Reply className="w-3.5 h-3.5" />
                                </button>
                              )}
                              <button
                                type="button"
                                title="More options"
                                onClick={() => setMenuMsgId(menuMsgId === msg.id ? null : msg.id)}
                                className="p-1 text-[#525866] hover:text-[#0A0A0A]"
                              >
                                <MoreVertical className="w-3.5 h-3.5" />
                              </button>
                            </div>

                            {/* Expanded Reaction Picker */}
                            {reactionPickerMsgId === msg.id && (
                              <div
                                className={`absolute top-6 z-30 ${isMine ? 'right-0' : 'left-0'}`}
                              >
                                <EmojiPickerPopover
                                  onSelect={(emoji) => void handleToggleReaction(msg, emoji)}
                                  onClose={() => setReactionPickerMsgId(null)}
                                />
                              </div>
                            )}

                            {/* Context Menu */}
                            {menuMsgId === msg.id && (
                              <div
                                className={`absolute top-6 ${
                                  isMine ? 'right-0' : 'left-0'
                                } w-44 bg-white text-[#0A0A0A] border border-[#E5E5E2] rounded-xl shadow-xl z-30 py-1 text-xs`}
                              >
                                <button
                                  type="button"
                                  onClick={() => {
                                    toggleListPref('starredIds', msg.id);
                                    setMenuMsgId(null);
                                  }}
                                  className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-[#F7F7F5]"
                                >
                                  <Star
                                    className={`w-3.5 h-3.5 ${
                                      isStarred ? 'fill-[#FECD04] text-[#8A6D00]' : 'text-[#687080]'
                                    }`}
                                  />
                                  {isStarred ? 'Unstar' : 'Star message'}
                                </button>
                                {canPost && (
                                  <button
                                    type="button"
                                    onClick={() => void handleTogglePinMessage(msg)}
                                    className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-[#F7F7F5]"
                                  >
                                    {msg.pinned ? (
                                      <PinOff className="w-3.5 h-3.5 text-[#687080]" />
                                    ) : (
                                      <Pin className="w-3.5 h-3.5 text-[#687080]" />
                                    )}
                                    {msg.pinned ? 'Unpin' : 'Pin message'}
                                  </button>
                                )}
                                {canPost && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setForwardMsg(msg);
                                      setMenuMsgId(null);
                                    }}
                                    className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-[#F7F7F5]"
                                  >
                                    <Forward className="w-3.5 h-3.5 text-[#687080]" />
                                    Forward
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => void handleCopyText(msg)}
                                  className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-[#F7F7F5]"
                                >
                                  {copiedMsgId === msg.id ? (
                                    <Check className="w-3.5 h-3.5 text-[#15803D]" />
                                  ) : (
                                    <Copy className="w-3.5 h-3.5 text-[#687080]" />
                                  )}
                                  {copiedMsgId === msg.id ? 'Copied!' : 'Copy text'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setInfoMsg(msg);
                                    setMenuMsgId(null);
                                  }}
                                  className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-[#F7F7F5]"
                                >
                                  <Info className="w-3.5 h-3.5 text-[#687080]" />
                                  Message info
                                </button>
                                {isMine && canPost && !msg.poll && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingMsg(msg);
                                      setReplyTo(null);
                                      setBody(msg.body);
                                      setMenuMsgId(null);
                                      textareaRef.current?.focus();
                                    }}
                                    className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-[#F7F7F5]"
                                  >
                                    <Pencil className="w-3.5 h-3.5 text-[#687080]" />
                                    Edit
                                  </button>
                                )}
                                {isMine && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      if (msg.rawAgency) onDeleteMessage(msg.rawAgency);
                                      if (msg.rawDm) onDeleteDirectMessage(msg.rawDm);
                                      setMenuMsgId(null);
                                    }}
                                    className="w-full flex items-center gap-2 px-3 py-1.5 text-[#DC2626] hover:bg-[#FEF2F2]"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                    Delete
                                  </button>
                                )}
                              </div>
                            )}

                            {/* Forwarded label */}
                            {msg.forwarded && (
                              <p
                                className={`text-[10px] italic flex items-center gap-1 mb-0.5 ${
                                  !isMine && wallpaperMeta.isDark
                                    ? 'text-[#A3A3A3]'
                                    : 'text-[#687080]'
                                }`}
                              >
                                <Forward className="w-3 h-3" /> Forwarded
                              </p>
                            )}

                            {/* Author Name in Group */}
                            {showAuthorHeader && (
                              <p className="text-[11px] font-bold mb-0.5" style={{ color: authorColor }}>
                                {msg.authorName}
                              </p>
                            )}

                            {/* Quoted Reply Preview (click to jump!) */}
                            {msg.replyToId && msg.replyToPreview && (
                              <button
                                type="button"
                                onClick={() => jumpToMessage(msg.replyToId!)}
                                className={`w-full text-left mb-1.5 pl-2.5 pr-2 py-1 rounded border-l-3 text-[11px] ${
                                  isMine
                                    ? 'bg-[#FECD04]/25 border-[#0A0A0A]'
                                    : wallpaperMeta.isDark
                                    ? 'bg-white/10 border-[#FECD04]'
                                    : 'bg-[#F7F7F5] border-[#FECD04]'
                                }`}
                              >
                                <p className="font-semibold truncate">{msg.replyToAuthor || 'Reply'}</p>
                                <p className="opacity-80 truncate">{msg.replyToPreview}</p>
                              </button>
                            )}

                            {/* Rich Cards */}
                            {msg.attachment && <AttachmentCard attachment={msg.attachment} />}
                            {msg.contact && (
                              <ContactShareCard
                                contact={msg.contact}
                                onStartDm={
                                  msg.contact.memberId
                                    ? (() => {
                                        const tm = teamMembers.find((m) => m.id === msg.contact?.memberId);
                                        if (tm?.linkedUserId && tm.linkedUserId !== currentUserUid) {
                                          return () => openChatKey(`dm:${tm.linkedUserId}`);
                                        }
                                        return undefined;
                                      })()
                                    : undefined
                                }
                              />
                            )}
                            {msg.location && <LocationShareCard location={msg.location} />}

                            {/* Poll OR Formatted Message Body */}
                            {msg.poll ? (
                              <PollCard
                                poll={msg.poll}
                                currentUserUid={currentUserUid}
                                canVote={canPost}
                                onVote={(optIdx) => void handleVotePoll(msg, optIdx)}
                              />
                            ) : (
                              <div className="text-sm leading-relaxed">
                                <FormattedWhatsAppText
                                  text={msg.body}
                                  searchQuery={showChatSearch ? chatSearch : ''}
                                  isDark={!isMine && wallpaperMeta.isDark}
                                />
                              </div>
                            )}

                            {/* Linked CRM Lead chip */}
                            {linkedLead && (
                              <button
                                type="button"
                                onClick={() => onOpenLead(linkedLead.id)}
                                className="mt-1.5 inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold bg-white/95 border border-[#D9D4C8] hover:border-[#0A0A0A] rounded text-[#0A0A0A]"
                              >
                                <Link2 className="w-3 h-3" />
                                {linkedLead.company}
                              </button>
                            )}

                            {/* Meta row: Pinned, Starred, Edited, Time, Read Ticks */}
                            <div
                              className={`mt-1 flex items-center justify-end gap-1 text-[10px] ${
                                !isMine && wallpaperMeta.isDark
                                  ? 'text-[#A3A3A3]'
                                  : 'text-[#687080]'
                              }`}
                            >
                              {msg.pinned && <Pin className="w-2.5 h-2.5 text-[#8A6D00]" />}
                              {isStarred && <Star className="w-2.5 h-2.5 fill-[#FECD04] text-[#8A6D00]" />}
                              {msg.edited && <span className="italic">Edited</span>}
                              <span className="tabular-nums">{formatClock(msg.createdAt)}</span>
                              {isMine && (
                                <CheckCheck
                                  className={`w-3.5 h-3.5 ${
                                    msg.isDm && msg.readByRecipient
                                      ? 'text-[#0284C7]'
                                      : 'opacity-70'
                                  }`}
                                />
                              )}
                            </div>
                          </div>

                          {/* Reaction Pills */}
                          {reactions.length > 0 && (
                            <div className="flex flex-wrap gap-1 mt-0.5 px-1">
                              {reactions.map((item) => (
                                <button
                                  key={item.emoji}
                                  type="button"
                                  disabled={!canPost}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    void handleToggleReaction(msg, item.emoji);
                                  }}
                                  className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[11px] border shadow-xs transition-colors ${
                                    item.mine
                                      ? 'bg-[#FFF8D6] border-[#FECD04] text-[#0A0A0A] font-semibold'
                                      : 'bg-white border-[#E5E5E2] text-[#0A0A0A] hover:border-[#0A0A0A]'
                                  }`}
                                >
                                  <span>{item.emoji}</span>
                                  <span className="font-mono text-[10px]">{item.count}</span>
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={scrollEndRef} />
              </div>

              {/* COMPOSER */}
              {canPost && (
                <form
                  onSubmit={handleFormSubmit}
                  className="bg-[#F7F7F5] border-t border-[#E5E5E2] px-3 sm:px-4 py-2.5 space-y-2 shrink-0 relative"
                >
                  {error && (
                    <p className="text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] px-3 py-1.5 rounded-md flex items-center justify-between gap-2">
                      <span>{error}</span>
                      <button type="button" onClick={() => setError(null)}>
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </p>
                  )}

                  {/* @Mention Autocomplete */}
                  {mentionSuggestions.length > 0 && (
                    <div className="absolute left-4 bottom-full mb-1 w-64 bg-white border border-[#E5E5E2] rounded-xl shadow-xl overflow-hidden z-30">
                      <p className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#687080] bg-[#FAF9F6] border-b border-[#F1F1EE]">
                        Mention in {activeChannelMeta?.label}
                      </p>
                      {mentionSuggestions.map((s) => (
                        <button
                          key={s.handle}
                          type="button"
                          onClick={() => insertMention(s.handle)}
                          className="w-full px-3 py-1.5 text-left hover:bg-[#FFF8D6] flex items-center justify-between gap-2"
                        >
                          <span className="text-xs font-semibold text-[#0A0A0A] truncate">
                            {s.label}
                          </span>
                          <span className="text-[10px] text-[#687080] truncate">{s.sub}</span>
                        </button>
                      ))}
                    </div>
                  )}

                  {/* Editing Banner */}
                  {editingMsg && (
                    <div className="flex items-center justify-between gap-2 bg-white border border-[#E5E5E2] border-l-4 border-l-[#0A0A0A] rounded-md px-3 py-1.5">
                      <div className="min-w-0">
                        <p className="text-[11px] font-semibold text-[#0A0A0A]">Editing message</p>
                        <p className="text-xs text-[#687080] truncate">{editingMsg.body}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingMsg(null);
                          setBody('');
                        }}
                        className="p-1 text-[#687080] hover:text-[#0A0A0A]"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}

                  {/* Reply Preview Banner */}
                  {replyTo && !editingMsg && (
                    <div className="flex items-center justify-between gap-2 bg-white border border-[#E5E5E2] border-l-4 border-l-[#FECD04] rounded-md px-3 py-1.5">
                      <div className="min-w-0">
                        <p className="text-[11px] font-semibold text-[#0A0A0A]">
                          Replying to {replyTo.author}
                        </p>
                        <p className="text-xs text-[#687080] truncate">{replyTo.preview}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setReplyTo(null)}
                        className="p-1 text-[#687080] hover:text-[#0A0A0A]"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}

                  {/* Linked Lead Picker */}
                  {showLeadPicker && (
                    <div className="flex items-center gap-2 bg-white border border-[#E5E5E2] rounded-md px-2.5 py-1.5">
                      <Link2 className="w-3.5 h-3.5 text-[#687080] shrink-0" />
                      <select
                        aria-label="Link a lead or deal"
                        value={linkedLeadId}
                        onChange={(e) => setLinkedLeadId(e.target.value)}
                        className="flex-1 text-xs bg-transparent focus:outline-none"
                      >
                        <option value="">No linked lead / deal</option>
                        {leads.map((l) => (
                          <option key={l.id} value={l.id}>
                            {l.company} — {l.title}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => {
                          setLinkedLeadId('');
                          setShowLeadPicker(false);
                        }}
                        className="p-0.5 text-[#687080] hover:text-[#0A0A0A]"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}

                  {/* Popovers: Emoji & Attachments */}
                  {showEmojiPicker && (
                    <div className="absolute left-3 bottom-full mb-1.5 z-40">
                      <EmojiPickerPopover
                        onSelect={(emoji) => {
                          setBody((prev) => `${prev}${emoji}`);
                          textareaRef.current?.focus();
                        }}
                        onClose={() => setShowEmojiPicker(false)}
                      />
                    </div>
                  )}

                  {showAttachMenu && (
                    <div className="absolute left-12 bottom-full mb-1.5 w-52 bg-white border border-[#E5E5E2] rounded-xl shadow-xl py-1 z-40 text-xs">
                      <button
                        type="button"
                        onClick={() => {
                          setShowAttachMenu(false);
                          setShowAttachmentModal(true);
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2 hover:bg-[#FFF8D6]"
                      >
                        <Paperclip className="w-4 h-4 text-[#0369A1]" />
                        Image, File or Link
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setShowAttachMenu(false);
                          setShowPollModal(true);
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2 hover:bg-[#FFF8D6]"
                      >
                        <BarChart3 className="w-4 h-4 text-[#8A6D00]" />
                        Create Poll
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setShowAttachMenu(false);
                          setShowContactModal(true);
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2 hover:bg-[#FFF8D6]"
                      >
                        <UserCheck className="w-4 h-4 text-[#15803D]" />
                        Share Contact
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setShowAttachMenu(false);
                          setShowLocationModal(true);
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2 hover:bg-[#FFF8D6]"
                      >
                        <MapPin className="w-4 h-4 text-[#DC2626]" />
                        Share Location
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setShowAttachMenu(false);
                          setShowLeadPicker(true);
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2 hover:bg-[#FFF8D6]"
                      >
                        <Link2 className="w-4 h-4 text-[#0A0A0A]" />
                        Link CRM Lead / Deal
                      </button>
                    </div>
                  )}

                  {/* Composer Row */}
                  <div className="flex items-end gap-1.5">
                    <button
                      type="button"
                      title="Emoji"
                      onClick={() => {
                        setShowEmojiPicker((v) => !v);
                        setShowAttachMenu(false);
                      }}
                      className={`p-2 rounded-lg border transition-colors shrink-0 ${
                        showEmojiPicker
                          ? 'bg-[#FFF8D6] border-[#FECD04] text-[#0A0A0A]'
                          : 'bg-white border-[#E5E5E2] text-[#525866] hover:text-[#0A0A0A]'
                      }`}
                    >
                      <Smile className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      title="Attach media, poll, contact or location"
                      onClick={() => {
                        setShowAttachMenu((v) => !v);
                        setShowEmojiPicker(false);
                      }}
                      className={`p-2 rounded-lg border transition-colors shrink-0 ${
                        showAttachMenu || linkedLeadId
                          ? 'bg-[#FFF8D6] border-[#FECD04] text-[#0A0A0A]'
                          : 'bg-white border-[#E5E5E2] text-[#525866] hover:text-[#0A0A0A]'
                      }`}
                    >
                      <Paperclip className="w-4 h-4" />
                    </button>

                    <textarea
                      ref={textareaRef}
                      rows={1}
                      value={body}
                      onChange={(e) => setBody(e.target.value)}
                      onKeyDown={handleKeyDown}
                      placeholder={
                        editingMsg
                          ? 'Edit your message...'
                          : listening
                          ? `Listening... (${listenSeconds}s)`
                          : activeChat.kind === 'channel'
                          ? `Message ${activeChannelMeta?.label} (@ to mention)...`
                          : `Message ${activePeer?.name}...`
                      }
                      className="flex-1 max-h-28 min-h-[38px] px-3 py-2 text-sm bg-white border border-[#E5E5E2] rounded-xl resize-none focus:outline-none focus:ring-2 focus:ring-[#FECD04]/50"
                    />

                    {body.trim() ? (
                      <button
                        type="submit"
                        disabled={sending}
                        aria-label={editingMsg ? 'Save edit' : 'Send message'}
                        className="inline-flex items-center justify-center w-9 h-9 bg-[#FECD04] hover:bg-[#E5B800] text-[#0A0A0A] rounded-xl disabled:opacity-50 shrink-0"
                      >
                        {editingMsg ? <Check className="w-4 h-4" /> : <Send className="w-4 h-4" />}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={toggleVoiceDictation}
                        title={listening ? 'Stop dictation' : 'Voice-to-text dictation'}
                        aria-label="Voice dictation"
                        className={`inline-flex items-center justify-center w-9 h-9 rounded-xl shrink-0 transition-colors ${
                          listening
                            ? 'bg-[#DC2626] text-white animate-pulse'
                            : 'bg-[#0A0A0A] text-[#FECD04] hover:bg-[#262626]'
                        }`}
                      >
                        {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                      </button>
                    )}
                  </div>

                  {/* Formatting quick toolbar */}
                  <div className="flex items-center justify-between gap-2 text-[10px] text-[#687080] px-1">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => applyFormatWrap('*')}
                        className="font-bold px-1 rounded hover:bg-[#E5E5E2]"
                        title="Bold (*text*)"
                      >
                        B
                      </button>
                      <button
                        type="button"
                        onClick={() => applyFormatWrap('_')}
                        className="italic px-1 rounded hover:bg-[#E5E5E2]"
                        title="Italic (_text_)"
                      >
                        I
                      </button>
                      <button
                        type="button"
                        onClick={() => applyFormatWrap('~')}
                        className="line-through px-1 rounded hover:bg-[#E5E5E2]"
                        title="Strikethrough (~text~)"
                      >
                        S
                      </button>
                      <button
                        type="button"
                        onClick={() => applyFormatWrap('`')}
                        className="font-mono px-1 rounded hover:bg-[#E5E5E2]"
                        title="Code (`code`)"
                      >
                        {'</>'}
                      </button>
                    </div>
                    <span className="truncate">
                      Enter to send · Shift+Enter newline
                      {activeChat.kind === 'channel' ? ' · +10 XP' : ' · End-to-participant private'}
                    </span>
                  </div>
                </form>
              )}
            </div>

            {/* RIGHT TABBED INFO DRAWER (Mobile slide-over + Desktop sidebar) */}
            {showInfo && (
              <>
              <div
                onClick={() => setShowInfo(false)}
                className="sm:hidden fixed inset-0 z-30 bg-black/40"
                aria-hidden="true"
              />
              <aside className="fixed inset-y-0 right-0 z-40 flex flex-col w-full max-w-[340px] sm:static sm:z-auto sm:w-80 sm:max-w-none border-l border-[#E5E5E2] bg-white shrink-0 min-h-0 shadow-2xl sm:shadow-none">
                <div className="px-4 py-3 border-b border-[#E5E5E2] flex items-center justify-between shrink-0">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[#525866]">
                    {activeChat.kind === 'channel' ? 'Group Info' : 'Contact Info'}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setShowInfo(false)}
                    className="p-1 text-[#687080] hover:text-[#0A0A0A]"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Drawer Tabs */}
                <div className="flex border-b border-[#E5E5E2] bg-[#FAF9F6] shrink-0">
                  {(
                    [
                      { id: 'overview', label: 'Info' },
                      {
                        id: 'members',
                        label: activeChat.kind === 'channel' ? `Members (${activeGroupMembers.length})` : 'Teams',
                      },
                      { id: 'media', label: 'Media' },
                      { id: 'starred', label: `Starred (${activeStarredMessages.length})` },
                    ] as const
                  ).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setInfoTab(t.id)}
                      className={`flex-1 py-2 text-[10px] font-semibold border-b-2 transition-colors ${
                        infoTab === t.id
                          ? 'border-[#0A0A0A] text-[#0A0A0A]'
                          : 'border-transparent text-[#687080] hover:text-[#0A0A0A]'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>

                <div className="flex-1 overflow-y-auto p-4 space-y-4">
                  {infoTab === 'overview' && (
                    <>
                      <div className="text-center pb-3 border-b border-[#F1F1EE]">
                        {activeChat.kind === 'channel' && activeChannelMeta ? (
                          <>
                            <div className="w-16 h-16 mx-auto rounded-full bg-[#0A0A0A] text-[#FECD04] flex items-center justify-center text-lg font-bold">
                              {activeChannelMeta.id === 'general' ? (
                                <Users className="w-7 h-7" />
                              ) : (
                                getInitials(activeChannelMeta.label.replace(/\s+Team$/i, ''))
                              )}
                            </div>
                            <h4 className="mt-2.5 text-sm font-semibold text-[#0A0A0A]">
                              {activeChannelMeta.label}
                            </h4>
                            <p className="mt-1 text-xs text-[#687080]">
                              {activeChannelMeta.description}
                            </p>
                          </>
                        ) : activePeer ? (
                          <>
                            <div
                              className="w-16 h-16 mx-auto rounded-full text-white flex items-center justify-center text-lg font-bold"
                              style={{ backgroundColor: getAuthorColor(activePeer.uid) }}
                            >
                              {getInitials(activePeer.name)}
                            </div>
                            <h4 className="mt-2.5 text-sm font-semibold text-[#0A0A0A]">
                              {activePeer.name}
                            </h4>
                            <p className="text-xs text-[#687080]">{activePeer.role}</p>
                            {activePeer.email && (
                              <p className="text-[11px] text-[#8C8C8C] truncate">{activePeer.email}</p>
                            )}
                          </>
                        ) : null}
                      </div>

                      {/* Quick Chat Controls */}
                      <div className="grid grid-cols-2 gap-1.5 text-xs">
                        <button
                          type="button"
                          onClick={() => toggleListPref('mutedChats', activeChatKey)}
                          className="flex items-center justify-center gap-1.5 py-2 rounded-lg border border-[#E5E5E2] hover:border-[#0A0A0A]"
                        >
                          {isChatMuted ? <Bell className="w-3.5 h-3.5" /> : <BellOff className="w-3.5 h-3.5" />}
                          {isChatMuted ? 'Unmute' : 'Mute'}
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleListPref('pinnedChats', activeChatKey)}
                          className="flex items-center justify-center gap-1.5 py-2 rounded-lg border border-[#E5E5E2] hover:border-[#0A0A0A]"
                        >
                          {isChatPinned ? <PinOff className="w-3.5 h-3.5" /> : <Pin className="w-3.5 h-3.5" />}
                          {isChatPinned ? 'Unpin' : 'Pin Chat'}
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleListPref('archivedChats', activeChatKey)}
                          className="flex items-center justify-center gap-1.5 py-2 rounded-lg border border-[#E5E5E2] hover:border-[#0A0A0A]"
                        >
                          {isChatArchived ? (
                            <ArchiveRestore className="w-3.5 h-3.5" />
                          ) : (
                            <Archive className="w-3.5 h-3.5" />
                          )}
                          {isChatArchived ? 'Unarchive' : 'Archive'}
                        </button>
                        {activeChat.kind === 'channel' && (
                          <button
                            type="button"
                            onClick={() => markChatUnread(activeChatKey)}
                            className="flex items-center justify-center gap-1.5 py-2 rounded-lg border border-[#E5E5E2] hover:border-[#0A0A0A]"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            Mark Unread
                          </button>
                        )}
                      </div>

                      {/* Wallpaper Selector */}
                      <div className="space-y-1.5">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-[#687080]">
                          Chat Wallpaper
                        </p>
                        <div className="grid grid-cols-2 gap-1.5">
                          {(Object.keys(WALLPAPER_CLASSES) as WallpaperTheme[]).map((wKey) => (
                            <button
                              key={wKey}
                              type="button"
                              onClick={() => updatePrefs((prev) => ({ ...prev, wallpaper: wKey }))}
                              className={`py-1.5 text-xs font-semibold rounded-md border ${
                                prefs.wallpaper === wKey
                                  ? 'bg-[#0A0A0A] text-[#FECD04] border-[#0A0A0A]'
                                  : 'bg-[#F7F7F5] text-[#525866] border-[#E5E5E2]'
                              }`}
                            >
                              {WALLPAPER_CLASSES[wKey].label}
                            </button>
                          ))}
                        </div>
                      </div>
                    </>
                  )}

                  {infoTab === 'members' && (
                    <div className="space-y-3">
                      {activeChat.kind === 'channel' ? (
                        <>
                          {isAdmin && activeDepartmentTeam && (
                            <div className="space-y-2">
                              <button
                                type="button"
                                onClick={() => {
                                  setShowAddMemberPicker((v) => !v);
                                  setAddMemberSearch('');
                                }}
                                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#0A0A0A] bg-[#FECD04] hover:bg-[#E5B800] rounded-lg transition-colors"
                              >
                                <UserPlus className="w-3.5 h-3.5" />
                                {showAddMemberPicker ? 'Done Adding Members' : 'Add Member to Group'}
                              </button>

                              {showAddMemberPicker && (
                                <div className="p-2.5 rounded-lg bg-[#FFFDF0] border border-[#F2D35B] space-y-2">
                                  <div className="relative">
                                    <Search className="w-3 h-3 text-[#8C8C8C] absolute left-2 top-1/2 -translate-y-1/2" />
                                    <input
                                      value={addMemberSearch}
                                      onChange={(e) => setAddMemberSearch(e.target.value)}
                                      placeholder="Find employee to add..."
                                      className="w-full pl-7 pr-2 py-1.5 text-xs bg-white border border-[#E5E5E2] rounded-md"
                                    />
                                  </div>
                                  <div className="max-h-44 overflow-y-auto space-y-1">
                                    {nonGroupActiveMembers.length === 0 ? (
                                      <p className="text-[11px] text-[#687080] py-2 text-center">
                                        Everyone is already in this group.
                                      </p>
                                    ) : (
                                      nonGroupActiveMembers.map((m) => (
                                        <button
                                          key={m.id}
                                          type="button"
                                          disabled={busyMemberId === m.id}
                                          onClick={() => void handleAddMemberToGroup(m)}
                                          className="w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded-md bg-white hover:bg-[#FFF8D6] border border-[#E5E5E2] text-left disabled:opacity-50"
                                        >
                                          <div className="min-w-0">
                                            <p className="text-xs font-semibold truncate">{m.name}</p>
                                            <p className="text-[10px] text-[#687080] truncate">{m.role}</p>
                                          </div>
                                          <Plus className="w-3.5 h-3.5 text-[#0A0A0A] shrink-0" />
                                        </button>
                                      ))
                                    )}
                                  </div>
                                </div>
                              )}
                            </div>
                          )}

                          <div className="relative">
                            <Search className="w-3.5 h-3.5 text-[#8C8C8C] absolute left-2.5 top-1/2 -translate-y-1/2" />
                            <input
                              value={memberSearch}
                              onChange={(e) => setMemberSearch(e.target.value)}
                              placeholder="Search members..."
                              className="w-full pl-8 pr-2.5 py-1.5 text-xs border border-[#E5E5E2] rounded-md"
                            />
                          </div>
                          {filteredGroupMembers.length === 0 ? (
                            <p className="text-xs text-[#8C8C8C]">
                              No matching members.{isAdmin && activeDepartmentTeam ? ' Use Add Member above.' : ' Assign teams in Workforce & HR.'}
                            </p>
                          ) : (
                            <div className="space-y-1.5">
                              {filteredGroupMembers.map((m) => {
                                const canDm = Boolean(m.linkedUserId) && m.linkedUserId !== currentUserUid;
                                const isPrimary =
                                  activeChannelMeta &&
                                  isDepartmentTeamId(activeChannelMeta.id) &&
                                  m.department === activeChannelMeta.id;
                                const canRemoveFromTeam =
                                  isAdmin &&
                                  Boolean(activeDepartmentTeam) &&
                                  getMemberTeams(m).length > 1;
                                const showDisabledRemove =
                                  isAdmin &&
                                  Boolean(activeDepartmentTeam) &&
                                  getMemberTeams(m).length <= 1;
                                return (
                                  <div
                                    key={m.id}
                                    className="flex items-center justify-between gap-2 p-2 rounded-lg bg-[#FAF9F6] border border-[#F1F1EE]"
                                  >
                                    <div className="flex items-center gap-2 min-w-0">
                                      <div
                                        className="w-8 h-8 rounded-full text-white text-[11px] font-bold flex items-center justify-center shrink-0"
                                        style={{
                                          backgroundColor: getAuthorColor(m.linkedUserId || m.id),
                                        }}
                                      >
                                        {getInitials(m.name)}
                                      </div>
                                      <div className="min-w-0">
                                        <p className="text-xs font-semibold truncate">
                                          {m.name}
                                          {m.linkedUserId === currentUserUid ? ' (You)' : ''}
                                        </p>
                                        <p className="text-[10px] text-[#687080] truncate">
                                          {m.role}
                                          {activeChannelMeta && isDepartmentTeamId(activeChannelMeta.id)
                                            ? isPrimary
                                              ? ' · Primary'
                                              : ' · Multi-team'
                                            : ''}
                                        </p>
                                      </div>
                                    </div>
                                    <div className="flex items-center gap-0.5 shrink-0">
                                      {canDm && (
                                        <button
                                          type="button"
                                          title="Message directly"
                                          onClick={() => openChatKey(`dm:${m.linkedUserId}`)}
                                          className="p-1.5 rounded-md text-[#525866] hover:bg-[#FFF8D6] hover:text-[#0A0A0A]"
                                        >
                                          <MessageCircle className="w-3.5 h-3.5" />
                                        </button>
                                      )}
                                      {canRemoveFromTeam && (
                                        <button
                                          type="button"
                                          disabled={busyMemberId === m.id}
                                          title={`Remove ${m.name} from group`}
                                          aria-label={`Remove ${m.name} from group`}
                                          onClick={() => void handleRemoveMemberFromGroup(m)}
                                          className="p-1.5 rounded-md text-[#687080] hover:bg-[#FEF2F2] hover:text-[#DC2626] disabled:opacity-40"
                                        >
                                          <UserMinus className="w-3.5 h-3.5" />
                                        </button>
                                      )}
                                      {showDisabledRemove && (
                                        <button
                                          type="button"
                                          disabled
                                          title="Only assigned team — assign another team first in Workforce"
                                          className="p-1.5 rounded-md text-[#C4C4C4] cursor-not-allowed"
                                        >
                                          <UserMinus className="w-3.5 h-3.5" />
                                        </button>
                                      )}
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </>
                      ) : activePeer ? (
                        <div className="space-y-2">
                          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#687080]">
                            Assigned Teams
                          </p>
                          {activePeer.teams.length === 0 ? (
                            <p className="text-xs text-[#8C8C8C]">No teams assigned yet.</p>
                          ) : (
                            <div className="flex flex-wrap gap-1.5">
                              {activePeer.teams.map((t) => (
                                <button
                                  key={t}
                                  type="button"
                                  onClick={() => openChatKey(`ch:${t}`)}
                                  className="px-2.5 py-1 text-xs font-medium bg-[#F7F7F5] hover:bg-[#FFF8D6] border border-[#E5E5E2] rounded-md"
                                >
                                  {getFunctionalTeamMeta(t).label}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      ) : null}
                    </div>
                  )}

                  {infoTab === 'media' && (
                    <div className="space-y-4 text-xs">
                      {activeMediaGallery.attachments.length === 0 &&
                      activeMediaGallery.links.length === 0 &&
                      activeMediaGallery.sharedLeads.length === 0 &&
                      activeMediaGallery.polls.length === 0 &&
                      activeMediaGallery.locations.length === 0 &&
                      activeMediaGallery.contacts.length === 0 ? (
                        <p className="text-[#8C8C8C] text-center py-6">
                          No shared links, images, docs, polls, or locations yet.
                        </p>
                      ) : (
                        <>
                          {activeMediaGallery.attachments.length > 0 && (
                            <div className="space-y-1.5">
                              <p className="text-[10px] font-semibold uppercase tracking-wider text-[#687080]">
                                Media &amp; Docs ({activeMediaGallery.attachments.length})
                              </p>
                              {activeMediaGallery.attachments.map(({ msgId, att }) => (
                                <button
                                  key={msgId}
                                  type="button"
                                  onClick={() => jumpToMessage(msgId)}
                                  className="w-full flex items-center justify-between gap-2 p-2 rounded-md bg-[#FAF9F6] hover:bg-[#FFF8D6] border border-[#F1F1EE] text-left"
                                >
                                  <span className="truncate font-medium">{att.title}</span>
                                  <ExternalLink className="w-3 h-3 shrink-0 text-[#687080]" />
                                </button>
                              ))}
                            </div>
                          )}
                          {activeMediaGallery.links.length > 0 && (
                            <div className="space-y-1.5">
                              <p className="text-[10px] font-semibold uppercase tracking-wider text-[#687080]">
                                Links ({activeMediaGallery.links.length})
                              </p>
                              {activeMediaGallery.links.map(({ msgId, url }) => (
                                <button
                                  key={`${msgId}-${url}`}
                                  type="button"
                                  onClick={() => jumpToMessage(msgId)}
                                  className="w-full block truncate p-2 rounded-md bg-[#FAF9F6] hover:bg-[#FFF8D6] border border-[#F1F1EE] text-left text-[#0369A1]"
                                >
                                  {url}
                                </button>
                              ))}
                            </div>
                          )}
                          {activeMediaGallery.polls.length > 0 && (
                            <div className="space-y-1.5">
                              <p className="text-[10px] font-semibold uppercase tracking-wider text-[#687080]">
                                Polls ({activeMediaGallery.polls.length})
                              </p>
                              {activeMediaGallery.polls.map((p) => (
                                <button
                                  key={p.msgId}
                                  type="button"
                                  onClick={() => jumpToMessage(p.msgId)}
                                  className="w-full truncate p-2 rounded-md bg-[#FAF9F6] hover:bg-[#FFF8D6] border border-[#F1F1EE] text-left font-medium"
                                >
                                  {p.question}
                                </button>
                              ))}
                            </div>
                          )}
                          {activeMediaGallery.sharedLeads.length > 0 && (
                            <div className="space-y-1.5">
                              <p className="text-[10px] font-semibold uppercase tracking-wider text-[#687080]">
                                Linked Leads ({activeMediaGallery.sharedLeads.length})
                              </p>
                              {activeMediaGallery.sharedLeads.map(({ msgId, lead }) => (
                                <button
                                  key={`${msgId}-${lead.id}`}
                                  type="button"
                                  onClick={() => onOpenLead(lead.id)}
                                  className="w-full truncate p-2 rounded-md bg-[#FAF9F6] hover:bg-[#FFF8D6] border border-[#F1F1EE] text-left font-medium"
                                >
                                  {lead.company} — {lead.title}
                                </button>
                              ))}
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  )}

                  {infoTab === 'starred' && (
                    <div className="space-y-2">
                      {activeStarredMessages.length === 0 ? (
                        <p className="text-xs text-[#8C8C8C] text-center py-6">
                          No starred messages in this conversation.
                        </p>
                      ) : (
                        activeStarredMessages.map((msg) => (
                          <button
                            key={msg.id}
                            type="button"
                            onClick={() => jumpToMessage(msg.id)}
                            className="w-full text-left p-2.5 rounded-lg bg-[#FFFDF0] border border-[#F2D35B]/70 hover:border-[#0A0A0A] space-y-0.5"
                          >
                            <p className="text-[10px] font-bold text-[#8A6D00]">{msg.authorName}</p>
                            <p className="text-xs text-[#0A0A0A] line-clamp-2">{getPreviewText(msg)}</p>
                          </button>
                        ))
                      )}
                    </div>
                  )}
                </div>
              </aside>
              </>
            )}
          </div>
          </>
          )}
        </section>
      </div>

      {/* Modals */}
      {showPollModal && (
        <CreatePollModal
          onClose={() => setShowPollModal(false)}
          onSubmit={async (poll) => {
            await dispatchRichMessage({
              target: activeChat,
              text: `Poll: ${poll.question}`,
              messageType: 'poll',
              poll,
            });
          }}
        />
      )}
      {showAttachmentModal && (
        <AttachmentModal
          onClose={() => setShowAttachmentModal(false)}
          onSubmit={async (attachment, caption) => {
            await dispatchRichMessage({
              target: activeChat,
              text: caption,
              messageType: 'attachment',
              attachment,
            });
          }}
        />
      )}
      {showContactModal && (
        <ShareContactModal
          members={activeTeamMembers}
          onClose={() => setShowContactModal(false)}
          onSubmit={async (contact) => {
            await dispatchRichMessage({
              target: activeChat,
              text: `Shared contact: ${contact.name}${contact.role ? ` (${contact.role})` : ''}`,
              messageType: 'contact',
              contact,
            });
          }}
        />
      )}
      {showLocationModal && (
        <ShareLocationModal
          onClose={() => setShowLocationModal(false)}
          onSubmit={async (location) => {
            await dispatchRichMessage({
              target: activeChat,
              text: `Location: ${location.label}${location.address ? ` — ${location.address}` : ''}`,
              messageType: 'location',
              location,
            });
          }}
        />
      )}
      {forwardMsg && (
        <ForwardMessageModal
          peers={allDirectPeers}
          onClose={() => setForwardMsg(null)}
          onForwardToChannel={async (channel) => {
            await dispatchRichMessage({
              target: { kind: 'channel', channel },
              text: forwardMsg.body,
              messageType: forwardMsg.messageType,
              forwarded: true,
              attachment: forwardMsg.attachment,
              contact: forwardMsg.contact,
              location: forwardMsg.location,
              poll: forwardMsg.poll
                ? {
                    question: forwardMsg.poll.question,
                    allowMultiple: forwardMsg.poll.allowMultiple,
                    options: forwardMsg.poll.options,
                  }
                : undefined,
            });
            openChatKey(`ch:${channel}`);
          }}
          onForwardToPeer={async (peerUid) => {
            await dispatchRichMessage({
              target: { kind: 'dm', peerUid },
              text: forwardMsg.body,
              messageType: forwardMsg.messageType,
              forwarded: true,
              attachment: forwardMsg.attachment,
              contact: forwardMsg.contact,
              location: forwardMsg.location,
              poll: forwardMsg.poll
                ? {
                    question: forwardMsg.poll.question,
                    allowMultiple: forwardMsg.poll.allowMultiple,
                    options: forwardMsg.poll.options,
                  }
                : undefined,
            });
            openChatKey(`dm:${peerUid}`);
          }}
        />
      )}
      {infoMsg && (
        <MessageInfoModal
          authorName={infoMsg.authorName}
          body={getPreviewText(infoMsg)}
          createdAtLabel={formatFullDateTime(infoMsg.createdAt)}
          editedAtMs={infoMsg.editedAtMs}
          isDm={infoMsg.isDm}
          readByRecipient={infoMsg.readByRecipient}
          readAtMs={infoMsg.readAtMs}
          reactions={infoMsg.reactions}
          currentUserUid={currentUserUid}
          resolveUserName={resolveUserName}
          onClose={() => setInfoMsg(null)}
        />
      )}
    </div>
  );
}
