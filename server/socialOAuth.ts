import crypto from 'node:crypto';
import { z } from 'zod';

export type SocialPlatformId =
  | 'instagram'
  | 'facebook'
  | 'linkedin'
  | 'x'
  | 'youtube'
  | 'tiktok'
  | 'pinterest'
  | 'threads';

export interface PlatformDescriptor {
  id: SocialPlatformId;
  label: string;
  providerName: string;
  developerUrl: string;
  requiredEnvVars: string[];
  supportsDirectPublish: boolean;
  requiresMediaForPublish: boolean;
  mediaHint: string;
  supportsInsights: boolean;
  scope: string;
}

export const SOCIAL_PLATFORM_DESCRIPTORS: Record<SocialPlatformId, PlatformDescriptor> = {
  instagram: {
    id: 'instagram',
    label: 'Instagram',
    providerName: 'Meta Graph API',
    developerUrl: 'https://developers.facebook.com/apps/',
    requiredEnvVars: ['META_APP_ID', 'META_APP_SECRET'],
    supportsDirectPublish: true,
    requiresMediaForPublish: true,
    mediaHint: 'Requires a public HTTPS image URL linked to an Instagram Business account.',
    supportsInsights: true,
    scope: 'instagram_basic,instagram_content_publish,instagram_manage_insights,pages_show_list,pages_read_engagement',
  },
  facebook: {
    id: 'facebook',
    label: 'Facebook Pages',
    providerName: 'Meta Graph API',
    developerUrl: 'https://developers.facebook.com/apps/',
    requiredEnvVars: ['META_APP_ID', 'META_APP_SECRET'],
    supportsDirectPublish: true,
    requiresMediaForPublish: false,
    mediaHint: 'Supports text, links, and public HTTPS image URLs.',
    supportsInsights: true,
    scope: 'pages_show_list,pages_read_engagement,pages_manage_posts,read_insights',
  },
  linkedin: {
    id: 'linkedin',
    label: 'LinkedIn',
    providerName: 'LinkedIn API v2',
    developerUrl: 'https://www.linkedin.com/developers/apps',
    requiredEnvVars: ['LINKEDIN_CLIENT_ID', 'LINKEDIN_CLIENT_SECRET'],
    supportsDirectPublish: true,
    requiresMediaForPublish: false,
    mediaHint: 'Supports text posts and article link previews.',
    supportsInsights: true,
    scope: 'openid profile email w_member_social',
  },
  x: {
    id: 'x',
    label: 'X / Twitter',
    providerName: 'X API v2',
    developerUrl: 'https://developer.x.com/en/portal/dashboard',
    requiredEnvVars: ['X_CLIENT_ID', 'X_CLIENT_SECRET'],
    supportsDirectPublish: true,
    requiresMediaForPublish: false,
    mediaHint: 'Supports posts up to 280 characters (with link appended if provided).',
    supportsInsights: true,
    scope: 'tweet.read tweet.write users.read offline.access',
  },
  youtube: {
    id: 'youtube',
    label: 'YouTube',
    providerName: 'YouTube Data API v3',
    developerUrl: 'https://console.cloud.google.com/apis/credentials',
    requiredEnvVars: ['GOOGLE_SOCIAL_CLIENT_ID', 'GOOGLE_SOCIAL_CLIENT_SECRET'],
    supportsDirectPublish: false,
    requiresMediaForPublish: true,
    mediaHint: 'Live channel insights are synced automatically; video binary uploads require YouTube Studio.',
    supportsInsights: true,
    scope: 'https://www.googleapis.com/auth/youtube.readonly',
  },
  tiktok: {
    id: 'tiktok',
    label: 'TikTok',
    providerName: 'TikTok Content Posting API',
    developerUrl: 'https://developers.tiktok.com/apps/',
    requiredEnvVars: ['TIKTOK_CLIENT_KEY', 'TIKTOK_CLIENT_SECRET'],
    supportsDirectPublish: true,
    requiresMediaForPublish: true,
    mediaHint: 'Requires a verified public HTTPS video URL for direct posting.',
    supportsInsights: true,
    scope: 'user.info.basic,user.info.stats,video.publish',
  },
  pinterest: {
    id: 'pinterest',
    label: 'Pinterest',
    providerName: 'Pinterest API v5',
    developerUrl: 'https://developers.pinterest.com/apps/',
    requiredEnvVars: ['PINTEREST_APP_ID', 'PINTEREST_APP_SECRET'],
    supportsDirectPublish: true,
    requiresMediaForPublish: true,
    mediaHint: 'Requires a public HTTPS image URL; publishes to your first board automatically.',
    supportsInsights: true,
    scope: 'boards:read,pins:read,pins:write,user_accounts:read',
  },
  threads: {
    id: 'threads',
    label: 'Threads',
    providerName: 'Meta Threads API',
    developerUrl: 'https://developers.facebook.com/apps/',
    requiredEnvVars: ['THREADS_APP_ID', 'THREADS_APP_SECRET'],
    supportsDirectPublish: true,
    requiresMediaForPublish: false,
    mediaHint: 'Supports text posts (up to 500 characters) and optional public HTTPS image URL.',
    supportsInsights: true,
    scope: 'threads_basic,threads_content_publish,threads_manage_insights',
  },
};

export const SOCIAL_PLATFORM_IDS = Object.keys(SOCIAL_PLATFORM_DESCRIPTORS) as SocialPlatformId[];

export interface SocialTokenRecord {
  platform: SocialPlatformId;
  accessToken: string;
  refreshToken?: string;
  pageId?: string;
  pageAccessToken?: string;
  igUserId?: string;
  externalUserId?: string;
  boardId?: string;
  handle: string;
  displayName: string;
  profileUrl: string;
  connectedAt: number;
  expiresAt?: number;
}

