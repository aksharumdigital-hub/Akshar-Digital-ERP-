import type {
  CalendarMeeting,
  DriveFileItem,
  GmailSummary,
  MeetSpaceResult,
} from '../types/crm';
import { buildMimeEmail } from './domain';

export class WorkspaceApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'WorkspaceApiError';
    this.status = status;
  }
}

async function workspaceFetch<T>(
  url: string,
  token: string,
  init: RequestInit = {}
): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${token}`);
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(url, { ...init, headers });
  if (res.status === 401) {
    throw new WorkspaceApiError('Your Google session expired. Please reconnect your account.', 401);
  }
  if (!res.ok) {
    let detail = res.statusText;
    try {
      const payload = await res.json();
      detail = payload?.error?.message || detail;
    } catch {
      // ignore json parse failure
    }
    throw new WorkspaceApiError(detail || `Google API request failed (${res.status})`, res.status);
  }
  if (res.status === 204) {
    return undefined as T;
  }
  return res.json() as Promise<T>;
}

// --- Google Calendar API v3 ---

interface RawCalendarEvent {
  id: string;
  summary?: string;
  description?: string;
  start?: { dateTime?: string; date?: string };
  end?: { dateTime?: string; date?: string };
  location?: string;
  hangoutLink?: string;
  htmlLink?: string;
  conferenceData?: { entryPoints?: { entryPointType?: string; uri?: string }[] };
  attendees?: { email: string; displayName?: string; responseStatus?: string }[];
  organizer?: { email?: string };
}

function mapCalendarEvent(ev: RawCalendarEvent): CalendarMeeting {
  const meetEntry = ev.conferenceData?.entryPoints?.find((e) => e.entryPointType === 'video');
  return {
    id: ev.id,
    summary: ev.summary || '(No title)',
    description: ev.description,
    start: ev.start?.dateTime || ev.start?.date || '',
    end: ev.end?.dateTime || ev.end?.date || '',
    isAllDay: Boolean(ev.start?.date && !ev.start?.dateTime),
    location: ev.location,
    meetLink: ev.hangoutLink || meetEntry?.uri,
    htmlLink: ev.htmlLink,
    attendees: ev.attendees || [],
    organizerEmail: ev.organizer?.email,
  };
}

export async function listCalendarEvents(
  token: string,
  options: { timeMinIso?: string; maxResults?: number } = {}
): Promise<CalendarMeeting[]> {
  const timeMin = options.timeMinIso || new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const maxResults = options.maxResults ?? 25;
  const params = new URLSearchParams({
    singleEvents: 'true',
    orderBy: 'startTime',
    timeMin,
    maxResults: String(maxResults),
  });
  const data = await workspaceFetch<{ items?: RawCalendarEvent[] }>(
    `https://www.googleapis.com/calendar/v3/calendars/primary/events?${params.toString()}`,
    token
  );
  return (data.items || []).map(mapCalendarEvent);
}

