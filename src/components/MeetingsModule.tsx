import { useEffect, useState, type FormEvent } from 'react';
import { Calendar, Copy, ExternalLink, Plus, RefreshCw, Trash2, Video, X } from 'lucide-react';
import type { CalendarMeeting, Lead, MeetSpaceResult } from '../types/crm';

interface MeetingsModuleProps {
  meetings: CalendarMeeting[];
  loading: boolean;
  error: string | null;
  lastMeetSpace: MeetSpaceResult | null;
  prefillLead: Lead | null;
  onClearPrefill: () => void;
  onRefresh: () => void;
  onCreateInstantMeet: () => void;
  onScheduleMeetingRequest: (input: {
    summary: string;
    description: string;
    startIso: string;
    endIso: string;
    attendeeEmails: string[];
    includeGoogleMeet: boolean;
    linkedLeadId?: string;
    linkedLeadTitle?: string;
  }) => void;
  onDeleteMeetingRequest: (meeting: CalendarMeeting) => void;
  onReconnect: () => void;
}

export function MeetingsModule({
  meetings,
  loading,
  error,
  lastMeetSpace,
  prefillLead,
  onClearPrefill,
  onRefresh,
  onCreateInstantMeet,
  onScheduleMeetingRequest,
  onDeleteMeetingRequest,
  onReconnect,
}: MeetingsModuleProps) {
  const [showSchedule, setShowSchedule] = useState(false);
  const [summary, setSummary] = useState('');
  const [description, setDescription] = useState('');
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [startTime, setStartTime] = useState('11:00');
  const [endTime, setEndTime] = useState('11:45');
  const [attendeesRaw, setAttendeesRaw] = useState('');
  const [includeGoogleMeet, setIncludeGoogleMeet] = useState(true);
  const [linkedLeadId, setLinkedLeadId] = useState<string | undefined>(undefined);
  const [linkedLeadTitle, setLinkedLeadTitle] = useState<string | undefined>(undefined);
  const [copiedCode, setCopiedCode] = useState(false);

  useEffect(() => {
    if (!prefillLead) return;
    setSummary(`Discovery call — ${prefillLead.company}`);
    setDescription(`Opportunity: ${prefillLead.title}\nService: ${prefillLead.serviceType}`);
    setAttendeesRaw(prefillLead.contactEmail || '');
    setIncludeGoogleMeet(true);
    setLinkedLeadId(prefillLead.id);
    setLinkedLeadTitle(prefillLead.title);
    setShowSchedule(true);
    onClearPrefill();
  }, [prefillLead, onClearPrefill]);

  const handleSchedule = (e: FormEvent) => {
    e.preventDefault();
    if (!summary.trim() || !date || !startTime || !endTime) return;
    const startIso = new Date(`${date}T${startTime}:00`).toISOString();
    const endIso = new Date(`${date}T${endTime}:00`).toISOString();
    const attendeeEmails = attendeesRaw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    onScheduleMeetingRequest({
      summary: summary.trim(),
      description: description.trim(),
      startIso,
      endIso,
      attendeeEmails,
      includeGoogleMeet,
      linkedLeadId,
      linkedLeadTitle,
    });
    setShowSchedule(false);
    setSummary('');
    setDescription('');
    setAttendeesRaw('');
    setLinkedLeadId(undefined);
    setLinkedLeadTitle(undefined);
  };

  const handleCopyMeetLink = async () => {
    if (!lastMeetSpace?.meetingUri) return;
    try {
      await navigator.clipboard.writeText(lastMeetSpace.meetingUri);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      // clipboard unavailable
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#0A0A0A]">
            Meetings
          </h1>
          <p className="mt-1 text-sm text-[#687080]">
            Google Calendar schedule and instant Google Meet spaces
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onCreateInstantMeet}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-[#0A0A0A] bg-white border border-[#D0D5DD] hover:bg-[#F7F7F5] rounded-md transition-colors whitespace-nowrap"
          >
            <Video className="w-4 h-4" />
            Instant Meet room
          </button>
          <button
            type="button"
            onClick={() => setShowSchedule(true)}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#0A0A0A] hover:bg-[#222222] rounded-md transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Schedule meeting
          </button>
        </div>
      </div>

      {lastMeetSpace && (
        <section className="bg-white border border-[#E5E5E2] rounded-lg p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-[#16A34A]">Google Meet room ready</p>
            <p className="mt-1 text-sm font-mono text-[#0A0A0A] break-all">
              {lastMeetSpace.meetingUri}
            </p>
            {lastMeetSpace.meetingCode && (
              <p className="mt-0.5 text-xs text-[#687080]">Code: {lastMeetSpace.meetingCode}</p>
            )}
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => void handleCopyMeetLink()}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#0A0A0A] border border-[#D0D5DD] rounded-md hover:bg-[#F7F7F5]"
            >
              <Copy className="w-3.5 h-3.5" />
              {copiedCode ? 'Copied' : 'Copy link'}
            </button>
            <a
              href={lastMeetSpace.meetingUri}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#0A0A0A] hover:bg-[#222222] rounded-md"
            >
              Join Meet
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </section>
      )}

      <section className="bg-white border border-[#E5E5E2] rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E5E5E2] flex items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-[#0A0A0A]">Upcoming events</h2>
            <p className="text-xs text-[#687080] mt-0.5">Synced live from your primary Google Calendar</p>
          </div>
          <button
            type="button"
            onClick={onRefresh}
            aria-label="Refresh meetings"
            className="p-2 text-[#525866] hover:text-[#0A0A0A] rounded-md hover:bg-[#F7F7F5]"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>

        {error ? (
          <div className="p-8 space-y-3">
            <p className="text-sm text-[#B91C1C]">{error}</p>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onRefresh}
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
        ) : loading ? (
          <div className="p-6 space-y-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="animate-pulse space-y-2 pb-3 border-b border-[#E5E5E2] last:border-b-0">
                <div className="h-4 w-1/2 bg-[#ECEEF1] rounded" />
                <div className="h-3 w-1/3 bg-[#F2F4F7] rounded" />
              </div>
            ))}
          </div>
        ) : meetings.length === 0 ? (
          <div className="py-14 px-6 text-center">
            <Calendar className="w-6 h-6 text-[#687080] mx-auto" aria-hidden="true" />
            <p className="mt-2.5 text-sm font-medium text-[#0A0A0A]">No upcoming meetings</p>
            <p className="mt-1 text-sm text-[#687080]">
              Schedule a client call with Google Meet attached or create an instant room.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-[#E5E5E2]">
            {meetings.map((meeting) => {
              const startText = meeting.start
                ? meeting.isAllDay
                  ? `${meeting.start} · All day`
                  : new Intl.DateTimeFormat('en-US', {
                      weekday: 'short',
                      month: 'short',
                      day: 'numeric',
                      hour: 'numeric',
                      minute: '2-digit',
                    }).format(new Date(meeting.start))
                : 'TBD';
              return (
                <li
                  key={meeting.id}
                  className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-[#F7F7F5] transition-colors"
                >
                  <div className="min-w-0 space-y-1">
                    <h3 className="text-sm font-semibold text-[#0A0A0A]">{meeting.summary}</h3>
                    <p className="text-xs text-[#687080] tabular-nums">
                      {startText}
                      {meeting.attendees.length > 0 && ` · ${meeting.attendees.map((a) => a.email).join(', ')}`}
                    </p>
                    {meeting.description && (
                      <p className="text-xs text-[#525866] line-clamp-2">{meeting.description}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {meeting.meetLink && (
                      <a
                        href={meeting.meetLink}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#0A0A0A] bg-[#FFF8D6] hover:bg-[#FECD04]/50 rounded-md transition-colors whitespace-nowrap"
                      >
                        <Video className="w-3.5 h-3.5" />
                        Join Meet
                      </a>
                    )}
                    {meeting.htmlLink && (
                      <a
                        href={meeting.htmlLink}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#525866] hover:text-[#0A0A0A] border border-[#E5E5E2] rounded-md whitespace-nowrap"
                      >
                        Calendar
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => onDeleteMeetingRequest(meeting)}
                      aria-label={`Cancel meeting ${meeting.summary}`}
                      className="p-1.5 text-[#687080] hover:text-[#DC2626] rounded"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Schedule Meeting Modal */}
      {showSchedule && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#14161A]/45 px-4 py-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="schedule-modal-title"
        >
          <div className="w-full max-w-lg bg-white border border-[#E5E5E2] rounded-lg p-6">
            <div className="flex items-center justify-between pb-4 border-b border-[#E5E5E2]">
              <h2 id="schedule-modal-title" className="text-base font-semibold text-[#0A0A0A]">
                Schedule Google Calendar meeting
              </h2>
              <button
                type="button"
                onClick={() => setShowSchedule(false)}
                aria-label="Close schedule meeting modal"
                className="p-1 text-[#687080] hover:text-[#0A0A0A]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSchedule} className="mt-4 space-y-4">
              <div>
                <label htmlFor="mtg-title" className="block text-xs font-medium text-[#525866] mb-1">
                  Meeting title *
                </label>
                <input
                  id="mtg-title"
                  type="text"
                  required
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  placeholder="Creative kickoff & brand direction"
                  className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-md"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="mtg-date" className="block text-xs font-medium text-[#525866] mb-1">
                    Date *
                  </label>
                  <input
                    id="mtg-date"
                    type="date"
                    required
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full px-2.5 py-2 text-sm tabular-nums border border-[#D0D5DD] rounded-md"
                  />
                </div>
                <div>
                  <label htmlFor="mtg-start" className="block text-xs font-medium text-[#525866] mb-1">
                    Start *
                  </label>
                  <input
                    id="mtg-start"
                    type="time"
                    required
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    className="w-full px-2.5 py-2 text-sm tabular-nums border border-[#D0D5DD] rounded-md"
                  />
                </div>
                <div>
                  <label htmlFor="mtg-end" className="block text-xs font-medium text-[#525866] mb-1">
                    End *
                  </label>
                  <input
                    id="mtg-end"
                    type="time"
                    required
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    className="w-full px-2.5 py-2 text-sm tabular-nums border border-[#D0D5DD] rounded-md"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="mtg-attendees" className="block text-xs font-medium text-[#525866] mb-1">
                  Guest emails (comma-separated)
                </label>
                <input
                  id="mtg-attendees"
                  type="text"
                  value={attendeesRaw}
                  onChange={(e) => setAttendeesRaw(e.target.value)}
                  placeholder="client@company.com, producer@akshardigital.com"
                  className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-md"
                />
              </div>
              <div>
                <label htmlFor="mtg-desc" className="block text-xs font-medium text-[#525866] mb-1">
                  Agenda
                </label>
                <textarea
                  id="mtg-desc"
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-md"
                />
              </div>
              <label className="flex items-center gap-2.5 text-sm text-[#0A0A0A] cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeGoogleMeet}
                  onChange={(e) => setIncludeGoogleMeet(e.target.checked)}
                  className="w-4 h-4 accent-[#0A0A0A]"
                />
                Automatically generate a Google Meet video link
              </label>

              <p className="text-xs text-[#687080]">
                You will confirm before the event is created on Google Calendar.
              </p>

              <div className="pt-2 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowSchedule(false)}
                  className="px-4 py-2 text-sm font-medium border border-[#D0D5DD] rounded-md"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-sm font-medium text-white bg-[#0A0A0A] hover:bg-[#222222] rounded-md"
                >
                  Review & schedule
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