export interface SocialAccountInsight {
  platform: SocialPlatformId;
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

export interface PlatformPublishResult {
  platform: SocialPlatformId;
  status: 'published' | 'failed' | 'not_connected' | 'requires_media';
  externalId?: string;
  externalUrl?: string;
  error?: string;
  publishedAt?: number;
}

export interface ScheduledPostJob {
  postId: string;
  userUid: string;
  sessionId: string;
  title: string;
  content: string;
  ctaUrl: string;
  mediaUrl: string;
  platforms: SocialPlatformId[];
  scheduledForMs: number;
  status: 'queued' | 'running' | 'completed';
  results: PlatformPublishResult[];
  updatedAt: number;
}

interface PendingStateEntry {
  nonceHash: string;
  platform: SocialPlatformId;
  userUid: string;
  sessionId: string;
  codeVerifier?: string;
  expiresAt: number;
}

interface UserSessionStore {
  tokens: Partial<Record<SocialPlatformId, SocialTokenRecord>>;
  insights: Partial<Record<SocialPlatformId, SocialAccountInsight>>;
  expiresAt: number;
}

const STATE_TTL_MS = 10 * 60 * 1000;
const MAX_PENDING_STATES = 1000;
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const MAX_SESSIONS = 2000;
const MAX_SCHEDULED_JOBS = 500;
const FETCH_TIMEOUT_MS = 15_000;

export const STATE_COOKIE_NAME = 'akshar_social_oauth_nonce';
export const SESSION_COOKIE_NAME = 'akshar_social_session';

const globalStore = globalThis as typeof globalThis & {
  __aksharSocialStates?: Map<string, PendingStateEntry>;
  __aksharSocialSessions?: Map<string, UserSessionStore>;
  __aksharSocialJobs?: Map<string, ScheduledPostJob>;
  __aksharSocialSchedulerStarted?: boolean;
};

const pendingStates = (globalStore.__aksharSocialStates ??= new Map());
const sessions = (globalStore.__aksharSocialSessions ??= new Map());
const scheduledJobs = (globalStore.__aksharSocialJobs ??= new Map());

export function getAppUrl(): string {
  const raw = (process.env['APP_URL'] || 'http://localhost:3000').trim();
  return raw.replace(/\/+$/, '');
}

export function getExpectedOrigin(): string {
  try {
    return new URL(getAppUrl()).origin;
  } catch {
    return 'http://localhost:3000';
  }
}

export function isAllowedRequestOrigin(originHeader: string | undefined): boolean {
  if (!originHeader) return false;
  return originHeader === getExpectedOrigin();
}

export function getRedirectUri(callbackPath = '/auth/callback'): string {
  return `${getAppUrl()}${callbackPath}`;
}

export function isValidPlatformId(value: unknown): value is SocialPlatformId {
  return typeof value === 'string' && value in SOCIAL_PLATFORM_DESCRIPTORS;
}

export function getPlatformCredentials(platform: SocialPlatformId): { clientId: string; clientSecret: string } | null {
  switch (platform) {
    case 'instagram':
    case 'facebook': {
      const id = (process.env['META_APP_ID'] || '').trim();
      const secret = (process.env['META_APP_SECRET'] || '').trim();
      return id && secret ? { clientId: id, clientSecret: secret } : null;
    }
    case 'threads': {
      const id = (process.env['THREADS_APP_ID'] || '').trim();
      const secret = (process.env['THREADS_APP_SECRET'] || '').trim();
      return id && secret ? { clientId: id, clientSecret: secret } : null;
    }
    case 'linkedin': {
      const id = (process.env['LINKEDIN_CLIENT_ID'] || '').trim();
      const secret = (process.env['LINKEDIN_CLIENT_SECRET'] || '').trim();
      return id && secret ? { clientId: id, clientSecret: secret } : null;
    }
    case 'x': {
      const id = (process.env['X_CLIENT_ID'] || '').trim();
      const secret = (process.env['X_CLIENT_SECRET'] || '').trim();
      return id && secret ? { clientId: id, clientSecret: secret } : null;
    }
    case 'youtube': {
      const id = (process.env['GOOGLE_SOCIAL_CLIENT_ID'] || '').trim();
      const secret = (process.env['GOOGLE_SOCIAL_CLIENT_SECRET'] || '').trim();
      return id && secret ? { clientId: id, clientSecret: secret } : null;
    }
    case 'tiktok': {
      const id = (process.env['TIKTOK_CLIENT_KEY'] || '').trim();
      const secret = (process.env['TIKTOK_CLIENT_SECRET'] || '').trim();
      return id && secret ? { clientId: id, clientSecret: secret } : null;
    }
    case 'pinterest': {
      const id = (process.env['PINTEREST_APP_ID'] || '').trim();
      const secret = (process.env['PINTEREST_APP_SECRET'] || '').trim();
      return id && secret ? { clientId: id, clientSecret: secret } : null;
    }
  }
}

export function isPlatformConfigured(platform: SocialPlatformId): boolean {
  return getPlatformCredentials(platform) !== null;
}

function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value, 'utf8').digest('hex');
}

function createPkcePair(): { codeVerifier: string; codeChallenge: string } {
  const codeVerifier = crypto.randomBytes(32).toString('base64url');
  const codeChallenge = crypto.createHash('sha256').update(codeVerifier).digest('base64url');
  return { codeVerifier, codeChallenge };
}

export function isSafePublicHttpUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '::1' ||
      host === '0.0.0.0' ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      host.startsWith('169.254.') ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export function getOrCreateSessionKey(sessionId: string): UserSessionStore {
  const now = Date.now();
  for (const [key, entry] of sessions.entries()) {
    if (entry.expiresAt <= now) sessions.delete(key);
  }
  const existing = sessions.get(sessionId);
  if (existing) {
    existing.expiresAt = now + SESSION_TTL_MS;
    return existing;
  }
  while (sessions.size >= MAX_SESSIONS) {
    const oldest = sessions.keys().next().value;
    if (!oldest) break;
    sessions.delete(oldest);
  }
  const created: UserSessionStore = {
    tokens: {},
    insights: {},
    expiresAt: now + SESSION_TTL_MS,
  };
  sessions.set(sessionId, created);
  return created;
}

export function createOAuthState(params: {
  platform: SocialPlatformId;
  userUid: string;
  sessionId: string;
}): { state: string; nonce: string; codeVerifier?: string; codeChallenge?: string } {
  const now = Date.now();
  for (const [key, entry] of pendingStates.entries()) {
    if (entry.expiresAt <= now) pendingStates.delete(key);
  }
  while (pendingStates.size >= MAX_PENDING_STATES) {
    const oldest = pendingStates.keys().next().value;
    if (!oldest) break;
    pendingStates.delete(oldest);
  }
  const state = crypto.randomBytes(32).toString('hex');
  const nonce = crypto.randomBytes(32).toString('hex');
  const needsPkce = params.platform === 'x' || params.platform === 'tiktok';
  const pkce = needsPkce ? createPkcePair() : undefined;

  pendingStates.set(state, {
    nonceHash: sha256Hex(nonce),
    platform: params.platform,
    userUid: params.userUid,
    sessionId: params.sessionId,
    codeVerifier: pkce?.codeVerifier,
    expiresAt: now + STATE_TTL_MS,
  });

  return {
    state,
    nonce,
    codeVerifier: pkce?.codeVerifier,
    codeChallenge: pkce?.codeChallenge,
  };
}

