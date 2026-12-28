export type AllSocialPlatform =
  | 'instagram'
  | 'facebook'
  | 'linkedin'
  | 'x'
  | 'youtube'
  | 'tiktok'
  | 'pinterest'
  | 'threads';

export interface SocialPlatformMeta {
  id: AllSocialPlatform;
  label: string;
  shortLabel: string;
  color: string;
  bg: string;
  developerUrl: string;
  requiredEnvVars: string[];
  requiresMedia: boolean;
  supportsDirectPublish: boolean;
  mediaHint: string;
}

export const SOCIAL_PLATFORMS: SocialPlatformMeta[] = [
  {
    id: 'instagram',
    label: 'Instagram',
    shortLabel: 'IG',
    color: 'text-[#BE185D]',
    bg: 'bg-[#FCE7F3]',
    developerUrl: 'https://developers.facebook.com/apps/',
    requiredEnvVars: ['META_APP_ID', 'META_APP_SECRET'],
    requiresMedia: true,
    supportsDirectPublish: true,
    mediaHint: 'Public HTTPS image URL required for feed posts.',
  },
  {
    id: 'facebook',
    label: 'Facebook Pages',
    shortLabel: 'FB',
    color: 'text-[#1D4ED8]',
    bg: 'bg-[#DBEAFE]',
    developerUrl: 'https://developers.facebook.com/apps/',
    requiredEnvVars: ['META_APP_ID', 'META_APP_SECRET'],
    requiresMedia: false,
    supportsDirectPublish: true,
    mediaHint: 'Supports text, links, and images.',
  },
  {
    id: 'linkedin',
    label: 'LinkedIn',
    shortLabel: 'IN',
    color: 'text-[#0369A1]',
    bg: 'bg-[#E0F2FE]',
    developerUrl: 'https://www.linkedin.com/developers/apps',
    requiredEnvVars: ['LINKEDIN_CLIENT_ID', 'LINKEDIN_CLIENT_SECRET'],
    requiresMedia: false,
    supportsDirectPublish: true,
    mediaHint: 'Supports text posts and article link previews.',
  },
  {
    id: 'x',
    label: 'X / Twitter',
    shortLabel: 'X',
    color: 'text-[#111827]',
    bg: 'bg-[#E5E7EB]',
    developerUrl: 'https://developer.x.com/en/portal/dashboard',
    requiredEnvVars: ['X_CLIENT_ID', 'X_CLIENT_SECRET'],
    requiresMedia: false,
    supportsDirectPublish: true,
    mediaHint: 'Max 280 characters (link appended automatically).',
  },
  {
    id: 'youtube',
    label: 'YouTube',
    shortLabel: 'YT',
    color: 'text-[#B91C1C]',
    bg: 'bg-[#FEE2E2]',
    developerUrl: 'https://console.cloud.google.com/apis/credentials',
    requiredEnvVars: ['GOOGLE_SOCIAL_CLIENT_ID', 'GOOGLE_SOCIAL_CLIENT_SECRET'],
    requiresMedia: true,
    supportsDirectPublish: false,
    mediaHint: 'Live channel insights sync automatically; upload videos in YouTube Studio.',
  },
  {
    id: 'tiktok',
    label: 'TikTok',
    shortLabel: 'TT',
    color: 'text-[#0F172A]',
    bg: 'bg-[#E2E8F0]',
    developerUrl: 'https://developers.tiktok.com/apps/',
    requiredEnvVars: ['TIKTOK_CLIENT_KEY', 'TIKTOK_CLIENT_SECRET'],
    requiresMedia: true,
    supportsDirectPublish: true,
    mediaHint: 'Public HTTPS video URL required.',
  },
  {
    id: 'pinterest',
    label: 'Pinterest',
    shortLabel: 'PIN',
    color: 'text-[#9F1239]',
    bg: 'bg-[#FFE4E6]',
    developerUrl: 'https://developers.pinterest.com/apps/',
    requiredEnvVars: ['PINTEREST_APP_ID', 'PINTEREST_APP_SECRET'],
    requiresMedia: true,
    supportsDirectPublish: true,
    mediaHint: 'Public HTTPS image URL required; posts to your first board.',
  },
  {
    id: 'threads',
    label: 'Threads',
    shortLabel: 'TH',
    color: 'text-[#18181B]',
    bg: 'bg-[#F4F4F5]',
    developerUrl: 'https://developers.facebook.com/apps/',
    requiredEnvVars: ['THREADS_APP_ID', 'THREADS_APP_SECRET'],
    requiresMedia: false,
    supportsDirectPublish: true,
    mediaHint: 'Text posts up to 500 characters or image URL.',
  },
];