export async function createCalendarMeeting(
  token: string,
  input: {
    summary: string;
    description: string;
    startIso: string;
    endIso: string;
    attendeeEmails: string[];
    includeGoogleMeet: boolean;
  }
): Promise<CalendarMeeting> {
  const body: Record<string, unknown> = {
    summary: input.summary,
    description: input.description,
    start: { dateTime: input.startIso },
    end: { dateTime: input.endIso },
    attendees: input.attendeeEmails.filter(Boolean).map((email) => ({ email })),
  };

  if (input.includeGoogleMeet) {
    body.conferenceData = {
      createRequest: {
        requestId: `akshar-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        conferenceSolutionKey: { type: 'hangoutsMeet' },
      },
    };
  }

  const query = input.includeGoogleMeet ? '?conferenceDataVersion=1&sendUpdates=all' : '?sendUpdates=all';
  const created = await workspaceFetch<RawCalendarEvent>(
    `https://www.googleapis.com/calendar/v3/calendars/primary/events${query}`,
    token,
    { method: 'POST', body: JSON.stringify(body) }
  );
  return mapCalendarEvent(created);
}

export async function deleteCalendarEvent(token: string, eventId: string): Promise<void> {
  await workspaceFetch<void>(
    `https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(eventId)}`,
    token,
    { method: 'DELETE' }
  );
}

// --- Google Meet API v2 ---

export async function createMeetSpace(token: string): Promise<MeetSpaceResult> {
  return workspaceFetch<MeetSpaceResult>('https://meet.googleapis.com/v2/spaces', token, {
    method: 'POST',
    body: JSON.stringify({}),
  });
}

// --- Gmail API v1 ---

interface RawGmailMessage {
  id: string;
  threadId: string;
  snippet?: string;
  labelIds?: string[];
  payload?: {
    mimeType?: string;
    headers?: { name: string; value: string }[];
    body?: { data?: string };
    parts?: RawGmailPart[];
  };
}

interface RawGmailPart {
  mimeType?: string;
  body?: { data?: string };
  parts?: RawGmailPart[];
}

function decodeBase64Url(data?: string): string {
  if (!data) return '';
  try {
    const normalized = data.replace(/-/g, '+').replace(/_/g, '/');
    const binary = atob(normalized);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new TextDecoder().decode(bytes);
  } catch {
    return '';
  }
}

function extractPlainText(payload?: RawGmailMessage['payload']): string {
  if (!payload) return '';
  if (payload.mimeType === 'text/plain' && payload.body?.data) {
    return decodeBase64Url(payload.body.data);
  }
  const searchParts = (parts?: RawGmailPart[]): string => {
    if (!parts) return '';
    for (const part of parts) {
      if (part.mimeType === 'text/plain' && part.body?.data) {
        return decodeBase64Url(part.body.data);
      }
      if (part.parts) {
        const nested = searchParts(part.parts);
        if (nested) return nested;
      }
    }
    return '';
  };
  return searchParts(payload.parts) || decodeBase64Url(payload.body?.data);
}

function getHeader(headers: { name: string; value: string }[] | undefined, name: string): string {
  if (!headers) return '';
  return headers.find((h) => h.name.toLowerCase() === name.toLowerCase())?.value || '';
}

export async function listGmailMessages(
  token: string,
  options: { maxResults?: number; query?: string } = {}
): Promise<GmailSummary[]> {
  const params = new URLSearchParams({
    maxResults: String(options.maxResults ?? 15),
  });
  if (options.query?.trim()) {
    params.set('q', options.query.trim());
  }

  const list = await workspaceFetch<{ messages?: { id: string; threadId: string }[] }>(
    `https://gmail.googleapis.com/gmail/v1/users/me/messages?${params.toString()}`,
    token
  );
  const refs = list.messages || [];
  if (refs.length === 0) return [];

  const details = await Promise.all(
    refs.slice(0, 12).map((ref) =>
      workspaceFetch<RawGmailMessage>(
        `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(ref.id)}?format=full`,
        token
      ).catch(() => null)
    )
  );

  return details
    .filter((msg): msg is RawGmailMessage => Boolean(msg))
    .map((msg) => {
      const headers = msg.payload?.headers;
      const bodyText = extractPlainText(msg.payload).trim() || msg.snippet || '';
      return {
        id: msg.id,
        threadId: msg.threadId,
        subject: getHeader(headers, 'Subject') || '(No subject)',
        from: getHeader(headers, 'From') || 'Unknown sender',
        to: getHeader(headers, 'To'),
        date: getHeader(headers, 'Date'),
        snippet: msg.snippet || '',
        bodyText,
        unread: Boolean(msg.labelIds?.includes('UNREAD')),
      };
    });
}

export async function sendGmailMessage(
  token: string,
  input: { to: string; subject: string; body: string; threadId?: string }
): Promise<{ id: string; threadId: string }> {
  const raw = buildMimeEmail({ to: input.to, subject: input.subject, body: input.body });
  const payload: Record<string, string> = { raw };
  if (input.threadId) {
    payload.threadId = input.threadId;
  }
  return workspaceFetch<{ id: string; threadId: string }>(
    'https://gmail.googleapis.com/gmail/v1/users/me/messages/send',
    token,
    { method: 'POST', body: JSON.stringify(payload) }
  );
}

// --- Google Drive API v3 ---

export async function listDriveFiles(
  token: string,
  options: { search?: string; mimeFilter?: string; pageSize?: number } = {}
): Promise<DriveFileItem[]> {
  const clauses = ['trashed = false'];
  if (options.search?.trim()) {
    const escaped = options.search.trim().replace(/\\/g, '\\\\').replace(/'/g, "\\'");
    clauses.push(`name contains '${escaped}'`);
  }
  if (options.mimeFilter && options.mimeFilter !== 'all') {
    clauses.push(`mimeType = '${options.mimeFilter}'`);
  }
  const params = new URLSearchParams({
    pageSize: String(options.pageSize ?? 25),
    fields: 'files(id,name,mimeType,modifiedTime,size,webViewLink,owners(displayName,emailAddress))',
    orderBy: 'modifiedTime desc',
    q: clauses.join(' and '),
  });
  const data = await workspaceFetch<{ files?: DriveFileItem[] }>(
    `https://www.googleapis.com/drive/v3/files?${params.toString()}`,
    token
  );
  return data.files || [];
}

export async function saveTextFileToDrive(
  token: string,
  input: { name: string; content: string; mimeType?: string }
): Promise<DriveFileItem> {
  const boundary = `akshar_boundary_${Date.now()}`;
  const metadata = {
    name: input.name,
    mimeType: 'application/vnd.google-apps.document',
  };
  const bodyMime = input.mimeType || 'text/plain; charset=UTF-8';
  const multipartBody = [
    `--${boundary}`,
    'Content-Type: application/json; charset=UTF-8',
    '',
    JSON.stringify(metadata),
    `--${boundary}`,
    `Content-Type: ${bodyMime}`,
    '',
    input.content,
    `--${boundary}--`,
  ].join('\r\n');

  const res = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,mimeType,modifiedTime,webViewLink',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body: multipartBody,
    }
  );
  if (res.status === 401) {
    throw new WorkspaceApiError('Your Google session expired. Please reconnect your account.', 401);
  }
  if (!res.ok) {
    throw new WorkspaceApiError(`Failed to save file to Google Drive (${res.status}).`, res.status);
  }
  return res.json() as Promise<DriveFileItem>;
}