export function consumeOAuthState(
  incomingState: string | undefined,
  cookieNonce: string | undefined
): PendingStateEntry | null {
  if (!incomingState || !cookieNonce) return null;
  const entry = pendingStates.get(incomingState);
  if (!entry) return null;
  pendingStates.delete(incomingState);
  if (entry.expiresAt <= Date.now()) return null;

  const expectedBuf = Buffer.from(entry.nonceHash, 'utf8');
  const actualBuf = Buffer.from(sha256Hex(cookieNonce), 'utf8');
  if (expectedBuf.length !== actualBuf.length) return null;
  if (!crypto.timingSafeEqual(expectedBuf, actualBuf)) return null;
  return entry;
}

export function buildProviderAuthorizeUrl(params: {
  platform: SocialPlatformId;
  state: string;
  codeChallenge?: string;
}): string {
  const creds = getPlatformCredentials(params.platform);
  if (!creds) {
    throw new Error(`Missing API credentials for ${params.platform}`);
  }
  const desc = SOCIAL_PLATFORM_DESCRIPTORS[params.platform];
  const redirectUri = getRedirectUri('/auth/callback');

  switch (params.platform) {
    case 'instagram':
    case 'facebook': {
      const u = new URL('https://www.facebook.com/v21.0/dialog/oauth');
      u.searchParams.set('client_id', creds.clientId);
      u.searchParams.set('redirect_uri', redirectUri);
      u.searchParams.set('response_type', 'code');
      u.searchParams.set('scope', desc.scope);
      u.searchParams.set('state', params.state);
      return u.toString();
    }
    case 'threads': {
      const u = new URL('https://threads.net/oauth/authorize');
      u.searchParams.set('client_id', creds.clientId);
      u.searchParams.set('redirect_uri', redirectUri);
      u.searchParams.set('response_type', 'code');
      u.searchParams.set('scope', desc.scope);
      u.searchParams.set('state', params.state);
      return u.toString();
    }
    case 'linkedin': {
      const u = new URL('https://www.linkedin.com/oauth/v2/authorization');
      u.searchParams.set('client_id', creds.clientId);
      u.searchParams.set('redirect_uri', redirectUri);
      u.searchParams.set('response_type', 'code');
      u.searchParams.set('scope', desc.scope);
      u.searchParams.set('state', params.state);
      return u.toString();
    }
    case 'x': {
      const u = new URL('https://twitter.com/i/oauth2/authorize');
      u.searchParams.set('client_id', creds.clientId);
      u.searchParams.set('redirect_uri', redirectUri);
      u.searchParams.set('response_type', 'code');
      u.searchParams.set('scope', desc.scope);
      u.searchParams.set('state', params.state);
      if (params.codeChallenge) {
        u.searchParams.set('code_challenge', params.codeChallenge);
        u.searchParams.set('code_challenge_method', 'S256');
      }
      return u.toString();
    }
    case 'youtube': {
      const u = new URL('https://accounts.google.com/o/oauth2/v2/auth');
      u.searchParams.set('client_id', creds.clientId);
      u.searchParams.set('redirect_uri', redirectUri);
      u.searchParams.set('response_type', 'code');
      u.searchParams.set('scope', desc.scope);
      u.searchParams.set('access_type', 'offline');
      u.searchParams.set('prompt', 'consent');
      u.searchParams.set('state', params.state);
      return u.toString();
    }
    case 'tiktok': {
      const u = new URL('https://www.tiktok.com/v2/auth/authorize/');
      u.searchParams.set('client_key', creds.clientId);
      u.searchParams.set('redirect_uri', redirectUri);
      u.searchParams.set('response_type', 'code');
      u.searchParams.set('scope', desc.scope);
      u.searchParams.set('state', params.state);
      if (params.codeChallenge) {
        u.searchParams.set('code_challenge', params.codeChallenge);
        u.searchParams.set('code_challenge_method', 'S256');
      }
      return u.toString();
    }
    case 'pinterest': {
      const u = new URL('https://www.pinterest.com/oauth/');
      u.searchParams.set('client_id', creds.clientId);
      u.searchParams.set('redirect_uri', redirectUri);
      u.searchParams.set('response_type', 'code');
      u.searchParams.set('scope', desc.scope);
      u.searchParams.set('state', params.state);
      return u.toString();
    }
  }
}

async function fetchJsonSafe(
  url: string,
  init: RequestInit = {}
): Promise<{ ok: boolean; status: number; data: Record<string, unknown>; rawText: string }> {
  const resp = await fetch(url, {
    ...init,
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  });
  const rawText = await resp.text();
  let data: Record<string, unknown> = {};
  try {
    const parsed = JSON.parse(rawText);
    if (parsed && typeof parsed === 'object') data = parsed as Record<string, unknown>;
  } catch {
    data = {};
  }
  return { ok: resp.ok, status: resp.status, data, rawText };
}

