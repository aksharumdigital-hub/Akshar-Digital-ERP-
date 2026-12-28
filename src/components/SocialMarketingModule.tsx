import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertCircle,
  BarChart3,
  Calendar,
  CheckCircle2,
  Copy,
  ExternalLink,
  Link2,
  Loader2,
  Megaphone,
  MessageCircle,
  Plus,
  RefreshCw,
  Send,
  Share2,
  Sparkles,
  Trash2,
  Unlink,
  UserPlus,
} from 'lucide-react';
import { auth } from '../lib/firebase';
import {
  buildUtmUrl,
  computeSocialMetrics,
  type SocialDeliveryEntry,
  type SocialPlatform,
  type SocialPost,
  type SocialPostStatus,
} from '../lib/odooSuite';
import {
  SOCIAL_PLATFORM_MAP,
  SOCIAL_PLATFORMS,
  aggregateAccountInsights,
  isTrustedOAuthOrigin,
  parseScheduledTimestampMs,
  summarizeDeliveryResults,
  type PlatformDeliveryResult,
  type SocialAccountInsightDTO,
  type SocialPlatformStatusDTO,
} from '../lib/socialPlatforms';
import { loadWorkspaceSetting, saveWorkspaceSetting } from '../lib/workspaceSettings';

interface SocialMarketingModuleProps {
  currentUserName: string;
  currentUserUid: string;
  onCreateLeadFromSocial: (params: {
    title: string;
    company: string;
    source: string;
    notes: string;
  }) => Promise<void>;
}

function safeExternalUrl(raw?: string): string | null {
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? parsed.toString() : null;
  } catch {
    return null;
  }
}

