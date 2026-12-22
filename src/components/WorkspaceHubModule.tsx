import { useState, type FormEvent } from 'react';
import { ExternalLink, FileText, FolderPlus, RefreshCw, Search, X } from 'lucide-react';
import type { DriveFileItem } from '../types/crm';

interface WorkspaceHubModuleProps {
  files: DriveFileItem[];
  loading: boolean;
  error: string | null;
  onRefresh: (search?: string, mimeFilter?: string) => void;
  onCreateBriefRequest: (input: { name: string; content: string }) => void;
  onReconnect: () => void;
}

const MIME_FILTERS = [
  { id: 'all', label: 'All files' },
  { id: 'application/vnd.google-apps.document', label: 'Docs' },
  { id: 'application/vnd.google-apps.spreadsheet', label: 'Sheets' },
  { id: 'application/vnd.google-apps.presentation', label: 'Slides' },
  { id: 'application/pdf', label: 'PDFs' },
  { id: 'application/vnd.google-apps.folder', label: 'Folders' },
];

function formatMimeLabel(mimeType: string): string {
  switch (mimeType) {
    case 'application/vnd.google-apps.document':
      return 'Google Doc';
    case 'application/vnd.google-apps.spreadsheet':
      return 'Google Sheet';
    case 'application/vnd.google-apps.presentation':
      return 'Google Slides';
    case 'application/vnd.google-apps.folder':
      return 'Folder';
    case 'application/pdf':
      return 'PDF';
    default:
      return mimeType.split('/').pop() || 'File';
  }
}