export async function exchangeCodeForSocialToken(params: {
  platform: SocialPlatformId;
  code: string;
  codeVerifier?: string;
}): Promise<SocialTokenRecord> {
  const creds = getPlatformCredentials(params.platform);
  if (!creds) {
    throw new Error(`API credentials are not configured for ${params.platform}.`);
  }
  const redirectUri = getRedirectUri('/auth/callback');
  const now = Date.now();

  switch (params.platform) {
    case 'facebook':
    case 'instagram': {
      const tokenUrl = new URL('https://graph.facebook.com/v21.0/oauth/access_token');
      tokenUrl.searchParams.set('client_id', creds.clientId);
      tokenUrl.searchParams.set('client_secret', creds.clientSecret);
      tokenUrl.searchParams.set('redirect_uri', redirectUri);
      tokenUrl.searchParams.set('code', params.code);
      const tokenRes = await fetchJsonSafe(tokenUrl.toString());
      const accessToken = String(tokenRes.data['access_token'] || '');
      if (!tokenRes.ok || !accessToken) {
        throw new Error('Could not obtain Meta access token.');
      }
      const pagesRes = await fetchJsonSafe(
        `https://graph.facebook.com/v21.0/me/accounts?fields=id,name,access_token,instagram_business_account{id,username,name}&access_token=${encodeURIComponent(accessToken)}`
      );
      const pages = Array.isArray(pagesRes.data['data'])
        ? (pagesRes.data['data'] as Array<Record<string, unknown>>)
        : [];
      const page = pages[0];
      const pageId = page && typeof page['id'] === 'string' ? page['id'] : '';
      const pageName = page && typeof page['name'] === 'string' ? page['name'] : 'Facebook Page';
      const pageToken = page && typeof page['access_token'] === 'string' ? page['access_token'] : accessToken;
      const igObj =
        page && page['instagram_business_account'] && typeof page['instagram_business_account'] === 'object'
          ? (page['instagram_business_account'] as Record<string, unknown>)
          : null;

      if (params.platform === 'instagram') {
        const igUserId = igObj && typeof igObj['id'] === 'string' ? igObj['id'] : '';
        const igUser = igObj && typeof igObj['username'] === 'string' ? igObj['username'] : '';
        if (!igUserId) {
          throw new Error('No Instagram Business account is linked to your Facebook Page.');
        }
        return {
          platform: 'instagram',
          accessToken,
          pageId,
          pageAccessToken: pageToken,
          igUserId,
          handle: igUser ? `@${igUser}` : pageName,
          displayName: (igObj && typeof igObj['name'] === 'string' ? igObj['name'] : '') || pageName,
          profileUrl: igUser ? `https://instagram.com/${igUser}` : 'https://instagram.com',
          connectedAt: now,
        };
      }

      return {
        platform: 'facebook',
        accessToken,
        pageId,
        pageAccessToken: pageToken,
        handle: pageName,
        displayName: pageName,
        profileUrl: pageId ? `https://facebook.com/${pageId}` : 'https://facebook.com',
        connectedAt: now,
      };
    }

    case 'threads': {
      const body = new URLSearchParams({
        client_id: creds.clientId,
        client_secret: creds.clientSecret,
        grant_type: 'authorization_code',
        redirect_uri: redirectUri,
        code: params.code,
      });
      const tokenRes = await fetchJsonSafe('https://graph.threads.net/oauth/access_token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: body.toString(),
      });
      const accessToken = String(tokenRes.data['access_token'] || '');
      if (!tokenRes.ok || !accessToken) {
        throw new Error('Could not obtain Threads access token.');
      }
      const meRes = await fetchJsonSafe(
        `https://graph.threads.net/v1.0/me?fields=id,username,name&access_token=${encodeURIComponent(accessToken)}`
      );
      const userId = String(meRes.data['id'] || tokenRes.data['user_id'] || '');
      const username = String(meRes.data['username'] || 'threads');
      return {
        platform: 'threads',
        accessToken,
        externalUserId: userId,
        handle: `@${username}`,
        displayName: String(meRes.data['name'] || username),
        profileUrl: `https://www.threads.net/@${username}`,
        connectedAt: now,
      };
    }

    case 'linkedin': {
      const body = new URLSearchParams({
        grant_type: 'authorization_code',
        code: params.code,
        redirect_uri: redirectUri,
        client_id: creds.clientId,
        client_secret: creds.clientSecret,
      });
      const tokenRes = await fetchJsonSafe('https://www.linkedin.com/oauth/v2/accessToken', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: body.toString(),
      });
      const accessToken = String(tokenRes.data['access_token'] || '');
      if (!tokenRes.ok || !accessToken) {
        throw new Error('Could not obtain LinkedIn access token.');
      }
      const meRes = await fetchJsonSafe('https://api.linkedin.com/v2/userinfo', {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      const sub = String(meRes.data['sub'] || '');
      const name = String(meRes.data['name'] || 'LinkedIn Member');
      return {
        platform: 'linkedin',
        accessToken,
        externalUserId: sub,
        handle: name,
        displayName: name,
        profileUrl: 'https://www.linkedin.com/feed/',
        connectedAt: now,
        expiresAt: typeof tokenRes.data['expires_in'] === 'number' ? now + tokenRes.data['expires_in'] * 1000 : undefined,
      };
    }

    case 'x': {
      const basic = Buffer.from(`${creds.clientId}:${creds.clientSecret}`).toString('base64');
      const body = new URLSearchParams({
        grant_type: 'authorization_code',
        code: params.code,
        redirect_uri: redirectUri,
        code_verifier: params.codeVerifier || '',
      });
      const tokenRes = await fetchJsonSafe('https://api.twitter.com/2/oauth2/token', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          Authorization: `Basic ${basic}`,
        },
        body: body.toString(),
      });
      const accessToken = String(tokenRes.data['access_token'] || '');
      if (!tokenRes.ok || !accessToken) {
        throw new Error('Could not obtain X / Twitter access token.');
      }
      const meRes = await fetchJsonSafe('https://api.twitter.com/2/users/me?user.fields=public_metrics,name,username', {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      const userObj = (meRes.data['data'] && typeof meRes.data['data'] === 'object'
        ? (meRes.data['data'] as Record<string, unknown>)
        : {}) as Record<string, unknown>;
      const username = String(userObj['username'] || 'account');
      return {
        platform: 'x',
        accessToken,
        refreshToken: typeof tokenRes.data['refresh_token'] === 'string' ? tokenRes.data['refresh_token'] : undefined,
        externalUserId: String(userObj['id'] || ''),
        handle: `@${username}`,
        displayName: String(userObj['name'] || username),
        profileUrl: `https://x.com/${username}`,
        connectedAt: now,
      };
    }

    case 'youtube': {
      const body = new URLSearchParams({
        grant_type: 'authorization_code',
        code: params.code,
        redirect_uri: redirectUri,
        client_id: creds.clientId,
        client_secret: creds.clientSecret,
      });
      const tokenRes = await fetchJsonSafe('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: body.toString(),
      });
      const accessToken = String(tokenRes.data['access_token'] || '');
      if (!tokenRes.ok || !accessToken) {
        throw new Error('Could not obtain YouTube access token.');
      }
      const chRes = await fetchJsonSafe(
        'https://www.googleapis.com/youtube/v3/channels?part=snippet,statistics&mine=true',
        { headers: { Authorization: `Bearer ${accessToken}` } }
      );
      const items = Array.isArray(chRes.data['items'])
        ? (chRes.data['items'] as Array<Record<string, unknown>>)
        : [];
      const ch = items[0] || {};
      const snippet = (ch['snippet'] && typeof ch['snippet'] === 'object' ? ch['snippet'] : {}) as Record<string, unknown>;
      const channelId = String(ch['id'] || '');
      const title = String(snippet['title'] || 'YouTube Channel');
      const customUrl = String(snippet['customUrl'] || '');
      return {
        platform: 'youtube',
        accessToken,
        refreshToken: typeof tokenRes.data['refresh_token'] === 'string' ? tokenRes.data['refresh_token'] : undefined,
        externalUserId: channelId,
        handle: customUrl || title,
        displayName: title,
        profileUrl: channelId ? `https://youtube.com/channel/${channelId}` : 'https://youtube.com',
        connectedAt: now,
      };
    }

    case 'tiktok': {
      const body = new URLSearchParams({
        client_key: creds.clientId,
        client_secret: creds.clientSecret,
        code: params.code,
        grant_type: 'authorization_code',
        redirect_uri: redirectUri,
        code_verifier: params.codeVerifier || '',
      });
      const tokenRes = await fetchJsonSafe('https://open.tiktokapis.com/v2/oauth/token/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: body.toString(),
      });
      const accessToken = String(tokenRes.data['access_token'] || '');
      if (!tokenRes.ok || !accessToken) {
        throw new Error('Could not obtain TikTok access token.');
      }
      const meRes = await fetchJsonSafe(
        'https://open.tiktokapis.com/v2/user/info/?fields=open_id,display_name,username',
        { headers: { Authorization: `Bearer ${accessToken}` } }
      );
      const dataObj = (meRes.data['data'] && typeof meRes.data['data'] === 'object'
        ? (meRes.data['data'] as Record<string, unknown>)
        : {}) as Record<string, unknown>;
      const userObj = (dataObj['user'] && typeof dataObj['user'] === 'object'
        ? (dataObj['user'] as Record<string, unknown>)
        : {}) as Record<string, unknown>;
      const username = String(userObj['username'] || userObj['display_name'] || 'tiktok');
      return {
        platform: 'tiktok',
        accessToken,
        refreshToken: typeof tokenRes.data['refresh_token'] === 'string' ? tokenRes.data['refresh_token'] : undefined,
        externalUserId: String(userObj['open_id'] || ''),
        handle: `@${username.replace(/^@/, '')}`,
        displayName: String(userObj['display_name'] || username),
        profileUrl: `https://www.tiktok.com/@${username.replace(/^@/, '')}`,
        connectedAt: now,
      };
    }

    case 'pinterest': {
      const basic = Buffer.from(`${creds.clientId}:${creds.clientSecret}`).toString('base64');
      const body = new URLSearchParams({
        grant_type: 'authorization_code',
        code: params.code,
        redirect_uri: redirectUri,
      });
      const tokenRes = await fetchJsonSafe('https://api.pinterest.com/v5/oauth/token', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          Authorization: `Basic ${basic}`,
        },
        body: body.toString(),
      });
      const accessToken = String(tokenRes.data['access_token'] || '');
      if (!tokenRes.ok || !accessToken) {
        throw new Error('Could not obtain Pinterest access token.');
      }
      const meRes = await fetchJsonSafe('https://api.pinterest.com/v5/user_account', {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      const boardsRes = await fetchJsonSafe('https://api.pinterest.com/v5/boards?page_size=1', {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      const boardItems = Array.isArray(boardsRes.data['items'])
        ? (boardsRes.data['items'] as Array<Record<string, unknown>>)
        : [];
      const username = String(meRes.data['username'] || 'pinterest');
      return {
        platform: 'pinterest',
        accessToken,
        refreshToken: typeof tokenRes.data['refresh_token'] === 'string' ? tokenRes.data['refresh_token'] : undefined,
        boardId: boardItems[0] && typeof boardItems[0]['id'] === 'string' ? boardItems[0]['id'] : undefined,
        handle: `@${username}`,
        displayName: String(meRes.data['business_name'] || username),
        profileUrl: `https://www.pinterest.com/${username}/`,
        connectedAt: now,
      };
    }
  }
}

export async function publishToSinglePlatform(
  token: SocialTokenRecord | undefined,
  platform: SocialPlatformId,
  payload: { title: string; content: string; ctaUrl: string; mediaUrl: string }
): Promise<PlatformPublishResult> {
  if (!token) {
    return {
      platform,
      status: 'not_connected',
      error: `${SOCIAL_PLATFORM_DESCRIPTORS[platform].label} is not connected.`,
    };
  }

  const fullText = [payload.content.trim(), payload.ctaUrl.trim()].filter(Boolean).join('\n\n');
  const hasSafeMedia = Boolean(payload.mediaUrl && isSafePublicHttpUrl(payload.mediaUrl));
  const now = Date.now();

  try {
    switch (platform) {
      case 'facebook': {
        if (!token.pageId || !token.pageAccessToken) {
          return { platform, status: 'failed', error: 'Missing Facebook Page ID or access token.' };
        }
        const endpoint = hasSafeMedia
          ? `https://graph.facebook.com/v21.0/${encodeURIComponent(token.pageId)}/photos`
          : `https://graph.facebook.com/v21.0/${encodeURIComponent(token.pageId)}/feed`;
        const body = new URLSearchParams({
          access_token: token.pageAccessToken,
          ...(hasSafeMedia
            ? { url: payload.mediaUrl.trim(), message: fullText }
            : { message: fullText, ...(payload.ctaUrl && isSafePublicHttpUrl(payload.ctaUrl) ? { link: payload.ctaUrl.trim() } : {}) }),
        });
        const res = await fetchJsonSafe(endpoint, { method: 'POST', body });
        if (!res.ok) {
          return { platform, status: 'failed', error: `Facebook returned HTTP ${res.status}.` };
        }
        const extId = String(res.data['post_id'] || res.data['id'] || '');
        return {
          platform,
          status: 'published',
          externalId: extId,
          externalUrl: extId ? `https://www.facebook.com/${extId}` : token.profileUrl,
          publishedAt: now,
        };
      }

      case 'instagram': {
        if (!hasSafeMedia) {
          return {
            platform,
            status: 'requires_media',
            error: 'Add a public HTTPS image URL to publish directly to Instagram.',
          };
        }
        if (!token.igUserId || !token.pageAccessToken) {
          return { platform, status: 'failed', error: 'Missing linked Instagram Business account.' };
        }
        const containerRes = await fetchJsonSafe(
          `https://graph.facebook.com/v21.0/${encodeURIComponent(token.igUserId)}/media`,
          {
            method: 'POST',
            body: new URLSearchParams({
              image_url: payload.mediaUrl.trim(),
              caption: fullText,
              access_token: token.pageAccessToken,
            }),
          }
        );
        const creationId = String(containerRes.data['id'] || '');
        if (!containerRes.ok || !creationId) {
          return { platform, status: 'failed', error: `Instagram media container failed (HTTP ${containerRes.status}).` };
        }
        const pubRes = await fetchJsonSafe(
          `https://graph.facebook.com/v21.0/${encodeURIComponent(token.igUserId)}/media_publish`,
          {
            method: 'POST',
            body: new URLSearchParams({
              creation_id: creationId,
              access_token: token.pageAccessToken,
            }),
          }
        );
        if (!pubRes.ok) {
          return { platform, status: 'failed', error: `Instagram publish failed (HTTP ${pubRes.status}).` };
        }
        return {
          platform,
          status: 'published',
          externalId: String(pubRes.data['id'] || ''),
          externalUrl: token.profileUrl,
          publishedAt: now,
        };
      }

      case 'linkedin': {
        if (!token.externalUserId) {
          return { platform, status: 'failed', error: 'Missing LinkedIn member ID. Reconnect account.' };
        }
        const shareContent =
          payload.ctaUrl && isSafePublicHttpUrl(payload.ctaUrl)
            ? {
                shareCommentary: { text: payload.content.trim() },
                shareMediaCategory: 'ARTICLE',
                media: [
                  {
                    status: 'READY',
                    originalUrl: payload.ctaUrl.trim(),
                    title: { text: payload.title.trim() || 'Akshar Update' },
                  },
                ],
              }
            : {
                shareCommentary: { text: payload.content.trim() },
                shareMediaCategory: 'NONE',
              };
        const res = await fetchJsonSafe('https://api.linkedin.com/v2/ugcPosts', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token.accessToken}`,
            'Content-Type': 'application/json',
            'X-Restli-Protocol-Version': '2.0.0',
          },
          body: JSON.stringify({
            author: `urn:li:person:${token.externalUserId}`,
            lifecycleState: 'PUBLISHED',
            specificContent: { 'com.linkedin.ugc.ShareContent': shareContent },
            visibility: { 'com.linkedin.ugc.MemberNetworkVisibility': 'PUBLIC' },
          }),
        });
        if (!res.ok) {
          return { platform, status: 'failed', error: `LinkedIn returned HTTP ${res.status}.` };
        }
        const extId = String(res.data['id'] || '');
        return {
          platform,
          status: 'published',
          externalId: extId,
          externalUrl: extId ? `https://www.linkedin.com/feed/update/${encodeURIComponent(extId)}/` : token.profileUrl,
          publishedAt: now,
        };
      }

      case 'x': {
        const tweetText = fullText.slice(0, 280);
        const res = await fetchJsonSafe('https://api.twitter.com/2/tweets', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token.accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ text: tweetText }),
        });
        if (!res.ok) {
          return { platform, status: 'failed', error: `X returned HTTP ${res.status}.` };
        }
        const dataObj = (res.data['data'] && typeof res.data['data'] === 'object'
          ? (res.data['data'] as Record<string, unknown>)
          : {}) as Record<string, unknown>;
        const extId = String(dataObj['id'] || '');
        return {
          platform,
          status: 'published',
          externalId: extId,
          externalUrl: extId ? `${token.profileUrl}/status/${extId}` : token.profileUrl,
          publishedAt: now,
        };
      }

      case 'threads': {
        if (!token.externalUserId) {
          return { platform, status: 'failed', error: 'Missing Threads user ID. Reconnect account.' };
        }
        const params = new URLSearchParams({
          media_type: hasSafeMedia ? 'IMAGE' : 'TEXT',
          text: fullText.slice(0, 500),
          access_token: token.accessToken,
        });
        if (hasSafeMedia) params.set('image_url', payload.mediaUrl.trim());
        const createRes = await fetchJsonSafe(
          `https://graph.threads.net/v1.0/${encodeURIComponent(token.externalUserId)}/threads`,
          { method: 'POST', body: params }
        );
        const creationId = String(createRes.data['id'] || '');
        if (!createRes.ok || !creationId) {
          return { platform, status: 'failed', error: `Threads container failed (HTTP ${createRes.status}).` };
        }
        const pubRes = await fetchJsonSafe(
          `https://graph.threads.net/v1.0/${encodeURIComponent(token.externalUserId)}/threads_publish`,
          {
            method: 'POST',
            body: new URLSearchParams({ creation_id: creationId, access_token: token.accessToken }),
          }
        );
        if (!pubRes.ok) {
          return { platform, status: 'failed', error: `Threads publish failed (HTTP ${pubRes.status}).` };
        }
        return {
          platform,
          status: 'published',
          externalId: String(pubRes.data['id'] || ''),
          externalUrl: token.profileUrl,
          publishedAt: now,
        };
      }

      case 'pinterest': {
        if (!hasSafeMedia) {
          return {
            platform,
            status: 'requires_media',
            error: 'Add a public HTTPS image URL to publish a Pin to Pinterest.',
          };
        }
        if (!token.boardId) {
          return { platform, status: 'failed', error: 'Create at least one Pinterest board and reconnect.' };
        }
        const res = await fetchJsonSafe('https://api.pinterest.com/v5/pins', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token.accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            board_id: token.boardId,
            title: payload.title.slice(0, 100),
            description: payload.content.slice(0, 500),
            ...(payload.ctaUrl && isSafePublicHttpUrl(payload.ctaUrl) ? { link: payload.ctaUrl.trim() } : {}),
            media_source: {
              source_type: 'image_url',
              url: payload.mediaUrl.trim(),
            },
          }),
        });
        if (!res.ok) {
          return { platform, status: 'failed', error: `Pinterest returned HTTP ${res.status}.` };
        }
        const extId = String(res.data['id'] || '');
        return {
          platform,
          status: 'published',
          externalId: extId,
          externalUrl: extId ? `https://www.pinterest.com/pin/${extId}/` : token.profileUrl,
          publishedAt: now,
        };
      }

      case 'tiktok': {
        if (!hasSafeMedia) {
          return {
            platform,
            status: 'requires_media',
            error: 'Add a public HTTPS video URL to publish directly to TikTok.',
          };
        }
        const res = await fetchJsonSafe('https://open.tiktokapis.com/v2/post/publish/video/init/', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token.accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            post_info: {
              title: `${payload.title} — ${payload.content}`.slice(0, 150),
              privacy_level: 'PUBLIC_TO_EVERYONE',
            },
            source_info: {
              source: 'PULL_FROM_URL',
              video_url: payload.mediaUrl.trim(),
            },
          }),
        });
        if (!res.ok) {
          return { platform, status: 'failed', error: `TikTok returned HTTP ${res.status}.` };
        }
        const dataObj = (res.data['data'] && typeof res.data['data'] === 'object'
          ? (res.data['data'] as Record<string, unknown>)
          : {}) as Record<string, unknown>;
        return {
          platform,
          status: 'published',
          externalId: String(dataObj['publish_id'] || ''),
          externalUrl: token.profileUrl,
          publishedAt: now,
        };
      }

      case 'youtube': {
        return {
          platform,
          status: 'requires_media',
          error: 'YouTube video files must be uploaded in YouTube Studio. Channel insights are synced live.',
        };
      }
    }
  } catch (err) {
    return {
      platform,
      status: 'failed',
      error: err instanceof Error ? err.message.slice(0, 160) : 'Network error publishing post.',
    };
  }
}

