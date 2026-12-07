export enum ProposalStatus {
  Voting = 0,       // Đang mở biểu quyết
  Rejected = 1,     // Bị từ chối
  Fundraising = 2,  // Đang gây quỹ
  Failed = 3,       // Gây quỹ thất bại
  Funded = 4,       // Đã đạt mục tiêu gây quỹ
  Reporting = 5,    // Đang chờ báo cáo / biểu quyết báo cáo
  Completed = 6,    // Hoàn thành xuất sắc
  Disputed = 7      // Báo cáo bị bác
}

export interface ProposalMetadata {
  description?: string;
  location?: string;
  date?: string;
  organizerName?: string;
  image?: string;
  category?: string;
}

export interface ReportMetadata {
  summary?: string;
  attendees?: number;
  evidence?: string;
  timestamp?: string;
  organizer?: string;
}

export interface ProposalData {
  id: number;
  organizer: string;
  title: string;
  metadataCID: string;
  metadata?: ProposalMetadata;
  goal: bigint;
  goalFormatted: string;
  raised: bigint;
  raisedFormatted: string;
  votingEnd: number;
  fundingEnd: number;
  votesFor: bigint;
  votesForFormatted: string;
  votesAgainst: bigint;
  votesAgainstFormatted: string;
  snapshotBlock: number;
  spent: bigint;
  spentFormatted: string;
  reportCID: string;
  reportMetadata?: ReportMetadata;
  reportEnd: number;
  reportFor: bigint;
  reportForFormatted: string;
  reportAgainst: bigint;
  reportAgainstFormatted: string;
  firstTrancheWithdrawn: boolean;
  status: ProposalStatus;
  userContribution?: bigint;
  hasVotedProposal?: boolean;
  hasVotedReport?: boolean;
  refundedDisputed?: bigint;
}

export interface DAOConfig {
  votingDuration: number;
  reportVotingDuration: number;
  quorumNumerator: number;
  firstTranchePercentage: number;
  minProposerTokens: string;
  totalSupply: string;
}

export interface DAOActivityEvent {
  id: string;
  eventName:
    | 'ProposalCreated'
    | 'Voted'
    | 'VotingFinalized'
    | 'Contributed'
    | 'FundingFinalized'
    | 'TrancheWithdrawn'
    | 'ReportSubmitted'
    | 'ReportFinalized'
    | 'Refunded';
  proposalId: number;
  actor: string;
  summary: string;
  txHash: string;
  blockNumber: number;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  title: string;
  description?: string;
}