export function WorkspaceHubModule({
  files,
  loading,
  error,
  onRefresh,
  onCreateBriefRequest,
  onReconnect,
}: WorkspaceHubModuleProps) {
  const [search, setSearch] = useState('');
  const [mimeFilter, setMimeFilter] = useState('all');
  const [showBriefModal, setShowBriefModal] = useState(false);
  const [docName, setDocName] = useState('');
  const [docContent, setDocContent] = useState('');

  const handleFilterChange = (next: string) => {
    setMimeFilter(next);
    onRefresh(search, next);
  };

  const handleCreateBrief = (e: FormEvent) => {
    e.preventDefault();
    if (!docName.trim() || !docContent.trim()) return;
    onCreateBriefRequest({ name: docName.trim(), content: docContent.trim() });
    setShowBriefModal(false);
    setDocName('');
    setDocContent('');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#0A0A0A]">
            Google Workspace
          </h1>
          <p className="mt-1 text-sm text-[#687080]">
            Live Google Drive browser for agency briefs, decks, and proposals
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowBriefModal(true)}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#0A0A0A] hover:bg-[#222222] rounded-md transition-colors whitespace-nowrap"
        >
          <FolderPlus className="w-4 h-4" />
          New Drive doc
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-white border border-[#E5E5E2] rounded-lg p-3">
        <div className="flex items-center gap-1 overflow-x-auto pb-1 lg:pb-0">
          {MIME_FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => handleFilterChange(f.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                mimeFilter === f.id
                  ? 'bg-[#FFF8D6] text-[#0A0A0A]'
                  : 'text-[#525866] hover:text-[#0A0A0A] hover:bg-[#F7F7F5]'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onRefresh(search, mimeFilter);
            }}
            className="flex items-center gap-2"
          >
            <div className="relative w-full sm:w-56">
              <Search className="w-4 h-4 text-[#687080] absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
              <label htmlFor="drive-search" className="sr-only">
                Search Google Drive files
              </label>
              <input
                id="drive-search"
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search Drive files..."
                className="w-full pl-9 pr-3 py-1.5 text-sm border border-[#D0D5DD] rounded-md"
              />
            </div>
            <button
              type="submit"
              className="px-3 py-1.5 text-xs font-medium border border-[#D0D5DD] rounded-md hover:bg-[#F7F7F5]"
            >
              Search
            </button>
          </form>
          <button
            type="button"
            onClick={() => onRefresh(search, mimeFilter)}
            aria-label="Refresh Google Drive files"
            className="p-2 text-[#525866] hover:text-[#0A0A0A] rounded-md hover:bg-[#F7F7F5]"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Drive files table */}
      <section className="bg-white border border-[#E5E5E2] rounded-lg overflow-hidden">
        {error ? (
          <div className="p-8 space-y-3">
            <p className="text-sm text-[#B91C1C]">{error}</p>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => onRefresh(search, mimeFilter)}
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
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="animate-pulse flex justify-between gap-4 py-2 border-b border-[#E5E5E2] last:border-b-0">
                <div className="h-4 w-2/5 bg-[#ECEEF1] rounded" />
                <div className="h-4 w-1/6 bg-[#F2F4F7] rounded" />
              </div>
            ))}
          </div>
        ) : files.length === 0 ? (
          <div className="py-14 px-6 text-center">
            <FileText className="w-6 h-6 text-[#687080] mx-auto" aria-hidden="true" />
            <p className="mt-2.5 text-sm font-medium text-[#0A0A0A]">No files matched</p>
            <p className="mt-1 text-sm text-[#687080]">
              Adjust your search or create a new creative brief in Google Drive.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[680px]">
              <thead>
                <tr className="border-b border-[#E5E5E2] text-xs font-medium text-[#687080]">
                  <th className="py-3 px-4">File name</th>
                  <th className="py-3 px-4">Type</th>
                  <th className="py-3 px-4">Modified</th>
                  <th className="py-3 px-4">Owner</th>
                  <th className="py-3 px-4 text-right">Open</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E5E2] text-sm">
                {files.map((file) => (
                  <tr key={file.id} className="hover:bg-[#F7F7F5] transition-colors">
                    <td className="py-3 px-4 font-medium text-[#0A0A0A] truncate max-w-[320px]">
                      {file.name}
                    </td>
                    <td className="py-3 px-4 text-[#525866]">{formatMimeLabel(file.mimeType)}</td>
                    <td className="py-3 px-4 font-mono text-xs text-[#525866] tabular-nums">
                      {file.modifiedTime ? file.modifiedTime.slice(0, 10) : '—'}
                    </td>
                    <td className="py-3 px-4 text-[#525866] truncate max-w-[180px]">
                      {file.owners?.[0]?.displayName || file.owners?.[0]?.emailAddress || '—'}
                    </td>
                    <td className="py-3 px-4 text-right">
                      {file.webViewLink && (
                        <a
                          href={file.webViewLink}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-medium text-[#0A0A0A] underline decoration-[#FECD04] decoration-2 underline-offset-4 hover:text-[#333333] whitespace-nowrap"
                        >
                          Open
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* New Drive Document Modal */}
      {showBriefModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#14161A]/45 px-4 py-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="brief-modal-title"
        >
          <div className="w-full max-w-lg bg-white border border-[#E5E5E2] rounded-lg p-6">
            <div className="flex items-center justify-between pb-4 border-b border-[#E5E5E2]">
              <h2 id="brief-modal-title" className="text-base font-semibold text-[#0A0A0A]">
                Create Google Doc in Drive
              </h2>
              <button
                type="button"
                onClick={() => setShowBriefModal(false)}
                aria-label="Close document modal"
                className="p-1 text-[#687080] hover:text-[#0A0A0A]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateBrief} className="mt-4 space-y-4">
              <div>
                <label htmlFor="doc-name" className="block text-xs font-medium text-[#525866] mb-1">
                  Document title *
                </label>
                <input
                  id="doc-name"
                  type="text"
                  required
                  value={docName}
                  onChange={(e) => setDocName(e.target.value)}
                  placeholder="Akshar Digital — Client Creative Brief"
                  className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-md"
                />
              </div>
              <div>
                <label htmlFor="doc-content" className="block text-xs font-medium text-[#525866] mb-1">
                  Content *
                </label>
                <textarea
                  id="doc-content"
                  rows={7}
                  required
                  value={docContent}
                  onChange={(e) => setDocContent(e.target.value)}
                  placeholder="Project objectives, deliverables, timeline, and target audience..."
                  className="w-full px-3 py-2 text-sm border border-[#D0D5DD] rounded-md"
                />
              </div>
              <p className="text-xs text-[#687080]">
                You will confirm before creating this file in your Google Drive.
              </p>
              <div className="pt-2 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowBriefModal(false)}
                  className="px-4 py-2 text-sm font-medium border border-[#D0D5DD] rounded-md"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-sm font-medium text-white bg-[#0A0A0A] hover:bg-[#222222] rounded-md"
                >
                  Review & create
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