export const SOCIAL_PLATFORM_MAP: Record<AllSocialPlatform, SocialPlatformMeta> = SOCIAL_PLATFORMS.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<AllSocialPlatform, SocialPlatformMeta>
);

export interface SocialPlatformStatusDTO {
  id: AllSocialPlatform;
  label: string;
  providerName: string;
  developerUrl: string;
  requiredEnvVars: string[];
  supportsDirectPublish: boolean;
  requiresMediaForPublish: boolean;
  mediaHint: string;
  supportsInsights: boolean;
  configured: boolean;
  connected: boolean;
  handle: string;
  displayName: string;
  profileUrl: string;
  connectedAt: number | null;
}

export interface SocialAccountInsightDTO {
  platform: AllSocialPlatform;
  connected: boolean;
  handle: string;
  displayName: string;
  followers: number | null;
  following: number | null;
  postsCount: number | null;
  impressions: number | null;
  reach: number | null;
  views: number | null;
  engagements: number | null;
  fetchedAt: number | null;
  note?: string;
}

export interface PlatformDeliveryResult {
  platform: AllSocialPlatform;
  status: 'published' | 'failed' | 'not_connected' | 'requires_media';
  externalId?: string;
  externalUrl?: string;
  error?: string;
  publishedAt?: number;
}

export function isTrustedOAuthOrigin(origin: string): boolean {
  return origin === window.location.origin;
}

export function parseScheduledTimestampMs(dateStr: string, timeStr: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return null;
  const cleanTime = /^\d{2}:\d{2}$/.test(timeStr) ? timeStr : '09:00';
  const dt = new Date(`${dateStr}T${cleanTime}:00`);
  const ms = dt.getTime();
  return Number.isFinite(ms) ? ms : null;
}

export function aggregateAccountInsights(insights: SocialAccountInsightDTO[]): {
  connectedCount: number;
  totalFollowers: number;
  totalViewsOrReach: number;
  totalEngagements: number;
  totalPosts: number;
} {
  let connectedCount = 0;
  let totalFollowers = 0;
  let totalViewsOrReach = 0;
  let totalEngagements = 0;
  let totalPosts = 0;

  for (const ins of insights) {
    if (!ins.connected) continue;
    connectedCount += 1;
    totalFollowers += ins.followers ?? 0;
    totalViewsOrReach += (ins.views ?? 0) + (ins.reach ?? 0);
    totalEngagements += ins.engagements ?? 0;
    totalPosts += ins.postsCount ?? 0;
  }

  return { connectedCount, totalFollowers, totalViewsOrReach, totalEngagements, totalPosts };
}

export function summarizeDeliveryResults(results: PlatformDeliveryResult[]): {
  published: number;
  failed: number;
  requiresMedia: number;
  notConnected: number;
} {
  let published = 0;
  let failed = 0;
  let requiresMedia = 0;
  let notConnected = 0;

  for (const r of results) {
    if (r.status === 'published') published += 1;
    else if (r.status === 'failed') failed += 1;
    else if (r.status === 'requires_media') requiresMedia += 1;
    else notConnected += 1;
  }

  return { published, failed, requiresMedia, notConnected };
}