export async function fetchPlatformInsight(
  platform: SocialPlatformId,
  token: SocialTokenRecord | undefined
): Promise<SocialAccountInsight> {
  const now = Date.now();
  if (!token) {
    return {
      platform,
      connected: false,
      handle: '',
      displayName: SOCIAL_PLATFORM_DESCRIPTORS[platform].label,
      followers: null,
      following: null,
      postsCount: null,
      impressions: null,
      reach: null,
      views: null,
      engagements: null,
      fetchedAt: null,
      note: 'Connect account to pull live insights.',
    };
  }

  try {
    switch (platform) {
      case 'youtube': {
        const res = await fetchJsonSafe(
          'https://www.googleapis.com/youtube/v3/channels?part=snippet,statistics&mine=true',
          { headers: { Authorization: `Bearer ${token.accessToken}` } }
        );
        const items = Array.isArray(res.data['items'])
          ? (res.data['items'] as Array<Record<string, unknown>>)
          : [];
        const stats = (items[0]?.['statistics'] && typeof items[0]['statistics'] === 'object'
          ? items[0]['statistics']
          : {}) as Record<string, unknown>;
        return {
          platform,
          connected: true,
          handle: token.handle,
          displayName: token.displayName,
          followers: stats['subscriberCount'] !== undefined ? Number(stats['subscriberCount']) : null,
          following: null,
          postsCount: stats['videoCount'] !== undefined ? Number(stats['videoCount']) : null,
          impressions: null,
          reach: null,
          views: stats['viewCount'] !== undefined ? Number(stats['viewCount']) : null,
          engagements: null,
          fetchedAt: now,
        };
      }

      case 'x': {
        const res = await fetchJsonSafe('https://api.twitter.com/2/users/me?user.fields=public_metrics', {
          headers: { Authorization: `Bearer ${token.accessToken}` },
        });
        const dataObj = (res.data['data'] && typeof res.data['data'] === 'object'
          ? (res.data['data'] as Record<string, unknown>)
          : {}) as Record<string, unknown>;
        const pm = (dataObj['public_metrics'] && typeof dataObj['public_metrics'] === 'object'
          ? dataObj['public_metrics']
          : {}) as Record<string, unknown>;
        return {
          platform,
          connected: true,
          handle: token.handle,
          displayName: token.displayName,
          followers: typeof pm['followers_count'] === 'number' ? pm['followers_count'] : null,
          following: typeof pm['following_count'] === 'number' ? pm['following_count'] : null,
          postsCount: typeof pm['tweet_count'] === 'number' ? pm['tweet_count'] : null,
          impressions: null,
          reach: null,
          views: null,
          engagements: typeof pm['like_count'] === 'number' ? pm['like_count'] : null,
          fetchedAt: now,
        };
      }

      case 'facebook': {
        if (!token.pageId || !token.pageAccessToken) {
          throw new Error('Missing Facebook Page token.');
        }
        const pageRes = await fetchJsonSafe(
          `https://graph.facebook.com/v21.0/${encodeURIComponent(token.pageId)}?fields=followers_count,fan_count&access_token=${encodeURIComponent(token.pageAccessToken)}`
        );
        const insRes = await fetchJsonSafe(
          `https://graph.facebook.com/v21.0/${encodeURIComponent(token.pageId)}/insights?metric=page_impressions_unique,page_post_engagements&period=day&access_token=${encodeURIComponent(token.pageAccessToken)}`
        );
        const insArr = Array.isArray(insRes.data['data'])
          ? (insRes.data['data'] as Array<Record<string, unknown>>)
          : [];
        const extractMetric = (name: string): number | null => {
          const found = insArr.find((m) => m['name'] === name);
          const values = Array.isArray(found?.['values'])
            ? (found['values'] as Array<Record<string, unknown>>)
            : [];
          const val = values[values.length - 1]?.['value'];
          return typeof val === 'number' ? val : null;
        };
        return {
          platform,
          connected: true,
          handle: token.handle,
          displayName: token.displayName,
          followers:
            typeof pageRes.data['followers_count'] === 'number'
              ? pageRes.data['followers_count']
              : typeof pageRes.data['fan_count'] === 'number'
                ? pageRes.data['fan_count']
                : null,
          following: null,
          postsCount: null,
          impressions: null,
          reach: extractMetric('page_impressions_unique'),
          views: null,
          engagements: extractMetric('page_post_engagements'),
          fetchedAt: now,
        };
      }

      case 'instagram': {
        if (!token.igUserId || !token.pageAccessToken) {
          throw new Error('Missing Instagram Business ID.');
        }
        const profileRes = await fetchJsonSafe(
          `https://graph.facebook.com/v21.0/${encodeURIComponent(token.igUserId)}?fields=followers_count,follows_count,media_count&access_token=${encodeURIComponent(token.pageAccessToken)}`
        );
        const insRes = await fetchJsonSafe(
          `https://graph.facebook.com/v21.0/${encodeURIComponent(token.igUserId)}/insights?metric=reach,profile_views&period=day&access_token=${encodeURIComponent(token.pageAccessToken)}`
        );
        const insArr = Array.isArray(insRes.data['data'])
          ? (insRes.data['data'] as Array<Record<string, unknown>>)
          : [];
        const extractIg = (name: string): number | null => {
          const found = insArr.find((m) => m['name'] === name);
          const values = Array.isArray(found?.['values'])
            ? (found['values'] as Array<Record<string, unknown>>)
            : [];
          const val = values[values.length - 1]?.['value'];
          return typeof val === 'number' ? val : null;
        };
        return {
          platform,
          connected: true,
          handle: token.handle,
          displayName: token.displayName,
          followers: typeof profileRes.data['followers_count'] === 'number' ? profileRes.data['followers_count'] : null,
          following: typeof profileRes.data['follows_count'] === 'number' ? profileRes.data['follows_count'] : null,
          postsCount: typeof profileRes.data['media_count'] === 'number' ? profileRes.data['media_count'] : null,
          impressions: null,
          reach: extractIg('reach'),
          views: extractIg('profile_views'),
          engagements: null,
          fetchedAt: now,
        };
      }

      case 'tiktok': {
        const res = await fetchJsonSafe(
          'https://open.tiktokapis.com/v2/user/info/?fields=follower_count,following_count,likes_count,video_count',
          { headers: { Authorization: `Bearer ${token.accessToken}` } }
        );
        const dataObj = (res.data['data'] && typeof res.data['data'] === 'object'
          ? (res.data['data'] as Record<string, unknown>)
          : {}) as Record<string, unknown>;
        const userObj = (dataObj['user'] && typeof dataObj['user'] === 'object'
          ? (dataObj['user'] as Record<string, unknown>)
          : {}) as Record<string, unknown>;
        return {
          platform,
          connected: true,
          handle: token.handle,
          displayName: token.displayName,
          followers: typeof userObj['follower_count'] === 'number' ? userObj['follower_count'] : null,
          following: typeof userObj['following_count'] === 'number' ? userObj['following_count'] : null,
          postsCount: typeof userObj['video_count'] === 'number' ? userObj['video_count'] : null,
          impressions: null,
          reach: null,
          views: null,
          engagements: typeof userObj['likes_count'] === 'number' ? userObj['likes_count'] : null,
          fetchedAt: now,
        };
      }

      case 'pinterest': {
        const res = await fetchJsonSafe('https://api.pinterest.com/v5/user_account', {
          headers: { Authorization: `Bearer ${token.accessToken}` },
        });
        return {
          platform,
          connected: true,
          handle: token.handle,
          displayName: token.displayName,
          followers: typeof res.data['follower_count'] === 'number' ? res.data['follower_count'] : null,
          following: typeof res.data['following_count'] === 'number' ? res.data['following_count'] : null,
          postsCount: typeof res.data['pin_count'] === 'number' ? res.data['pin_count'] : null,
          impressions: null,
          reach: null,
          views: typeof res.data['monthly_views'] === 'number' ? res.data['monthly_views'] : null,
          engagements: null,
          fetchedAt: now,
        };
      }

      case 'threads': {
        if (!token.externalUserId) throw new Error('Missing Threads user ID.');
        const res = await fetchJsonSafe(
          `https://graph.threads.net/v1.0/${encodeURIComponent(token.externalUserId)}/threads_insights?metric=views,likes,replies,reposts,followers_count&access_token=${encodeURIComponent(token.accessToken)}`
        );
        const insArr = Array.isArray(res.data['data'])
          ? (res.data['data'] as Array<Record<string, unknown>>)
          : [];
        const getVal = (name: string): number | null => {
          const item = insArr.find((m) => m['name'] === name);
          const total = item?.['total_value'] as Record<string, unknown> | undefined;
          return typeof total?.['value'] === 'number' ? total['value'] : null;
        };
        const likes = getVal('likes') ?? 0;
        const replies = getVal('replies') ?? 0;
        const reposts = getVal('reposts') ?? 0;
        return {
          platform,
          connected: true,
          handle: token.handle,
          displayName: token.displayName,
          followers: getVal('followers_count'),
          following: null,
          postsCount: null,
          impressions: null,
          reach: null,
          views: getVal('views'),
          engagements: likes + replies + reposts > 0 ? likes + replies + reposts : null,
          fetchedAt: now,
        };
      }

      case 'linkedin': {
        return {
          platform,
          connected: true,
          handle: token.handle,
          displayName: token.displayName,
          followers: null,
          following: null,
          postsCount: null,
          impressions: null,
          reach: null,
          views: null,
          engagements: null,
          fetchedAt: now,
          note: 'Connected for publishing. LinkedIn organization analytics requires Marketing Developer Platform approval.',
        };
      }
    }
  } catch (err) {
    return {
      platform,
      connected: true,
      handle: token.handle,
      displayName: token.displayName,
      followers: null,
      following: null,
      postsCount: null,
      impressions: null,
      reach: null,
      views: null,
      engagements: null,
      fetchedAt: now,
      note: err instanceof Error ? err.message.slice(0, 140) : 'Could not refresh live insights right now.',
    };
  }
}

