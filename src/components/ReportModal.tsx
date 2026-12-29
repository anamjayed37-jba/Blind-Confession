import React, { useState } from 'react';
import { Flag, X } from 'lucide-react';
import { api } from '../client/api';

const REPORT_REASONS = [
  'Harassment or abusive language',
  'Unwanted inappropriate comments',
  'Threats or intimidation',
  'Hate speech or discrimination',
  'Underage user suspicion',
  'Spam or impersonation',
];

interface ReportModalProps {
  token: string;
  roomId: string;
  reportedUserId: string;
  reportedUsername: string;
  onClose: () => void;
  onSubmitted: () => void;
}

export function ReportModal({
  token,
  roomId,
  reportedUserId,
  reportedUsername,
  onClose,
  onSubmitted,
}: ReportModalProps) {
  const [reason, setReason] = useState(REPORT_REASONS[0]);
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await api.submitReport(token, {
        roomId,
        reportedUserId,
        reason,
        details,
      });
      onSubmitted();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit report.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-[#E6DDCB]/55 dark:bg-[#040614]/75 backdrop-blur-xl flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-dialog-title"
    >
      <div className="w-full max-w-md rounded-[2rem] bg-[#FBF6EC] dark:bg-[#0E132B]/95 border border-[#E2D8C7] dark:border-pink-400/30 p-6 shadow-2xl dark:shadow-[0_0_50px_-14px_rgba(244,114,182,0.35)] animate-sheet-up">
        <div className="flex items-start justify-between gap-4 mb-4">
          <div className="flex items-center gap-2.5">
            <Flag className="w-5 h-5 text-rose-500 shrink-0" />
            <div>
              <h2 id="report-dialog-title" className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Report @{reportedUsername}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Reports are reviewed for community guideline violations.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close report dialog"
            className="w-10 h-10 rounded-lg hover:bg-slate-100 dark:hover:bg-white/10 flex items-center justify-center text-slate-500 dark:text-slate-400 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {error && (
          <div className="mb-4 rounded-xl bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/35 px-3.5 py-2.5 text-sm text-rose-700 dark:text-rose-200">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="report-reason" className="block text-sm font-medium text-slate-700 dark:text-slate-200">
              Reason
            </label>
            <select
              id="report-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full h-11 px-3.5 rounded-xl bg-slate-50 dark:bg-[#0B1020] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white text-sm focus:outline-none focus:border-rose-500"
            >
              {REPORT_REASONS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="report-details" className="block text-sm font-medium text-slate-700 dark:text-slate-200">
              Details (optional)
            </label>
            <textarea
              id="report-details"
              rows={3}
              maxLength={500}
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              placeholder="Briefly describe the bad comment or behavior..."
              className="w-full p-3.5 rounded-xl bg-slate-50 dark:bg-[#0B1020] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white text-sm placeholder:text-slate-400 focus:outline-none focus:border-rose-500"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-sm font-semibold disabled:opacity-60 cursor-pointer"
            >
              {submitting ? 'Submitting...' : 'Submit Report'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
