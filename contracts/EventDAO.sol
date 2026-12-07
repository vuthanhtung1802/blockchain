// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {GovernanceToken} from "./GovernanceToken.sol";

/**
 * @title EventDAO
 * @dev Hợp đồng quản lý sự kiện cộng đồng: Đề xuất, Biểu quyết, Gây quỹ,
 * Giải ngân theo giai đoạn (70/30) và Báo cáo minh bạch trên IPFS.
 */
contract EventDAO is ReentrancyGuard, Ownable {
    enum Status {
        Voting,       // 0: Đang mở biểu quyết đề xuất
        Rejected,     // 1: Bị từ chối (không đạt quorum hoặc đa số)
        Fundraising,  // 2: Biểu quyết duyệt, đang mở gây quỹ
        Failed,       // 3: Gây quỹ thất bại (hết hạn mà chưa đạt goal)
        Funded,       // 4: Gây quỹ thành công, chờ rút đợt 1
        Reporting,    // 5: Đã rút đợt 1, chờ nộp và duyệt báo cáo
        Completed,    // 6: Báo cáo duyệt thành công, đã nhận 30% còn lại
        Disputed      // 7: Báo cáo bị bác, 30% còn lại hoàn cho nhà tài trợ
    }

    struct EventProposal {
        uint256 id;
        address organizer;
        string  title;
        string  metadataCID;      // CID mô tả chi tiết trên IPFS
        uint256 goal;             // mục tiêu ngân sách (wei)
        uint256 raised;           // đã huy động (wei)
        uint256 votingEnd;
        uint256 fundingEnd;
        uint256 votesFor;
        uint256 votesAgainst;
        uint256 snapshotBlock;
        uint256 spent;            // số tiền thực chi (từ báo cáo)
        string  reportCID;        // CID báo cáo kết quả trên IPFS
        uint256 reportEnd;
        uint256 reportFor;
        uint256 reportAgainst;
        bool    firstTrancheWithdrawn;
        Status  status;
    }

    // Token quản trị EVT
    GovernanceToken public immutable token;

    // Cấu hình DAO
    uint256 public votingDuration;            // Thời gian biểu quyết đề xuất (giây)
    uint256 public reportVotingDuration;      // Thời gian biểu quyết báo cáo (giây)
    uint256 public quorumNumerator;          // Quorum tử số (mặc định 10 -> 10%)
    uint256 public constant QUORUM_DENOMINATOR = 100;
    uint256 public firstTranchePercentage;   // Tỉ lệ đợt 1 (mặc định 70%)
    uint256 public minProposerTokens;        // Số EVT tối thiểu để tạo đề xuất (mặc định 100 * 10^18)

    // Dữ liệu đề xuất
    uint256 public proposalCount;
    mapping(uint256 => EventProposal) public proposals;
    mapping(uint256 => uint256) public proposalFundingDuration;

    // Bỏ phiếu và đóng góp
    mapping(uint256 => mapping(address => bool)) public hasVotedProposal;
    mapping(uint256 => mapping(address => bool)) public hasVotedReport;
    mapping(uint256 => mapping(address => uint256)) public contributions;
    mapping(uint256 => mapping(address => uint256)) public refundedDisputed;

    // Sự kiện
    event ProposalCreated(
        uint256 indexed id,
        address indexed organizer,
        string title,
        string metadataCID,
        uint256 goal,
        uint256 votingEnd
    );
    event Voted(uint256 indexed id, address indexed voter, bool support, uint256 weight);
    event VotingFinalized(uint256 indexed id, Status status);
    event Contributed(uint256 indexed id, address indexed contributor, uint256 amount);
    event FundingFinalized(uint256 indexed id, Status status);
    event Refunded(uint256 indexed id, address indexed contributor, uint256 amount);
    event TrancheWithdrawn(uint256 indexed id, address indexed organizer, uint8 tranche, uint256 amount);
    event ReportSubmitted(uint256 indexed id, string reportCID, uint256 spent);
    event ReportFinalized(uint256 indexed id, Status status);

    constructor(
        address _tokenAddress,
        uint256 _votingDuration,
        uint256 _reportVotingDuration,
        uint256 _quorumNumerator,
        uint256 _firstTranchePercentage,
        uint256 _minProposerTokens
    ) Ownable(msg.sender) {
        require(_tokenAddress != address(0), "Invalid token address");
        require(_quorumNumerator <= 100, "Invalid quorum");
        require(_firstTranchePercentage < 100, "Tranche 1 must be < 100%");

        token = GovernanceToken(_tokenAddress);
        votingDuration = _votingDuration;
        reportVotingDuration = _reportVotingDuration;
        quorumNumerator = _quorumNumerator;
        firstTranchePercentage = _firstTranchePercentage;
        minProposerTokens = _minProposerTokens;
    }

    /**
     * @notice Tạo đề xuất sự kiện mới
     * @param title Tiêu đề sự kiện
     * @param metadataCID CID IPFS chứa thông tin chi tiết
     * @param goal Mục tiêu ngân sách bằng wei
     * @param fundingDuration Thời gian gây quỹ (tính bằng giây khi đề xuất được duyệt)
     */
    function createProposal(
        string calldata title,
        string calldata metadataCID,
        uint256 goal,
        uint256 fundingDuration
    ) external returns (uint256) {
        require(bytes(title).length > 0, "Title cannot be empty");
        require(goal > 0, "Goal must be > 0");
        require(fundingDuration > 0, "Funding duration must be > 0");
        require(
            token.balanceOf(msg.sender) >= minProposerTokens || token.getVotes(msg.sender) >= minProposerTokens,
            "Insufficient tokens to propose"
        );
        require(block.number > 0, "Invalid block");

        proposalCount++;
        uint256 proposalId = proposalCount;

        // Snapshot block phải nhỏ hơn block hiện tại theo quy định của OpenZeppelin Votes
        uint256 snapshot = block.number - 1;
        uint256 vEnd = block.timestamp + votingDuration;

        proposals[proposalId] = EventProposal({
            id: proposalId,
            organizer: msg.sender,
            title: title,
            metadataCID: metadataCID,
            goal: goal,
            raised: 0,
            votingEnd: vEnd,
            fundingEnd: 0,
            votesFor: 0,
            votesAgainst: 0,
            snapshotBlock: snapshot,
            spent: 0,
            reportCID: "",
            reportEnd: 0,
            reportFor: 0,
            reportAgainst: 0,
            firstTrancheWithdrawn: false,
            status: Status.Voting
        });

        proposalFundingDuration[proposalId] = fundingDuration;

        emit ProposalCreated(proposalId, msg.sender, title, metadataCID, goal, vEnd);
        return proposalId;
    }

    /**
     * @notice Bỏ phiếu cho đề xuất sự kiện (Đồng ý / Không đồng ý)
     * @param id ID đề xuất
     * @param support true = Đồng ý, false = Không đồng ý
     */
    function vote(uint256 id, bool support) external {
        EventProposal storage p = proposals[id];
        require(p.status == Status.Voting, "Proposal not in voting state");
        require(block.timestamp <= p.votingEnd, "Voting has ended");
        require(!hasVotedProposal[id][msg.sender], "Already voted");

        uint256 weight = token.getPastVotes(msg.sender, p.snapshotBlock);
        require(weight > 0, "No voting weight at snapshot block");

        hasVotedProposal[id][msg.sender] = true;
        if (support) {
            p.votesFor += weight;
        } else {
            p.votesAgainst += weight;
        }

        emit Voted(id, msg.sender, support, weight);
    }

    /**
     * @notice Chốt kết quả biểu quyết đề xuất
     * @param id ID đề xuất
     */
    function finalizeVoting(uint256 id) external {
        EventProposal storage p = proposals[id];
        require(p.status == Status.Voting, "Not in voting state");
        require(block.timestamp > p.votingEnd, "Voting duration has not ended");

        uint256 pastSupply = token.getPastTotalSupply(p.snapshotBlock);
        uint256 totalVotes = p.votesFor + p.votesAgainst;
        bool quorumReached = pastSupply > 0 && totalVotes >= (pastSupply * quorumNumerator) / QUORUM_DENOMINATOR;
        bool approved = quorumReached && (p.votesFor > p.votesAgainst);

        if (approved) {
            p.status = Status.Fundraising;
            p.fundingEnd = block.timestamp + proposalFundingDuration[id];
        } else {
            p.status = Status.Rejected;
        }

        emit VotingFinalized(id, p.status);
    }

    /**
     * @notice Đóng góp ETH cho sự kiện đang trong giai đoạn gây quỹ
     * @param id ID đề xuất
     */
    function contribute(uint256 id) external payable {
        EventProposal storage p = proposals[id];
        require(p.status == Status.Fundraising, "Not in fundraising state");
        require(block.timestamp <= p.fundingEnd, "Fundraising duration has ended");
        require(msg.value > 0, "Contribution must be > 0");

        contributions[id][msg.sender] += msg.value;
        p.raised += msg.value;

        emit Contributed(id, msg.sender, msg.value);
    }

    /**
     * @notice Chốt kết quả gây quỹ (Funded nếu đạt mục tiêu, Failed nếu hết hạn chưa đạt)
     * @param id ID đề xuất
     */
    function finalizeFunding(uint256 id) external {
        EventProposal storage p = proposals[id];
        require(p.status == Status.Fundraising, "Not in fundraising state");

        if (p.raised >= p.goal) {
            p.status = Status.Funded;
        } else {
            require(block.timestamp > p.fundingEnd, "Funding deadline not reached yet");
            p.status = Status.Failed;
        }

        emit FundingFinalized(id, p.status);
    }

    /**
     * @notice Rút đợt 1 (70%) tiền gây quỹ để tổ chức sự kiện
     * @param id ID đề xuất
     */
    function withdrawFirstTranche(uint256 id) external nonReentrant {
        EventProposal storage p = proposals[id];
        require(msg.sender == p.organizer, "Only organizer can withdraw");
        require(p.status == Status.Funded, "Proposal not funded");
        require(!p.firstTrancheWithdrawn, "First tranche already withdrawn");

        p.firstTrancheWithdrawn = true;
        p.status = Status.Reporting;

        uint256 amount = (p.raised * firstTranchePercentage) / 100;
        (bool success, ) = p.organizer.call{value: amount}("");
        require(success, "ETH transfer failed");

        emit TrancheWithdrawn(id, msg.sender, 1, amount);
    }

    /**
     * @notice Người tổ chức nộp báo cáo kết quả kèm CID IPFS và số tiền thực chi
     * @param id ID đề xuất
     * @param reportCID CID IPFS của tài liệu/báo cáo
     * @param spent Số tiền thực chi (wei)
     */
    function submitReport(uint256 id, string calldata reportCID, uint256 spent) external {
        EventProposal storage p = proposals[id];
        require(msg.sender == p.organizer, "Only organizer can submit report");
        require(p.status == Status.Reporting, "Proposal not in reporting state");
        require(p.firstTrancheWithdrawn, "First tranche must be withdrawn first");
        require(bytes(reportCID).length > 0, "Report CID cannot be empty");
        require(p.reportEnd == 0, "Report already submitted");

        p.reportCID = reportCID;
        p.spent = spent;
        p.reportEnd = block.timestamp + reportVotingDuration;

        emit ReportSubmitted(id, reportCID, spent);
    }

    /**
     * @notice Thành viên DAO biểu quyết duyệt hoặc bác báo cáo kết quả
     * @param id ID đề xuất
     * @param approve true = duyệt, false = bác
     */
    function voteReport(uint256 id, bool approve) external {
        EventProposal storage p = proposals[id];
        require(p.status == Status.Reporting, "Not in reporting state");
        require(p.reportEnd > 0, "Report has not been submitted yet");
        require(block.timestamp <= p.reportEnd, "Report voting has ended");
        require(!hasVotedReport[id][msg.sender], "Already voted on report");

        uint256 weight = token.getPastVotes(msg.sender, p.snapshotBlock);
        require(weight > 0, "No voting weight at snapshot block");

        hasVotedReport[id][msg.sender] = true;
        if (approve) {
            p.reportFor += weight;
        } else {
            p.reportAgainst += weight;
        }

        emit Voted(id, msg.sender, approve, weight);
    }

    /**
     * @notice Chốt kết quả duyệt báo cáo: Nếu duyệt -> chuyển 30% còn lại cho organizer; Nếu bác -> hoàn tiền 30% cho nhà tài trợ
     * @param id ID đề xuất
     */
    function finalizeReport(uint256 id) external nonReentrant {
        EventProposal storage p = proposals[id];
        require(p.status == Status.Reporting, "Not in reporting state");
        require(p.reportEnd > 0 && block.timestamp > p.reportEnd, "Report voting has not ended");

        uint256 pastSupply = token.getPastTotalSupply(p.snapshotBlock);
        uint256 totalVotes = p.reportFor + p.reportAgainst;
        bool quorumReached = pastSupply > 0 && totalVotes >= (pastSupply * quorumNumerator) / QUORUM_DENOMINATOR;
        bool approved = quorumReached && (p.reportFor > p.reportAgainst);

        uint256 firstTrancheAmount = (p.raised * firstTranchePercentage) / 100;
        uint256 remainingAmount = p.raised - firstTrancheAmount;

        if (approved) {
            p.status = Status.Completed;
            (bool success, ) = p.organizer.call{value: remainingAmount}("");
            require(success, "Remaining transfer failed");
            emit TrancheWithdrawn(id, p.organizer, 2, remainingAmount);
        } else {
            p.status = Status.Disputed;
        }

        emit ReportFinalized(id, p.status);
    }

    /**
     * @notice Nhà tài trợ rút lại tiền:
     * - 100% nếu gây quỹ thất bại (Status.Failed)
     * - 30% nếu báo cáo bị bác (Status.Disputed)
     * @param id ID đề xuất
     */
    function claimRefund(uint256 id) external nonReentrant {
        EventProposal storage p = proposals[id];
        uint256 contributed = contributions[id][msg.sender];
        require(contributed > 0, "No contribution to refund");

        if (p.status == Status.Failed) {
            contributions[id][msg.sender] = 0;
            (bool success, ) = msg.sender.call{value: contributed}("");
            require(success, "Refund transfer failed");
            emit Refunded(id, msg.sender, contributed);
        } else if (p.status == Status.Disputed) {
            require(refundedDisputed[id][msg.sender] == 0, "Already claimed disputed refund");
            // Hoàn lại 30% (tỉ lệ còn lại sau đợt 1)
            uint256 remainingRatio = 100 - firstTranchePercentage;
            uint256 refundAmount = (contributed * remainingRatio) / 100;
            refundedDisputed[id][msg.sender] = refundAmount;

            (bool success, ) = msg.sender.call{value: refundAmount}("");
            require(success, "Disputed refund transfer failed");
            emit Refunded(id, msg.sender, refundAmount);
        } else {
            revert("Refund not allowed for current proposal status");
        }
    }

    // --- Helper Functions ---

    /**
     * @notice Lấy thông tin chi tiết một đề xuất
     */
    function getProposal(uint256 id) external view returns (EventProposal memory) {
        return proposals[id];
    }

    /**
     * @notice Lấy danh sách tất cả các đề xuất (hỗ trợ hiển thị trên UI)
     */
    function getAllProposals() external view returns (EventProposal[] memory) {
        EventProposal[] memory all = new EventProposal[](proposalCount);
        for (uint256 i = 1; i <= proposalCount; i++) {
            all[i - 1] = proposals[i];
        }
        return all;
    }

    /**
     * @notice Cho phép DAO nhận ETH chuyển vào quỹ chung
     */
    receive() external payable {}
}