export const publishRequestSchema = z.object({
  postId: z.string().trim().min(1).max(128).optional().default('manual'),
  title: z.string().trim().max(200).optional().default(''),
  content: z.string().trim().min(1).max(5000),
  ctaUrl: z.string().trim().max(1000).optional().default(''),
  mediaUrl: z.string().trim().max(1000).optional().default(''),
  platforms: z
    .array(z.enum(['instagram', 'facebook', 'linkedin', 'x', 'youtube', 'tiktok', 'pinterest', 'threads']))
    .min(1)
    .max(8),
});

export const scheduleRequestSchema = publishRequestSchema.extend({
  postId: z.string().trim().min(1).max(128),
  scheduledForMs: z.number().finite().positive(),
});

export function queueScheduledPostJob(job: Omit<ScheduledPostJob, 'status' | 'results' | 'updatedAt'>): ScheduledPostJob {
  while (scheduledJobs.size >= MAX_SCHEDULED_JOBS) {
    const oldest = scheduledJobs.keys().next().value;
    if (!oldest) break;
    scheduledJobs.delete(oldest);
  }
  const entry: ScheduledPostJob = {
    ...job,
    status: 'queued',
    results: [],
    updatedAt: Date.now(),
  };
  scheduledJobs.set(job.postId, entry);
  return entry;
}

