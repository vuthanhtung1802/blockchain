import { expect } from "chai";
import { ethers } from "hardhat";
import { time } from "@nomicfoundation/hardhat-network-helpers";
import { GovernanceToken, EventDAO } from "../typechain-types";
import { SignerWithAddress } from "@nomicfoundation/hardhat-ethers/signers";

describe("EventDAO", function () {
  let token: GovernanceToken;
  let dao: EventDAO;
  let owner: SignerWithAddress;
  let organizer: SignerWithAddress;
  let voter1: SignerWithAddress;
  let voter2: SignerWithAddress;
  let donor: SignerWithAddress;

  const VOTING_DURATION = 3 * 24 * 3600; // 3 days
  const REPORT_DURATION = 3 * 24 * 3600; // 3 days
  const QUORUM_NUM = 10n; // 10%
  const TRANCHE_1_PCT = 70n; // 70%
  const MIN_PROPOSER_TOKENS = ethers.parseEther("100"); // 100 EVT

  beforeEach(async function () {
    [owner, organizer, voter1, voter2, donor] = await ethers.getSigners();

    // Deploy Token
    const TokenFactory = await ethers.getContractFactory("GovernanceToken");
    token = (await TokenFactory.deploy(owner.address)) as GovernanceToken;
    await token.waitForDeployment();

    // Deploy EventDAO
    const DAOFactory = await ethers.getContractFactory("EventDAO");
    dao = (await DAOFactory.deploy(
      await token.getAddress(),
      VOTING_DURATION,
      REPORT_DURATION,
      QUORUM_NUM,
      TRANCHE_1_PCT,
      MIN_PROPOSER_TOKENS
    )) as EventDAO;
    await dao.waitForDeployment();

    // Link token to DAO
    await token.connect(owner).setDAO(await dao.getAddress());

    // Distribute tokens via joinDAO
    // 1 ETH = 1000 EVT
    await token.connect(organizer).joinDAO({ value: ethers.parseEther("0.2") }); // 200 EVT
    await token.connect(voter1).joinDAO({ value: ethers.parseEther("1.0") }); // 1000 EVT
    await token.connect(voter2).joinDAO({ value: ethers.parseEther("1.0") }); // 1000 EVT

    // Mine a block so snapshot checkpoints are established
    await ethers.provider.send("evm_mine", []);
  });

  describe("Proposal Creation", function () {
    it("Should allow member with >= 100 EVT to create proposal", async function () {
      const goal = ethers.parseEther("2.0");
      const fundingDuration = 7 * 24 * 3600;

      await expect(
        dao
          .connect(organizer)
          .createProposal("Web3 Bootcamp 2026", "ipfs://QmTestProposal", goal, fundingDuration)
      )
        .to.emit(dao, "ProposalCreated")
        .withArgs(1, organizer.address, "Web3 Bootcamp 2026", "ipfs://QmTestProposal", goal, (v: any) => v > 0);

      const p = await dao.getProposal(1);
      expect(p.id).to.equal(1n);
      expect(p.organizer).to.equal(organizer.address);
      expect(p.title).to.equal("Web3 Bootcamp 2026");
      expect(p.goal).to.equal(goal);
      expect(p.status).to.equal(0); // Status.Voting
    });

    it("Should reject proposal creation if caller has less than min tokens", async function () {
      const [, , , , noTokenUser] = await ethers.getSigners();
      await expect(
        dao
          .connect(noTokenUser)
          .createProposal("Unauthorized Event", "ipfs://bad", ethers.parseEther("1.0"), 3600)
      ).to.be.revertedWith("Insufficient tokens to propose");
    });
  });

  describe("Voting Process", function () {
    let proposalId: bigint;
    const goal = ethers.parseEther("1.0");

    beforeEach(async function () {
      await dao
        .connect(organizer)
        .createProposal("Web3 Seminar", "ipfs://QmSeminar", goal, 5 * 24 * 3600);
      proposalId = 1n;
    });

    it("Should allow members to vote and count weighted votes", async function () {
      await expect(dao.connect(voter1).vote(proposalId, true))
        .to.emit(dao, "Voted")
        .withArgs(proposalId, voter1.address, true, ethers.parseEther("1000"));

      const p = await dao.getProposal(proposalId);
      expect(p.votesFor).to.equal(ethers.parseEther("1000"));
      expect(p.votesAgainst).to.equal(0n);
      expect(await dao.hasVotedProposal(proposalId, voter1.address)).to.be.true;
    });

    it("Should reject duplicate vote from same account", async function () {
      await dao.connect(voter1).vote(proposalId, true);
      await expect(dao.connect(voter1).vote(proposalId, false)).to.be.revertedWith("Already voted");
    });

    it("Should finalize voting into Fundraising if quorum & majority met", async function () {
      await dao.connect(voter1).vote(proposalId, true);
      await dao.connect(voter2).vote(proposalId, true);

      // Fast forward past votingEnd
      await time.increase(VOTING_DURATION + 1);

      await expect(dao.finalizeVoting(proposalId))
        .to.emit(dao, "VotingFinalized")
        .withArgs(proposalId, 2); // Status.Fundraising

      const p = await dao.getProposal(proposalId);
      expect(p.status).to.equal(2);
      expect(p.fundingEnd).to.be.greaterThan(0n);
    });

    it("Should reject proposal if against votes outweigh for votes", async function () {
      await dao.connect(voter1).vote(proposalId, false);

      await time.increase(VOTING_DURATION + 1);
      await dao.finalizeVoting(proposalId);

      const p = await dao.getProposal(proposalId);
      expect(p.status).to.equal(1); // Status.Rejected
    });
  });

  describe("Fundraising and Tranche Disbursements (Full Lifecycle)", function () {
    let proposalId: bigint;
    const goal = ethers.parseEther("1.0");

    beforeEach(async function () {
      await dao
        .connect(organizer)
        .createProposal("Hackathon 2026", "ipfs://QmHackathon", goal, 5 * 24 * 3600);
      proposalId = 1n;

      // Pass voting
      await dao.connect(voter1).vote(proposalId, true);
      await time.increase(VOTING_DURATION + 1);
      await dao.finalizeVoting(proposalId);
    });

    it("Should accept contributions and finalize to Funded when goal is reached", async function () {
      await expect(dao.connect(donor).contribute(proposalId, { value: goal }))
        .to.emit(dao, "Contributed")
        .withArgs(proposalId, donor.address, goal);

      await expect(dao.finalizeFunding(proposalId))
        .to.emit(dao, "FundingFinalized")
        .withArgs(proposalId, 4); // Status.Funded

      const p = await dao.getProposal(proposalId);
      expect(p.status).to.equal(4);
      expect(p.raised).to.equal(goal);
    });

    it("Should fail funding if deadline expires without reaching goal and allow refunds", async function () {
      // Contribute half goal
      await dao.connect(donor).contribute(proposalId, { value: ethers.parseEther("0.5") });

      // Fast forward past funding deadline
      await time.increase(5 * 24 * 3600 + 1);

      await dao.finalizeFunding(proposalId);
      let p = await dao.getProposal(proposalId);
      expect(p.status).to.equal(3); // Status.Failed

      // Donor claims refund
      const balBefore = await ethers.provider.getBalance(donor.address);
      const tx = await dao.connect(donor).claimRefund(proposalId);
      const receipt = await tx.wait();
      const gasUsed = receipt!.gasUsed * receipt!.gasPrice;
      const balAfter = await ethers.provider.getBalance(donor.address);

      expect(balAfter + gasUsed - balBefore).to.equal(ethers.parseEther("0.5"));
    });

    it("Should support complete happy path: 70% withdraw -> report -> report approval -> 30% payout", async function () {
      // 1. Contribute full goal
      await dao.connect(donor).contribute(proposalId, { value: goal });
      await dao.finalizeFunding(proposalId);

      // 2. Organizer withdraws 70%
      const orgBalBefore = await ethers.provider.getBalance(organizer.address);
      const txWithdraw = await dao.connect(organizer).withdrawFirstTranche(proposalId);
      const receiptW = await txWithdraw.wait();
      const gasW = receiptW!.gasUsed * receiptW!.gasPrice;
      const orgBalAfter1 = await ethers.provider.getBalance(organizer.address);

      const expectedTranche1 = (goal * 70n) / 100n; // 0.7 ETH
      expect(orgBalAfter1 + gasW - orgBalBefore).to.equal(expectedTranche1);

      let p = await dao.getProposal(proposalId);
      expect(p.status).to.equal(5); // Status.Reporting
      expect(p.firstTrancheWithdrawn).to.be.true;

      // 3. Organizer submits report
      await expect(
        dao
          .connect(organizer)
          .submitReport(proposalId, "ipfs://QmReportDoc", ethers.parseEther("0.68"))
      )
        .to.emit(dao, "ReportSubmitted")
        .withArgs(proposalId, "ipfs://QmReportDoc", ethers.parseEther("0.68"));

      p = await dao.getProposal(proposalId);
      expect(p.reportCID).to.equal("ipfs://QmReportDoc");
      expect(p.spent).to.equal(ethers.parseEther("0.68"));
      expect(p.reportEnd).to.be.greaterThan(0n);

      // 4. Community votes on report
      await dao.connect(voter1).voteReport(proposalId, true);
      await dao.connect(voter2).voteReport(proposalId, true);

      // Fast forward past report voting duration
      await time.increase(REPORT_DURATION + 1);

      // 5. Finalize report -> Organizer receives remaining 30% (0.3 ETH)
      const expectedTranche2 = goal - expectedTranche1; // 0.3 ETH
      const orgBalBefore2 = await ethers.provider.getBalance(organizer.address);

      await expect(dao.finalizeReport(proposalId))
        .to.emit(dao, "ReportFinalized")
        .withArgs(proposalId, 6); // Status.Completed

      const orgBalAfter2 = await ethers.provider.getBalance(organizer.address);
      expect(orgBalAfter2 - orgBalBefore2).to.equal(expectedTranche2);

      p = await dao.getProposal(proposalId);
      expect(p.status).to.equal(6); // Status.Completed
    });

    it("Should support disputed path: report rejected -> remaining 30% refunded to contributors", async function () {
      await dao.connect(donor).contribute(proposalId, { value: goal });
      await dao.finalizeFunding(proposalId);
      await dao.connect(organizer).withdrawFirstTranche(proposalId);

      await dao
        .connect(organizer)
        .submitReport(proposalId, "ipfs://QmFakeReport", ethers.parseEther("1.0"));

      // Community votes against report
      await dao.connect(voter1).voteReport(proposalId, false);
      await time.increase(REPORT_DURATION + 1);

      await expect(dao.finalizeReport(proposalId))
        .to.emit(dao, "ReportFinalized")
        .withArgs(proposalId, 7); // Status.Disputed

      let p = await dao.getProposal(proposalId);
      expect(p.status).to.equal(7); // Status.Disputed

      // Donor claims 30% refund
      const balBefore = await ethers.provider.getBalance(donor.address);
      const tx = await dao.connect(donor).claimRefund(proposalId);
      const receipt = await tx.wait();
      const gas = receipt!.gasUsed * receipt!.gasPrice;
      const balAfter = await ethers.provider.getBalance(donor.address);

      const expectedRefund = (goal * 30n) / 100n; // 0.3 ETH
      expect(balAfter + gas - balBefore).to.equal(expectedRefund);

      // Should prevent duplicate disputed refund claim
      await expect(dao.connect(donor).claimRefund(proposalId)).to.be.revertedWith(
        "Already claimed disputed refund"
      );
    });
  });

  describe("Edge Cases & Access Control", function () {
    it("Should reject invalid proposal parameters (empty title, 0 goal, 0 fundingDuration)", async function () {
      await expect(
        dao.connect(organizer).createProposal("", "ipfs://cid", ethers.parseEther("1"), 3600)
      ).to.be.revertedWith("Title cannot be empty");

      await expect(
        dao.connect(organizer).createProposal("Valid Title", "ipfs://cid", 0, 3600)
      ).to.be.revertedWith("Goal must be > 0");

      await expect(
        dao.connect(organizer).createProposal("Valid Title", "ipfs://cid", ethers.parseEther("1"), 0)
      ).to.be.revertedWith("Funding duration must be > 0");
    });

    it("Should reject voting after deadline and early finalization", async function () {
      await dao.connect(organizer).createProposal("Workshop AI", "ipfs://ai", ethers.parseEther("1"), 3600);
      await expect(dao.finalizeVoting(1)).to.be.revertedWith("Voting duration has not ended");

      await time.increase(VOTING_DURATION + 1);
      await expect(dao.connect(voter1).vote(1, true)).to.be.revertedWith("Voting has ended");

      // Finalizing with 0 votes fails quorum -> Rejected
      await dao.finalizeVoting(1);
      expect((await dao.getProposal(1)).status).to.equal(1);
    });

    it("Should restrict tranche withdrawal and report submission to organizer only", async function () {
      await dao.connect(organizer).createProposal("Hackathon", "ipfs://hack", ethers.parseEther("1"), 3600);
      await dao.connect(voter1).vote(1, true);
      await time.increase(VOTING_DURATION + 1);
      await dao.finalizeVoting(1);
      await dao.connect(donor).contribute(1, { value: ethers.parseEther("1") });
      await dao.finalizeFunding(1);

      await expect(dao.connect(voter1).withdrawFirstTranche(1)).to.be.revertedWith(
        "Only organizer can withdraw"
      );
      await dao.connect(organizer).withdrawFirstTranche(1);

      await expect(
        dao.connect(voter1).submitReport(1, "ipfs://fake", ethers.parseEther("0.5"))
      ).to.be.revertedWith("Only organizer can submit report");

      await expect(
        dao.connect(organizer).submitReport(1, "", ethers.parseEther("0.5"))
      ).to.be.revertedWith("Report CID cannot be empty");
    });

    it("Should return all proposals via getAllProposals", async function () {
      await dao.connect(organizer).createProposal("Event 1", "cid1", ethers.parseEther("1"), 3600);
      await dao.connect(organizer).createProposal("Event 2", "cid2", ethers.parseEther("2"), 7200);
      const all = await dao.getAllProposals();
      expect(all.length).to.equal(2);
      expect(all[0].title).to.equal("Event 1");
      expect(all[1].title).to.equal("Event 2");
    });
  });
});
