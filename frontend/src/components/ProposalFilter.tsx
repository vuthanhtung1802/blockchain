import React from 'react';
import { ProposalData, ProposalStatus } from '../types';

export type FilterType = 'all' | 'voting' | 'fundraising' | 'reporting' | 'completed' | 'other';

interface ProposalFilterProps {
  currentFilter: FilterType;
  onFilterChange: (filter: FilterType) => void;
  proposals: ProposalData[];
}

export const ProposalFilter: React.FC<ProposalFilterProps> = ({
  currentFilter,
  onFilterChange,
  proposals,
}) => {
  const counts = {
    all: proposals.length,
    voting: proposals.filter((p) => p.status === ProposalStatus.Voting).length,
    fundraising: proposals.filter((p) => p.status === ProposalStatus.Fundraising).length,
    reporting: proposals.filter(
      (p) => p.status === ProposalStatus.Funded || p.status === ProposalStatus.Reporting
    ).length,
    completed: proposals.filter((p) => p.status === ProposalStatus.Completed).length,
    other: proposals.filter(
      (p) =>
        p.status === ProposalStatus.Rejected ||
        p.status === ProposalStatus.Failed ||
        p.status === ProposalStatus.Disputed
    ).length,
  };

  const tabs: { key: FilterType; label: string; count: number }[] = [
    { key: 'all', label: 'Tất cả', count: counts.all },
    { key: 'voting', label: 'Biểu quyết', count: counts.voting },
    { key: 'fundraising', label: 'Gây quỹ', count: counts.fundraising },
    { key: 'reporting', label: 'Giải ngân & Báo cáo', count: counts.reporting },
    { key: 'completed', label: 'Hoàn thành', count: counts.completed },
    { key: 'other', label: 'Từ chối / Hoàn tiền', count: counts.other },
  ];

  return (
    <div
      role="tablist"
      aria-label="Lọc đề xuất theo trạng thái"
      className="flex items-center gap-1.5 overflow-x-auto pb-1"
    >
      {tabs.map((tab) => {
        const isActive = currentFilter === tab.key;
        return (
          <button
            key={tab.key}
            role="tab"
            type="button"
            aria-selected={isActive}
            onClick={() => onFilterChange(tab.key)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-medium transition whitespace-nowrap border ${
              isActive
                ? 'bg-ink text-white border-ink shadow-sm'
                : 'bg-surface text-ink-muted border-border hover:border-borderStrong hover:text-ink'
            }`}
          >
            <span>{tab.label}</span>
            <span
              className={`text-[11px] font-mono px-1.5 py-0.5 rounded tabular-nums ${
                isActive ? 'bg-white/20 text-white' : 'bg-subtle text-ink-soft'
              }`}
            >
              {tab.count}
            </span>
          </button>
        );
      })}
    </div>
  );
};