export function cancelScheduledPostJob(postId: string, userUid: string): boolean {
  const existing = scheduledJobs.get(postId);
  if (!existing || existing.userUid !== userUid) return false;
  return scheduledJobs.delete(postId);
}

export function listScheduledJobsForUser(userUid: string): ScheduledPostJob[] {
  return Array.from(scheduledJobs.values())
    .filter((j) => j.userUid === userUid)
    .sort((a, b) => a.scheduledForMs - b.scheduledForMs);
}

export async function runDueScheduledJobs(): Promise<void> {
  const now = Date.now();
  for (const job of scheduledJobs.values()) {
    if (job.status !== 'queued' || job.scheduledForMs > now) continue;
    job.status = 'running';
    job.updatedAt = now;
    const session = sessions.get(job.sessionId);
    const results = await Promise.all(
      job.platforms.map((platform: SocialPlatformId) =>
        publishToSinglePlatform(session?.tokens?.[platform], platform, {
          title: job.title,
          content: job.content,
          ctaUrl: job.ctaUrl,
          mediaUrl: job.mediaUrl,
        })
      )
    );
    job.results = results;
    job.status = 'completed';
    job.updatedAt = Date.now();
  }
}

export function startSocialScheduler(): void {
  if (globalStore.__aksharSocialSchedulerStarted) return;
  globalStore.__aksharSocialSchedulerStarted = true;
  const timer = setInterval(() => {
    void runDueScheduledJobs();
  }, 30_000);
  if (typeof timer.unref === 'function') timer.unref();
}

export function renderOAuthCallbackHtml(
  success: boolean,
  platform: SocialPlatformId | '',
  errorMessage?: string
): string {
  const payload = success
    ? { type: 'OAUTH_AUTH_SUCCESS', platform }
    : { type: 'OAUTH_AUTH_ERROR', platform, error: errorMessage || 'Authentication failed.' };
  const safeJson = JSON.stringify(payload).replace(/</g, '\\u003c');
  const statusText = success
    ? 'Social account connected. This window will close automatically.'
    : 'Connection could not be completed. You can close this window and try again.';

  return `<!doctype html>
<html>
  <head><meta charset="utf-8" /><title>Social Account Connection</title></head>
  <body style="font-family:system-ui,sans-serif;padding:2rem;color:#0A0A0A;background:#FAF9F6;">
    <script>
      (function () {
        var msg = ${safeJson};
        if (window.opener) {
          window.opener.postMessage(msg, window.location.origin);
          window.close();
        } else {
          window.location.href = '/';
        }
      })();
    </script>
    <p>${statusText}</p>
  </body>
</html>`;
}
