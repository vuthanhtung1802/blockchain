import React from 'react';
import { Check, X } from 'lucide-react';
import { ProposalStatus } from '../types';

interface LifecycleStepperProps {
  status: ProposalStatus;
  compact?: boolean;
}

const STEPS = [
  'Đề xuất',
  'Biểu quyết',
  'Gây quỹ',
  'Giải ngân 70%',
  'Báo cáo',
  'Nghiệm thu',
];

function getStepState(status: ProposalStatus, idx: number): 'done' | 'active' | 'failed' | 'upcoming' {
  switch (status) {
    case ProposalStatus.Voting:
      if (idx === 0) return 'done';
      if (idx === 1) return 'active';
      return 'upcoming';
    case ProposalStatus.Rejected:
      if (idx === 0) return 'done';
      if (idx === 1) return 'failed';
      return 'upcoming';
    case ProposalStatus.Fundraising:
      if (idx <= 1) return 'done';
      if (idx === 2) return 'active';
      return 'upcoming';
    case ProposalStatus.Failed:
      if (idx <= 1) return 'done';
      if (idx === 2) return 'failed';
      return 'upcoming';
    case ProposalStatus.Funded:
      if (idx <= 2) return 'done';
      if (idx === 3) return 'active';
      return 'upcoming';
    case ProposalStatus.Reporting:
      if (idx <= 3) return 'done';
      if (idx === 4) return 'active';
      return 'upcoming';
    case ProposalStatus.Completed:
      return 'done';
    case ProposalStatus.Disputed:
      if (idx <= 4) return 'done';
      return 'failed';
  }
}

export const LifecycleStepper: React.FC<LifecycleStepperProps> = ({ status, compact = false }) => {
  if (compact) {
    return (
      <div className="flex items-center gap-1" aria-label="Tiến trình vòng đời sự kiện">
        {STEPS.map((label, idx) => {
          const state = getStepState(status, idx);
          const barClass =
            state === 'done'
              ? 'bg-escrow-600'
              : state === 'active'
              ? 'bg-cobalt-700'
              : state === 'failed'
              ? 'bg-crimson-600'
              : 'bg-border';
          return (
            <div
              key={label}
              title={label}
              className={`h-1.5 flex-1 rounded-full ${barClass}`}
            />
          );
        })}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-3 sm:grid-cols-6 gap-2" aria-label="Vòng đời xử lý sự kiện">
      {STEPS.map((label, idx) => {
        const state = getStepState(status, idx);
        return (
          <div
            key={label}
            className={`rounded-lg border px-2.5 py-2 text-center transition ${
              state === 'done'
                ? 'bg-escrow-50 border-escrow-600/30 text-escrow-800'
                : state === 'active'
                ? 'bg-cobalt-50 border-cobalt-700/40 text-cobalt-800 font-semibold'
                : state === 'failed'
                ? 'bg-crimson-50 border-crimson-600/40 text-crimson-700 font-semibold'
                : 'bg-canvas border-border text-ink-soft'
            }`}
          >
            <div className="flex items-center justify-center mb-1">
              <span
                className={`w-5 h-5 rounded-full text-[10px] font-mono font-semibold flex items-center justify-center ${
                  state === 'done'
                    ? 'bg-escrow-700 text-white'
                    : state === 'active'
                    ? 'bg-cobalt-700 text-white'
                    : state === 'failed'
                    ? 'bg-crimson-700 text-white'
                    : 'bg-border text-ink-muted'
                }`}
              >
                {state === 'done' ? (
                  <Check className="w-3 h-3" />
                ) : state === 'failed' ? (
                  <X className="w-3 h-3" />
                ) : (
                  idx + 1
                )}
              </span>
            </div>
            <span className="text-[11px] leading-tight block">{label}</span>
          </div>
        );
      })}
    </div>
  );
};