async function getBearerHeaders(): Promise<Record<string, string>> {
  const token = auth.currentUser ? await auth.currentUser.getIdToken() : '';
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

export function SocialMarketingModule({
  currentUserName,
  currentUserUid,
  onCreateLeadFromSocial,
}: SocialMarketingModuleProps) {
  const postsStorageKey = `akshar_social_posts_v1_${currentUserUid || 'workspace'}`;

  const [tab, setTab] = useState<'posts' | 'calendar' | 'insights' | 'campaigns' | 'accounts'>('posts');
  const [posts, setPosts] = useState<SocialPost[]>([]);
  const postsRef = useRef<SocialPost[]>([]);
  postsRef.current = posts;
  const postsLoadedRef = useRef(false);

  // Live server-backed OAuth connection statuses & insights
  const [platformStatuses, setPlatformStatuses] = useState<SocialPlatformStatusDTO[]>(() =>
    SOCIAL_PLATFORMS.map((p) => ({
      id: p.id,
      label: p.label,
      providerName: p.label,
      developerUrl: p.developerUrl,
      requiredEnvVars: p.requiredEnvVars,
      supportsDirectPublish: p.supportsDirectPublish,
      requiresMediaForPublish: p.requiresMedia,
      mediaHint: p.mediaHint,
      supportsInsights: true,
      configured: false,
      connected: false,
      handle: '',
      displayName: p.label,
      profileUrl: '',
      connectedAt: null,
    }))
  );
  const [insights, setInsights] = useState<SocialAccountInsightDTO[]>([]);
  const [loadingPlatforms, setLoadingPlatforms] = useState(false);
  const [refreshingInsights, setRefreshingInsights] = useState(false);
  const [connectingPlatform, setConnectingPlatform] = useState<SocialPlatform | null>(null);
  const [publishingPostId, setPublishingPostId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [callbackCopied, setCallbackCopied] = useState(false);
  const popupRef = useRef<Window | null>(null);
  const popupPollRef = useRef<number | null>(null);

  // Composer state
  const [composerOpen, setComposerOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [campaign, setCampaign] = useState('Brand Growth');
  const [content, setContent] = useState('');
  const [platforms, setPlatforms] = useState<SocialPlatform[]>(['instagram', 'facebook', 'linkedin']);
  const [status, setStatus] = useState<SocialPostStatus>('scheduled');
  const [scheduledDate, setScheduledDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [scheduledTime, setScheduledTime] = useState('10:30');
  const [baseUrl, setBaseUrl] = useState('');
  const [mediaUrl, setMediaUrl] = useState('');
  const [autoPublish, setAutoPublish] = useState(true);
  const [utmCopied, setUtmCopied] = useState(false);
  const [statusFilter, setStatusFilter] = useState<'all' | SocialPostStatus>('all');
  const [convertingId, setConvertingId] = useState<string | null>(null);

  const callbackUrl = useMemo(
    () => (typeof window !== 'undefined' ? `${window.location.origin}/auth/callback` : '/auth/callback'),
    []
  );

  // Load Firestore-synced posts
  useEffect(() => {
    let active = true;
    void loadWorkspaceSetting<SocialPost[]>('social_posts', [], {
      legacyLocalStorageKey: postsStorageKey,
      currentUserUid,
    }).then((loaded) => {
      if (!active) return;
      const normalized = Array.isArray(loaded) ? loaded : [];
      postsRef.current = normalized;
      setPosts(normalized);
      postsLoadedRef.current = true;
    });
    return () => {
      active = false;
    };
  }, [currentUserUid, postsStorageKey]);

  const persistPosts = useCallback(
    (next: SocialPost[]) => {
      postsRef.current = next;
      setPosts(next);
      if (!postsLoadedRef.current || !currentUserUid) return;
      void saveWorkspaceSetting('social_posts', next, currentUserUid).catch(() => {});
    },
    [currentUserUid]
  );

  const fetchPlatformStatuses = useCallback(async () => {
    if (!auth.currentUser) return;
    setLoadingPlatforms(true);
    try {
      const headers = await getBearerHeaders();
      const resp = await fetch('/api/social/platforms', {
        headers,
        credentials: 'include',
      });
      if (!resp.ok) return;
      const data = (await resp.json()) as {
        platforms?: SocialPlatformStatusDTO[];
        insights?: SocialAccountInsightDTO[];
      };
      if (Array.isArray(data.platforms)) setPlatformStatuses(data.platforms);
      if (Array.isArray(data.insights)) setInsights(data.insights);
    } catch {
      // Keep UI responsive offline
    } finally {
      setLoadingPlatforms(false);
    }
  }, []);

  useEffect(() => {
    void fetchPlatformStatuses();
  }, [fetchPlatformStatuses, currentUserUid]);

  // Listen for OAuth popup completion messages (strict exact origin validation)
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (!isTrustedOAuthOrigin(event.origin)) return;
      if (popupRef.current && event.source && event.source !== popupRef.current) return;
      const data = event.data as { type?: string; platform?: SocialPlatform; error?: string } | null;
      if (!data?.type) return;

      if (data.type === 'OAUTH_AUTH_SUCCESS') {
        setConnectingPlatform(null);
        setFeedback({
          kind: 'ok',
          text: `${data.platform ? SOCIAL_PLATFORM_MAP[data.platform]?.label || data.platform : 'Account'} connected successfully.`,
        });
        void fetchPlatformStatuses();
      } else if (data.type === 'OAUTH_AUTH_ERROR') {
        setConnectingPlatform(null);
        setFeedback({
          kind: 'err',
          text: data.error || 'Could not connect the social account.',
        });
      }
    };
    window.addEventListener('message', onMessage);
    return () => {
      window.removeEventListener('message', onMessage);
      if (popupPollRef.current !== null) window.clearInterval(popupPollRef.current);
    };
  }, [fetchPlatformStatuses]);

  const connectedPlatforms = useMemo(
    () => platformStatuses.filter((p) => p.connected),
    [platformStatuses]
  );

  const handleConnectPlatform = async (platform: SocialPlatform) => {
    setFeedback(null);
    setConnectingPlatform(platform);
    // Open popup synchronously on click gesture if possible; fetch URL first cleanly.
    try {
      const headers = await getBearerHeaders();
      const resp = await fetch(`/api/social/auth/url?platform=${encodeURIComponent(platform)}`, {
        headers,
        credentials: 'include',
      });
      const data = (await resp.json()) as { url?: string; error?: string };
      if (!resp.ok || !data.url) {
        setConnectingPlatform(null);
        setFeedback({
          kind: 'err',
          text: data.error || `Set up ${SOCIAL_PLATFORM_MAP[platform].label} credentials in Settings > Secrets first.`,
        });
        return;
      }
      const popup = window.open(data.url, 'akshar_social_oauth', 'width=620,height=720');
      if (!popup) {
        setConnectingPlatform(null);
        setFeedback({ kind: 'err', text: 'Popup was blocked by your browser. Allow popups for this site and try again.' });
        return;
      }
      popupRef.current = popup;
      if (popupPollRef.current !== null) window.clearInterval(popupPollRef.current);
      popupPollRef.current = window.setInterval(() => {
        if (popup.closed) {
          if (popupPollRef.current !== null) window.clearInterval(popupPollRef.current);
          popupPollRef.current = null;
          setConnectingPlatform(null);
          void fetchPlatformStatuses();
        }
      }, 600);
    } catch {
      setConnectingPlatform(null);
      setFeedback({ kind: 'err', text: 'Could not start OAuth connection right now.' });
    }
  };

  const handleDisconnectPlatform = async (platform: SocialPlatform) => {
    setFeedback(null);
    try {
      const headers = await getBearerHeaders();
      const resp = await fetch('/api/social/disconnect', {
        method: 'POST',
        headers,
        credentials: 'include',
        body: JSON.stringify({ platform }),
      });
      if (!resp.ok) {
        setFeedback({ kind: 'err', text: 'Could not disconnect account.' });
        return;
      }
      setFeedback({ kind: 'ok', text: `Disconnected ${SOCIAL_PLATFORM_MAP[platform].label}.` });
      void fetchPlatformStatuses();
    } catch {
      setFeedback({ kind: 'err', text: 'Network error disconnecting account.' });
    }
  };

  const handleRefreshInsights = async () => {
    setFeedback(null);
    setRefreshingInsights(true);
    try {
      const headers = await getBearerHeaders();
      const resp = await fetch('/api/social/insights', {
        method: 'POST',
        headers,
        credentials: 'include',
      });
      const data = (await resp.json()) as { insights?: SocialAccountInsightDTO[]; error?: string };
      if (!resp.ok || !Array.isArray(data.insights)) {
        setFeedback({ kind: 'err', text: data.error || 'Could not refresh live insights.' });
        return;
      }
      setInsights(data.insights);
      setFeedback({ kind: 'ok', text: 'Live account insights updated.' });
    } catch {
      setFeedback({ kind: 'err', text: 'Network error refreshing insights.' });
    } finally {
      setRefreshingInsights(false);
    }
  };

  const publishPostNow = useCallback(
    async (post: SocialPost, targetPlatforms?: SocialPlatform[]) => {
      const targets = targetPlatforms && targetPlatforms.length > 0 ? targetPlatforms : post.platforms;
      setPublishingPostId(post.id);
      setFeedback(null);
      try {
        const headers = await getBearerHeaders();
        const resp = await fetch('/api/social/publish', {
          method: 'POST',
          headers,
          credentials: 'include',
          body: JSON.stringify({
            postId: post.id,
            title: post.title,
            content: post.content,
            ctaUrl: post.ctaUrl || '',
            mediaUrl: post.mediaUrl || '',
            platforms: targets,
          }),
        });
        const data = (await resp.json()) as { results?: PlatformDeliveryResult[]; error?: string };
        if (!resp.ok || !Array.isArray(data.results)) {
          setFeedback({ kind: 'err', text: data.error || 'Failed to publish post.' });
          return;
        }
        const summary = summarizeDeliveryResults(data.results);
        const latestList = postsRef.current;
        const latestPost = latestList.find((p) => p.id === post.id) || post;
        const mergedResults: SocialDeliveryEntry[] = [...(latestPost.deliveryResults || [])];
        for (const r of data.results) {
          const idx = mergedResults.findIndex((m) => m.platform === r.platform);
          if (idx >= 0) mergedResults[idx] = r;
          else mergedResults.push(r);
        }
        const nextStatus: SocialPostStatus = summary.published > 0 ? 'published' : latestPost.status;
        persistPosts(
          latestList.map((p) =>
            p.id === post.id
              ? { ...p, status: nextStatus, autoPublishAttempted: true, deliveryResults: mergedResults }
              : p
          )
        );
        if (summary.published > 0) {
          setFeedback({
            kind: 'ok',
            text: `Posted to ${summary.published}/${targets.length} platform(s).${summary.failed + summary.requiresMedia + summary.notConnected > 0 ? ' Check individual badges below for details.' : ''}`,
          });
        } else {
          setFeedback({
            kind: 'err',
            text: 'No connected platforms accepted this post yet. Connect accounts or check media requirements.',
          });
        }
      } catch {
        setFeedback({ kind: 'err', text: 'Network error while publishing post.' });
      } finally {
        setPublishingPostId(null);
      }
    },
    [persistPosts]
  );

  // Sync due scheduled posts while app is open (idempotent guard prevents double-posts)
  useEffect(() => {
    if (connectedPlatforms.length === 0) return;
    const timer = window.setInterval(() => {
      const now = Date.now();
      const due = posts.find(
        (p) =>
          p.status === 'scheduled' &&
          p.autoPublish !== false &&
          !p.autoPublishAttempted &&
          (() => {
            const ms = parseScheduledTimestampMs(p.scheduledDate, p.scheduledTime);
            return ms !== null && ms <= now;
          })()
      );
      if (due && !publishingPostId) {
        void publishPostNow(due);
      }
    }, 30_000);
    return () => window.clearInterval(timer);
  }, [posts, connectedPlatforms.length, publishingPostId, publishPostNow]);

  const metrics = useMemo(() => computeSocialMetrics(posts), [posts]);
  const insightTotals = useMemo(() => aggregateAccountInsights(insights), [insights]);

  const generatedUtm = useMemo(
    () =>
      buildUtmUrl({
        baseUrl,
        source: platforms[0] || 'social',
        medium: 'social',
        campaign: campaign || 'organic',
      }),
    [baseUrl, platforms, campaign]
  );

  const filteredPosts = useMemo(
    () =>
      posts
        .filter((p) => (statusFilter === 'all' ? true : p.status === statusFilter))
        .sort((a, b) => b.createdAt - a.createdAt),
    [posts, statusFilter]
  );

  const platformChartData = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of posts) {
      for (const pl of p.platforms) {
        const meta = SOCIAL_PLATFORM_MAP[pl];
        if (!meta) continue;
        counts.set(meta.label, (counts.get(meta.label) || 0) + 1);
      }
    }
    return Array.from(counts.entries()).map(([platform, count]) => ({ platform, count }));
  }, [posts]);

  const insightsChartData = useMemo(
    () =>
      insights
        .filter((i) => i.connected)
        .map((i) => ({
          platform: SOCIAL_PLATFORM_MAP[i.platform]?.shortLabel || i.platform,
          followers: i.followers ?? 0,
          reach: (i.reach ?? 0) + (i.views ?? 0),
          engagements: i.engagements ?? 0,
        })),
    [insights]
  );

  const togglePlatform = (pl: SocialPlatform) => {
    setPlatforms((prev) =>
      prev.includes(pl) ? (prev.length > 1 ? prev.filter((x) => x !== pl) : prev) : [...prev, pl]
    );
  };

  const selectAllConnected = () => {
    if (connectedPlatforms.length === 0) {
      setPlatforms(SOCIAL_PLATFORMS.map((p) => p.id));
    } else {
      setPlatforms(connectedPlatforms.map((p) => p.id));
    }
  };

  const handleCreatePost = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) return;
    const postId = `sp_${Date.now()}`;
    const next: SocialPost = {
      id: postId,
      campaign: campaign.trim() || 'General',
      title: title.trim(),
      content: content.trim(),
      platforms,
      status,
      scheduledDate,
      scheduledTime,
      ctaUrl: generatedUtm || baseUrl.trim(),
      mediaUrl: mediaUrl.trim(),
      autoPublish: status === 'scheduled' ? autoPublish : false,
      autoPublishAttempted: false,
      deliveryResults: [],
      utmSource: platforms[0] || 'social',
      utmMedium: 'social',
      utmCampaign: campaign.trim().toLowerCase().replace(/\s+/g, '_'),
      likes: 0,
      comments: 0,
      shares: 0,
      clicks: 0,
      leadsGenerated: 0,
      authorName: currentUserName,
      createdAt: Date.now(),
    };
    persistPosts([next, ...posts]);

    // Queue on server-side scheduler when scheduled with auto-publish
    if (status === 'scheduled' && autoPublish) {
      const scheduledForMs = parseScheduledTimestampMs(scheduledDate, scheduledTime);
      if (scheduledForMs) {
        try {
          const headers = await getBearerHeaders();
          await fetch('/api/social/schedule', {
            method: 'POST',
            headers,
            credentials: 'include',
            body: JSON.stringify({
              postId,
              title: next.title,
              content: next.content,
              ctaUrl: next.ctaUrl,
              mediaUrl: next.mediaUrl || '',
              platforms: next.platforms,
              scheduledForMs,
            }),
          });
          setFeedback({
            kind: 'ok',
            text: `Scheduled "${next.title}" for auto-posting to ${next.platforms.length} platform(s).`,
          });
        } catch {
          setFeedback({ kind: 'ok', text: 'Post saved to calendar.' });
        }
      }
    }

    setTitle('');
    setContent('');
    setBaseUrl('');
    setMediaUrl('');
    setComposerOpen(false);
  };

  const updatePostStatus = (id: string, nextStatus: SocialPostStatus) => {
    persistPosts(posts.map((p) => (p.id === id ? { ...p, status: nextStatus } : p)));
    if (nextStatus !== 'scheduled') {
      void getBearerHeaders()
        .then((headers) =>
          fetch(`/api/social/schedule/${encodeURIComponent(id)}`, {
            method: 'DELETE',
            headers,
            credentials: 'include',
          })
        )
        .catch(() => {});
    }
  };

  const bumpMetric = (id: string, field: 'likes' | 'comments' | 'shares' | 'clicks') => {
    persistPosts(posts.map((p) => (p.id === id ? { ...p, [field]: (p[field] || 0) + 1 } : p)));
  };

  const handleConvertToLead = async (post: SocialPost) => {
    setConvertingId(post.id);
    try {
      await onCreateLeadFromSocial({
        title: `Social Lead: ${post.title}`.slice(0, 120),
        company: post.campaign || 'Social Inquiry',
        source: `Social (${post.platforms.map((p) => SOCIAL_PLATFORM_MAP[p]?.label || p).join(', ')})`,
        notes: `Converted from social post "${post.title}" (${post.ctaUrl || 'organic'}).`,
      });
      persistPosts(
        posts.map((p) =>
          p.id === post.id ? { ...p, leadsGenerated: (p.leadsGenerated || 0) + 1 } : p
        )
      );
    } finally {
      setConvertingId(null);
    }
  };

  const copyText = async (value: string, setFlag: (v: boolean) => void) => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setFlag(true);
      setTimeout(() => setFlag(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-mono uppercase tracking-wider text-[#687080]">
            Social Marketing · 8 Platforms, Auto-Publishing &amp; Live Insights
          </p>
          <h1 className="mt-1 font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#0A0A0A]">
            Socials
          </h1>
          <p className="mt-1 text-sm text-[#687080]">
            Connect Instagram, Facebook, LinkedIn, X, YouTube, TikTok, Pinterest, and Threads to auto-publish scheduled posts and track real account insights.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setTab('accounts')}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-white border border-[#D4D4CF] text-[#0A0A0A] hover:border-[#0A0A0A] rounded-md transition-colors"
          >
            <Share2 className="w-3.5 h-3.5" />
            {connectedPlatforms.length}/8 Connected
          </button>
          <button
            type="button"
            onClick={() => setComposerOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#FECD04] text-[#0A0A0A] hover:bg-[#E5B800] rounded-md transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            New Social Post
          </button>
        </div>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl border text-xs font-medium ${
            feedback.kind === 'ok'
              ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#15803D]'
              : 'bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C]'
          }`}
        >
          <span className="inline-flex items-center gap-2">
            {feedback.kind === 'ok' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
            {feedback.text}
          </span>
          <button type="button" onClick={() => setFeedback(null)} className="text-[11px] font-semibold underline">
            Dismiss
          </button>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white border border-[#E5E5E2] rounded-xl p-4">
          <p className="text-[11px] font-medium text-[#687080] uppercase tracking-wider">Connected</p>
          <p className="mt-1 font-display text-2xl font-semibold text-[#0A0A0A] tabular-nums">
            {connectedPlatforms.length} / {SOCIAL_PLATFORMS.length}
          </p>
          <p className="text-xs text-[#687080] mt-0.5">Live OAuth accounts</p>
        </div>
        <div className="bg-white border border-[#E5E5E2] rounded-xl p-4">
          <p className="text-[11px] font-medium text-[#687080] uppercase tracking-wider">Total Followers</p>
          <p className="mt-1 font-display text-2xl font-semibold text-[#15803D] tabular-nums">
            {insightTotals.connectedCount > 0 ? insightTotals.totalFollowers.toLocaleString() : '—'}
          </p>
          <p className="text-xs text-[#687080] mt-0.5">Across connected accounts</p>
        </div>
        <div className="bg-white border border-[#E5E5E2] rounded-xl p-4">
          <p className="text-[11px] font-medium text-[#687080] uppercase tracking-wider">Scheduled Posts</p>
          <p className="mt-1 font-display text-2xl font-semibold text-[#0A0A0A] tabular-nums">
            {metrics.scheduledCount}
          </p>
          <p className="text-xs text-[#687080] mt-0.5">{metrics.publishedCount} published</p>
        </div>
        <div className="bg-white border border-[#E5E5E2] rounded-xl p-4">
          <p className="text-[11px] font-medium text-[#687080] uppercase tracking-wider">CRM Leads</p>
          <p className="mt-1 font-display text-2xl font-semibold text-[#0369A1] tabular-nums">
            {metrics.totalLeads}
          </p>
          <p className="text-xs text-[#687080] mt-0.5">Converted from social</p>
        </div>
      </div>

      {/* Composer */}
      {composerOpen && (
        <form onSubmit={(e) => void handleCreatePost(e)} className="bg-white border border-[#E5E5E2] rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#0A0A0A] flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#B45309]" />
              Compose Multi-Platform Post
            </h2>
            <button
              type="button"
              onClick={() => setComposerOpen(false)}
              className="text-xs text-[#687080] hover:text-[#0A0A0A]"
            >
              Close
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-[#525866] mb-1">Post Title</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Q1 Brand Film Launch Reel"
                className="w-full px-3 py-2 text-xs border border-[#D0D5DD] rounded-md"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#525866] mb-1">Campaign</label>
              <input
                type="text"
                value={campaign}
                onChange={(e) => setCampaign(e.target.value)}
                placeholder="e.g. Diwali Launch"
                className="w-full px-3 py-2 text-xs border border-[#D0D5DD] rounded-md"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-[11px] font-semibold text-[#525866]">Platforms</label>
              <button
                type="button"
                onClick={selectAllConnected}
                className="text-[11px] font-semibold text-[#0369A1] hover:underline"
              >
                {connectedPlatforms.length > 0 ? 'Select all connected' : 'Select all 8 platforms'}
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {SOCIAL_PLATFORMS.map((pl) => {
                const active = platforms.includes(pl.id);
                const live = platformStatuses.find((s) => s.id === pl.id)?.connected;
                return (
                  <button
                    key={pl.id}
                    type="button"
                    onClick={() => togglePlatform(pl.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md border transition-colors ${
                      active
                        ? `${pl.bg} ${pl.color} border-current`
                        : 'bg-white border-[#D0D5DD] text-[#687080]'
                    }`}
                  >
                    <span className={`w-1.5 h-1.5 rounded-full ${live ? 'bg-[#15803D]' : 'bg-[#D0D5DD]'}`} />
                    {pl.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-[#525866] mb-1">Caption / Copy</label>
            <textarea
              rows={3}
              required
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Write your social caption, hashtags, and call-to-action..."
              className="w-full px-3 py-2 text-xs border border-[#D0D5DD] rounded-md"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-[#525866] mb-1">
                Public Image / Video URL (for Instagram, Pinterest, TikTok)
              </label>
              <input
                type="url"
                value={mediaUrl}
                onChange={(e) => setMediaUrl(e.target.value)}
                placeholder="https://cdn.example.com/campaign-banner.jpg"
                className="w-full px-3 py-2 text-xs border border-[#D0D5DD] rounded-md"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#525866] mb-1">CTA URL (auto UTM)</label>
              <input
                type="text"
                value={baseUrl}
                onChange={(e) => setBaseUrl(e.target.value)}
                placeholder="https://akshargroup.in/contact"
                className="w-full px-3 py-2 text-xs border border-[#D0D5DD] rounded-md"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
            <div>
              <label className="block text-[11px] font-semibold text-[#525866] mb-1">Schedule Date</label>
              <input
                type="date"
                value={scheduledDate}
                onChange={(e) => setScheduledDate(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-[#D0D5DD] rounded-md"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#525866] mb-1">Time</label>
              <input
                type="time"
                value={scheduledTime}
                onChange={(e) => setScheduledTime(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-[#D0D5DD] rounded-md"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#525866] mb-1">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as SocialPostStatus)}
                className="w-full px-3 py-2 text-xs border border-[#D0D5DD] rounded-md bg-white"
              >
                <option value="draft">Draft</option>
                <option value="scheduled">Scheduled</option>
                <option value="published">Published</option>
              </select>
            </div>
            <label className="flex items-center gap-2 text-xs text-[#0A0A0A] pb-2 cursor-pointer">
              <input
                type="checkbox"
                checked={autoPublish}
                onChange={(e) => setAutoPublish(e.target.checked)}
                disabled={status !== 'scheduled'}
                className="rounded border-[#D0D5DD]"
              />
              Auto-post to all connected
            </label>
          </div>

          {generatedUtm && (
            <div className="flex items-center justify-between gap-2 rounded-md bg-[#F7F7F5] border border-[#E5E5E2] px-3 py-2 text-[11px]">
              <span className="font-mono text-[#525866] truncate">{generatedUtm}</span>
              <button
                type="button"
                onClick={() => void copyText(generatedUtm, setUtmCopied)}
                className="inline-flex items-center gap-1 shrink-0 font-semibold text-[#0A0A0A] hover:underline"
              >
                <Copy className="w-3 h-3" />
                {utmCopied ? 'Copied!' : 'Copy UTM'}
              </button>
            </div>
          )}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setComposerOpen(false)}
              className="px-3 py-2 text-xs border border-[#D0D5DD] rounded-md hover:bg-[#F7F7F5]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold bg-[#0A0A0A] text-white rounded-md hover:bg-[#222222]"
            >
              {status === 'scheduled' && autoPublish ? 'Schedule & Auto-Post' : 'Save Post'}
            </button>
          </div>
        </form>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap rounded-lg bg-[#EFEFEA] p-1">
          {[
            { id: 'posts', label: 'Feed & Queue', icon: Megaphone },
            { id: 'calendar', label: 'Calendar', icon: Calendar },
            { id: 'insights', label: 'Insights', icon: BarChart3 },
            { id: 'campaigns', label: 'Campaigns & UTM', icon: Link2 },
            { id: 'accounts', label: 'Accounts (8)', icon: Share2 },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id as typeof tab)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                tab === item.id ? 'bg-white text-[#0A0A0A] shadow-xs' : 'text-[#525866] hover:text-[#0A0A0A]'
              }`}
            >
              <item.icon className="w-3.5 h-3.5" />
              {item.label}
            </button>
          ))}
        </div>

        {tab === 'posts' && (
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | SocialPostStatus)}
            className="text-xs px-3 py-1.5 bg-white border border-[#D0D5DD] rounded-md"
          >
            <option value="all">All Statuses</option>
            <option value="draft">Draft</option>
            <option value="scheduled">Scheduled</option>
            <option value="published">Published</option>
          </select>
        )}

        {tab === 'insights' && (
          <button
            type="button"
            disabled={refreshingInsights || connectedPlatforms.length === 0}
            onClick={() => void handleRefreshInsights()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#0A0A0A] text-[#FECD04] rounded-md disabled:opacity-50"
          >
            {refreshingInsights ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
            Refresh Live Insights
          </button>
        )}
      </div>

      {/* Feed & Queue */}
      {tab === 'posts' && (
        <div className="space-y-3">
          {filteredPosts.length === 0 ? (
            <div className="bg-white border border-[#E5E5E2] rounded-xl p-10 text-center">
              <Megaphone className="w-8 h-8 text-[#9CA3AF] mx-auto mb-2" />
              <p className="text-sm font-semibold text-[#0A0A0A]">No social posts yet</p>
              <p className="text-xs text-[#687080] mt-1">
                Connect your accounts and schedule a post to auto-publish across every selected platform.
              </p>
            </div>
          ) : (
            filteredPosts.map((post) => {
              const isPublishing = publishingPostId === post.id;
              return (
                <div key={post.id} className="bg-white border border-[#E5E5E2] rounded-xl p-4 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-semibold text-[#0A0A0A]">{post.title}</h3>
                        <span className="px-2 py-0.5 rounded bg-[#F7F7F5] text-[10px] font-semibold uppercase text-[#525866]">
                          {post.campaign}
                        </span>
                        {post.autoPublish && post.status === 'scheduled' && (
                          <span className="px-2 py-0.5 rounded bg-[#DCFCE7] text-[#15803D] text-[10px] font-semibold">
                            Auto-post ON
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                        {post.platforms.map((pl) => {
                          const meta = SOCIAL_PLATFORM_MAP[pl];
                          return (
                            <span
                              key={pl}
                              className={`px-2 py-0.5 rounded text-[10px] font-semibold ${meta?.bg || 'bg-[#F4F4F5]'} ${meta?.color || 'text-[#18181B]'}`}
                            >
                              {meta?.label || pl}
                            </span>
                          );
                        })}
                        <span className="text-[11px] text-[#687080] ml-1">
                          {post.scheduledDate} · {post.scheduledTime}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={isPublishing}
                        onClick={() => void publishPostNow(post)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#FECD04] text-[#0A0A0A] text-[11px] font-semibold hover:bg-[#E5B800] disabled:opacity-50"
                      >
                        {isPublishing ? <Loader2 className="w-3 h-3 animate-spin" /> : <Send className="w-3 h-3" />}
                        {isPublishing ? 'Posting...' : 'Publish Now'}
                      </button>
                      <select
                        value={post.status}
                        onChange={(e) => updatePostStatus(post.id, e.target.value as SocialPostStatus)}
                        className="text-[11px] font-semibold px-2 py-1 rounded border border-[#D0D5DD] bg-white"
                      >
                        <option value="draft">Draft</option>
                        <option value="scheduled">Scheduled</option>
                        <option value="published">Published</option>
                        <option value="archived">Archived</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => persistPosts(posts.filter((p) => p.id !== post.id))}
                        className="p-1.5 text-[#9CA3AF] hover:text-[#DC2626] rounded"
                        aria-label="Delete post"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <p className="text-xs text-[#3F3F46] whitespace-pre-wrap">{post.content}</p>

                  {/* Per-Platform Delivery Status */}
                  {post.deliveryResults && post.deliveryResults.length > 0 && (
                    <div className="flex flex-wrap gap-2 bg-[#FAF9F6] border border-[#E5E5E2] rounded-lg p-2.5">
                      {post.deliveryResults.map((res) => {
                        const meta = SOCIAL_PLATFORM_MAP[res.platform];
                        const href = safeExternalUrl(res.externalUrl);
                        return (
                          <div
                            key={res.platform}
                            title={res.error || undefined}
                            className={`inline-flex items-center gap-1.5 px-2 py-1 rounded text-[11px] font-medium border ${
                              res.status === 'published'
                                ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#15803D]'
                                : res.status === 'requires_media'
                                  ? 'bg-[#FFFBEB] border-[#FCD34D] text-[#B45309]'
                                  : 'bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C]'
                            }`}
                          >
                            <span className="font-semibold">{meta?.label || res.platform}:</span>
                            <span>
                              {res.status === 'published'
                                ? 'Published'
                                : res.status === 'requires_media'
                                  ? 'Needs media'
                                  : res.status === 'not_connected'
                                    ? 'Not connected'
                                    : 'Failed'}
                            </span>
                            {href && res.status === 'published' && (
                              <a href={href} target="_blank" rel="noopener noreferrer" aria-label="View live post">
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#F0F0EC]">
                    <div className="flex flex-wrap items-center gap-2 text-[11px]">
                      <button
                        type="button"
                        onClick={() => bumpMetric(post.id, 'likes')}
                        className="px-2 py-1 rounded bg-[#F7F7F5] hover:bg-[#EFEFEA] font-medium"
                      >
                        ♥ {post.likes}
                      </button>
                      <button
                        type="button"
                        onClick={() => bumpMetric(post.id, 'comments')}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#F7F7F5] hover:bg-[#EFEFEA] font-medium"
                      >
                        <MessageCircle className="w-3 h-3" /> {post.comments}
                      </button>
                      <button
                        type="button"
                        onClick={() => bumpMetric(post.id, 'shares')}
                        className="px-2 py-1 rounded bg-[#F7F7F5] hover:bg-[#EFEFEA] font-medium"
                      >
                        ↗ {post.shares}
                      </button>
                      <button
                        type="button"
                        onClick={() => bumpMetric(post.id, 'clicks')}
                        className="px-2 py-1 rounded bg-[#F7F7F5] hover:bg-[#EFEFEA] font-medium"
                      >
                        Clicks {post.clicks}
                      </button>
                    </div>

                    <button
                      type="button"
                      disabled={convertingId === post.id}
                      onClick={() => void handleConvertToLead(post)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-[#0A0A0A] text-white text-[11px] font-semibold hover:bg-[#222222] disabled:opacity-50"
                    >
                      <UserPlus className="w-3 h-3" />
                      {convertingId === post.id
                        ? 'Creating Lead...'
                        : `Convert to CRM Lead${post.leadsGenerated > 0 ? ` (${post.leadsGenerated})` : ''}`}
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Calendar */}
      {tab === 'calendar' && (
        <div className="bg-white border border-[#E5E5E2] rounded-xl p-4 space-y-3">
          <h2 className="text-sm font-semibold text-[#0A0A0A]">Upcoming Schedule</h2>
          {posts.length === 0 ? (
            <p className="text-xs text-[#687080] py-6 text-center">No scheduled posts yet.</p>
          ) : (
            <div className="divide-y divide-[#F0F0EC]">
              {posts
                .slice()
                .sort((a, b) => `${a.scheduledDate} ${a.scheduledTime}`.localeCompare(`${b.scheduledDate} ${b.scheduledTime}`))
                .map((p) => (
                  <div key={p.id} className="py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="font-mono text-[#525866] w-32">
                        {p.scheduledDate} {p.scheduledTime}
                      </span>
                      <span className="font-semibold text-[#0A0A0A]">{p.title}</span>
                      <span className="text-[11px] text-[#687080]">
                        → {p.platforms.map((pl) => SOCIAL_PLATFORM_MAP[pl]?.shortLabel || pl).join(', ')}
                      </span>
                    </div>
                    <span className="capitalize px-2 py-0.5 rounded bg-[#F7F7F5] text-[11px] font-semibold">
                      {p.status}
                    </span>
                  </div>
                ))}
            </div>
          )}
        </div>
      )}

      {/* Unified Live Insights Dashboard */}
      {tab === 'insights' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-white border border-[#E5E5E2] rounded-xl p-4">
              <p className="text-[11px] uppercase tracking-wider text-[#687080]">Total Followers</p>
              <p className="mt-1 font-display text-2xl font-semibold text-[#0A0A0A] tabular-nums">
                {insightTotals.connectedCount > 0 ? insightTotals.totalFollowers.toLocaleString() : '—'}
              </p>
            </div>
            <div className="bg-white border border-[#E5E5E2] rounded-xl p-4">
              <p className="text-[11px] uppercase tracking-wider text-[#687080]">Views &amp; Reach</p>
              <p className="mt-1 font-display text-2xl font-semibold text-[#0A0A0A] tabular-nums">
                {insightTotals.connectedCount > 0 ? insightTotals.totalViewsOrReach.toLocaleString() : '—'}
              </p>
            </div>
            <div className="bg-white border border-[#E5E5E2] rounded-xl p-4">
              <p className="text-[11px] uppercase tracking-wider text-[#687080]">Engagements</p>
              <p className="mt-1 font-display text-2xl font-semibold text-[#0A0A0A] tabular-nums">
                {insightTotals.connectedCount > 0 ? insightTotals.totalEngagements.toLocaleString() : '—'}
              </p>
            </div>
            <div className="bg-white border border-[#E5E5E2] rounded-xl p-4">
              <p className="text-[11px] uppercase tracking-wider text-[#687080]">Tracked Posts</p>
              <p className="mt-1 font-display text-2xl font-semibold text-[#0A0A0A] tabular-nums">
                {insightTotals.connectedCount > 0 ? insightTotals.totalPosts.toLocaleString() : '—'}
              </p>
            </div>
          </div>

          {insightsChartData.length > 0 && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="bg-white border border-[#E5E5E2] rounded-xl p-5">
                <h3 className="text-sm font-semibold text-[#0A0A0A] mb-3">Followers by Platform</h3>
                <div className="h-[220px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={insightsChartData}>
                      <XAxis dataKey="platform" tick={{ fontSize: 11 }} />
                      <YAxis tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Bar dataKey="followers" fill="#0A0A0A" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
              <div className="bg-white border border-[#E5E5E2] rounded-xl p-5">
                <h3 className="text-sm font-semibold text-[#0A0A0A] mb-3">Reach / Views &amp; Engagement</h3>
                <div className="h-[220px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={insightsChartData}>
                      <XAxis dataKey="platform" tick={{ fontSize: 11 }} />
                      <YAxis tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Bar dataKey="reach" name="Reach / Views" fill="#FECD04" radius={[6, 6, 0, 0]} />
                      <Bar dataKey="engagements" name="Engagements" fill="#15803D" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
            {SOCIAL_PLATFORMS.map((pl) => {
              const ins = insights.find((i) => i.platform === pl.id);
              const statusDto = platformStatuses.find((s) => s.id === pl.id);
              const isConn = Boolean(statusDto?.connected);
              return (
                <div key={pl.id} className="bg-white border border-[#E5E5E2] rounded-xl p-4 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className={`px-2 py-0.5 rounded text-[10px] font-semibold ${pl.bg} ${pl.color}`}>
                      {pl.label}
                    </span>
                    <span
                      className={`text-[10px] font-semibold ${
                        isConn ? 'text-[#15803D]' : 'text-[#687080]'
                      }`}
                    >
                      {isConn ? 'Live' : 'Disconnected'}
                    </span>
                  </div>
                  {isConn ? (
                    <div className="space-y-1 text-xs">
                      <p className="font-semibold text-[#0A0A0A] truncate">
                        {statusDto?.handle || statusDto?.displayName}
                      </p>
                      <div className="grid grid-cols-2 gap-1.5 pt-1 text-[11px] font-mono tabular-nums">
                        <div className="bg-[#FAF9F6] rounded p-1.5">
                          <span className="text-[#687080] block">Followers</span>
                          <strong>{ins?.followers !== null && ins?.followers !== undefined ? ins.followers.toLocaleString() : '—'}</strong>
                        </div>
                        <div className="bg-[#FAF9F6] rounded p-1.5">
                          <span className="text-[#687080] block">Posts</span>
                          <strong>{ins?.postsCount !== null && ins?.postsCount !== undefined ? ins.postsCount.toLocaleString() : '—'}</strong>
                        </div>
                        <div className="bg-[#FAF9F6] rounded p-1.5">
                          <span className="text-[#687080] block">Reach/Views</span>
                          <strong>
                            {ins && (ins.views !== null || ins.reach !== null)
                              ? ((ins.views ?? 0) + (ins.reach ?? 0)).toLocaleString()
                              : '—'}
                          </strong>
                        </div>
                        <div className="bg-[#FAF9F6] rounded p-1.5">
                          <span className="text-[#687080] block">Engage</span>
                          <strong>{ins?.engagements !== null && ins?.engagements !== undefined ? ins.engagements.toLocaleString() : '—'}</strong>
                        </div>
                      </div>
                      {ins?.note && <p className="text-[10px] text-[#687080] pt-1">{ins.note}</p>}
                    </div>
                  ) : (
                    <div className="space-y-2 pt-1">
                      <p className="text-xs text-[#687080]">Connect {pl.label} in Accounts to pull real metrics.</p>
                      <button
                        type="button"
                        onClick={() => setTab('accounts')}
                        className="text-[11px] font-semibold text-[#0A0A0A] underline"
                      >
                        Go to Accounts
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Campaigns & UTM */}
      {tab === 'campaigns' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-white border border-[#E5E5E2] rounded-xl p-5 space-y-3">
            <h2 className="text-sm font-semibold text-[#0A0A0A]">UTM Link Builder</h2>
            <input
              type="text"
              value={baseUrl}
              onChange={(e) => setBaseUrl(e.target.value)}
              placeholder="Landing page URL (e.g. akshargroup.in/offers)"
              className="w-full px-3 py-2 text-xs border border-[#D0D5DD] rounded-md"
            />
            <input
              type="text"
              value={campaign}
              onChange={(e) => setCampaign(e.target.value)}
              placeholder="Campaign name"
              className="w-full px-3 py-2 text-xs border border-[#D0D5DD] rounded-md"
            />
            {generatedUtm && (
              <div className="p-3 rounded-lg bg-[#FAF9F6] border border-[#E5E5E2] space-y-2">
                <p className="font-mono text-[11px] break-all text-[#0A0A0A]">{generatedUtm}</p>
                <button
                  type="button"
                  onClick={() => void copyText(generatedUtm, setUtmCopied)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#FECD04] text-[#0A0A0A] text-[11px] font-semibold"
                >
                  <Copy className="w-3 h-3" />
                  {utmCopied ? 'Copied!' : 'Copy Tracking Link'}
                </button>
              </div>
            )}
          </div>

          <div className="bg-white border border-[#E5E5E2] rounded-xl p-5">
            <h2 className="text-sm font-semibold text-[#0A0A0A] mb-3">Posts by Platform</h2>
            {platformChartData.length === 0 ? (
              <p className="text-xs text-[#687080] py-12 text-center">Create posts to see platform mix.</p>
            ) : (
              <div className="h-[210px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={platformChartData}>
                    <XAxis dataKey="platform" tick={{ fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="count" fill="#0A0A0A" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Accounts (All 8 Real OAuth Integrations) */}
      {tab === 'accounts' && (
        <div className="space-y-4">
          <div className="bg-[#FAF9F6] border border-[#E5E5E2] rounded-xl p-4 space-y-2 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-semibold text-[#0A0A0A]">OAuth Redirect Callback URL (add to each developer app)</p>
              <button
                type="button"
                onClick={() => void fetchPlatformStatuses()}
                disabled={loadingPlatforms}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold bg-white border border-[#D4D4CF] rounded-md"
              >
                {loadingPlatforms ? <Loader2 className="w-3 h-3 animate-spin" /> : <RefreshCw className="w-3 h-3" />}
                Sync Status
              </button>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 bg-white border border-[#D4D4CF] rounded-lg px-3 py-2">
              <span className="font-mono text-[11px] break-all text-[#0A0A0A]">{callbackUrl}</span>
              <button
                type="button"
                onClick={() => void copyText(callbackUrl, setCallbackCopied)}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0A0A0A] shrink-0"
              >
                <Copy className="w-3 h-3" />
                {callbackCopied ? 'Copied!' : 'Copy URL'}
              </button>
            </div>
            <p className="text-[11px] text-[#687080]">
              Add each platform’s Client ID / Secret inside AI Studio <strong>Settings → Secrets</strong>. Tokens remain exclusively on the server and are never exposed to the browser.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {SOCIAL_PLATFORMS.map((pl) => {
              const statusDto = platformStatuses.find((s) => s.id === pl.id);
              const isConn = Boolean(statusDto?.connected);
              const isConfigured = Boolean(statusDto?.configured);
              const isBusy = connectingPlatform === pl.id;
              const profileHref = safeExternalUrl(statusDto?.profileUrl);
              return (
                <div key={pl.id} className="bg-white border border-[#E5E5E2] rounded-xl p-4 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-semibold ${pl.bg} ${pl.color}`}>
                          {pl.label}
                        </span>
                        <span
                          className={`text-[10px] font-semibold ${
                            isConn ? 'text-[#15803D]' : isConfigured ? 'text-[#0369A1]' : 'text-[#B45309]'
                          }`}
                        >
                          {isConn ? 'Connected' : isConfigured ? 'Ready to connect' : 'Needs credentials'}
                        </span>
                      </div>
                      <p className="mt-1.5 text-sm font-semibold text-[#0A0A0A] truncate">
                        {isConn ? statusDto?.handle || statusDto?.displayName : pl.label}
                        {profileHref && isConn && (
                          <a
                            href={profileHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-block ml-1.5 text-[#687080] hover:text-[#0A0A0A]"
                            aria-label={`Open ${pl.label} profile`}
                          >
                            <ExternalLink className="w-3 h-3 inline" />
                          </a>
                        )}
                      </p>
                      <p className="text-[11px] text-[#687080] mt-0.5">{pl.mediaHint}</p>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {isConn ? (
                        <button
                          type="button"
                          onClick={() => void handleDisconnectPlatform(pl.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-md border border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]"
                        >
                          <Unlink className="w-3 h-3" />
                          Disconnect
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleConnectPlatform(pl.id)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md bg-[#0A0A0A] text-[#FECD04] hover:bg-[#222222] disabled:opacity-50"
                        >
                          {isBusy ? <Loader2 className="w-3 h-3 animate-spin" /> : null}
                          {isBusy ? 'Waiting...' : 'Connect'}
                        </button>
                      )}
                    </div>
                  </div>

                  {!isConfigured && (
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#F0F0EC] text-[10px] text-[#687080]">
                      <span className="font-mono">Secrets: {pl.requiredEnvVars.join(', ')}</span>
                      <a
                        href={pl.developerUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-semibold text-[#0A0A0A] hover:underline"
                      >
                        Developer Portal <ExternalLink className="w-2.5 h-2.5" />
                      </a>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
