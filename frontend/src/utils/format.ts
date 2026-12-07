import { ProposalStatus } from '../types';

export function shortenAddress(address: string, prefixLen = 6, suffixLen = 4): string {
  if (!address) return "";
  return `${address.slice(0, prefixLen)}...${address.slice(-suffixLen)}`;
}

export function formatNumber(val: string | number, maxDecimals = 2): string {
  const num = typeof val === 'string' ? parseFloat(val) : val;
  if (Number.isNaN(num)) return "0";
  return num.toLocaleString('vi-VN', { maximumFractionDigits: maxDecimals });
}

export function formatRemainingTime(endUnix: number, nowUnix: number): string {
  if (!endUnix) return "Chưa đặt hạn";
  const diff = endUnix - nowUnix;
  if (diff <= 0) return "Đã hết hạn";

  const days = Math.floor(diff / 86400);
  const hours = Math.floor((diff % 86400) / 3600);
  const minutes = Math.floor((diff % 3600) / 60);

  if (days > 0) return `Còn ${days} ngày ${hours} giờ`;
  if (hours > 0) return `Còn ${hours} giờ ${minutes} phút`;
  return `Còn ${Math.max(1, minutes)} phút`;
}

export function formatTimestampVi(unix: number): string {
  if (!unix) return "—";
  return new Date(unix * 1000).toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export interface StatusDisplay {
  label: string;
  shortLabel: string;
  badgeClass: string;
  dotClass: string;
  stepIndex: number; // 0..5 for lifecycle stepper
}

export const STATUS_DISPLAY: Record<ProposalStatus, StatusDisplay> = {
  [ProposalStatus.Voting]: {
    label: "Đang biểu quyết",
    shortLabel: "Biểu quyết",
    badgeClass: "bg-ochre-100 text-ochre-700 border-ochre-600/30",
    dotClass: "bg-ochre-600",
    stepIndex: 1,
  },
  [ProposalStatus.Rejected]: {
    label: "Không được thông qua",
    shortLabel: "Từ chối",
    badgeClass: "bg-subtle text-ink-muted border-borderStrong",
    dotClass: "bg-ink-soft",
    stepIndex: 1,
  },
  [ProposalStatus.Fundraising]: {
    label: "Đang gây quỹ",
    shortLabel: "Gây quỹ",
    badgeClass: "bg-cobalt-50 text-cobalt-700 border-cobalt-600/30",
    dotClass: "bg-cobalt-600",
    stepIndex: 2,
  },
  [ProposalStatus.Failed]: {
    label: "Gây quỹ không đạt",
    shortLabel: "Hoàn tiền 100%",
    badgeClass: "bg-crimson-50 text-crimson-700 border-crimson-600/30",
    dotClass: "bg-crimson-600",
    stepIndex: 2,
  },
  [ProposalStatus.Funded]: {
    label: "Đạt mục tiêu quỹ",
    shortLabel: "Chờ rút 70%",
    badgeClass: "bg-escrow-50 text-escrow-700 border-escrow-600/30",
    dotClass: "bg-escrow-600",
    stepIndex: 3,
  },
  [ProposalStatus.Reporting]: {
    label: "Thực hiện & Nghiệm thu",
    shortLabel: "Báo cáo",
    badgeClass: "bg-cobalt-50 text-cobalt-800 border-cobalt-700/30",
    dotClass: "bg-cobalt-700",
    stepIndex: 4,
  },
  [ProposalStatus.Completed]: {
    label: "Hoàn thành giải ngân",
    shortLabel: "Hoàn thành",
    badgeClass: "bg-escrow-100 text-escrow-800 border-escrow-700/30",
    dotClass: "bg-escrow-700",
    stepIndex: 5,
  },
  [ProposalStatus.Disputed]: {
    label: "Báo cáo bị bác",
    shortLabel: "Hoàn lại 30%",
    badgeClass: "bg-crimson-100 text-crimson-700 border-crimson-700/30",
    dotClass: "bg-crimson-700",
    stepIndex: 5,
  },
};
