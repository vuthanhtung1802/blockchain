import { ethers, network } from "hardhat";
import * as fs from "fs";
import * as path from "path";

async function main() {
  const [deployer] = await ethers.getSigners();
  console.log("==================================================");
  console.log(`Deploying contracts with account: ${deployer.address}`);
  console.log(`Network: ${network.name} (chainId: ${(await ethers.provider.getNetwork()).chainId})`);
  console.log("==================================================");

  // 1. Deploy GovernanceToken
  const TokenFactory = await ethers.getContractFactory("GovernanceToken");
  const token = await TokenFactory.deploy(deployer.address);
  await token.waitForDeployment();
  const tokenAddress = await token.getAddress();
  console.log(`✅ GovernanceToken deployed to: ${tokenAddress}`);

  // Configurable durations: 3 days on testnet/mainnet, 10 minutes on local for easy testing if desired
  const isLocal = network.name === "localhost" || network.name === "hardhat";
  const votingDuration = isLocal ? 600 : 3 * 24 * 3600; // 10 mins or 3 days
  const reportVotingDuration = isLocal ? 600 : 3 * 24 * 3600;
  const quorumNumerator = 10n; // 10%
  const firstTranchePct = 70n; // 70%
  const minProposerTokens = ethers.parseEther("100"); // 100 EVT

  // 2. Deploy EventDAO
  const DAOFactory = await ethers.getContractFactory("EventDAO");
  const dao = await DAOFactory.deploy(
    tokenAddress,
    votingDuration,
    reportVotingDuration,
    quorumNumerator,
    firstTranchePct,
    minProposerTokens
  );
  await dao.waitForDeployment();
  const daoAddress = await dao.getAddress();
  console.log(`✅ EventDAO deployed to: ${daoAddress}`);

  // 3. Link Token to DAO
  const setDaoTx = await token.setDAO(daoAddress);
  await setDaoTx.wait();
  console.log(`🔗 Token DAO address set to EventDAO`);

  // 4. Export configuration and ABIs for Frontend
  const frontendConfigDir = path.join(__dirname, "../frontend/src");
  const frontendAbiDir = path.join(__dirname, "../frontend/src/abi");

  if (!fs.existsSync(frontendAbiDir)) {
    fs.mkdirSync(frontendAbiDir, { recursive: true });
  }

  // Copy ABIs from artifacts
  const tokenArtifact = await import("../artifacts/contracts/GovernanceToken.sol/GovernanceToken.json");
  const daoArtifact = await import("../artifacts/contracts/EventDAO.sol/EventDAO.json");

  fs.writeFileSync(
    path.join(frontendAbiDir, "GovernanceToken.json"),
    JSON.stringify(tokenArtifact.abi, null, 2)
  );
  fs.writeFileSync(
    path.join(frontendAbiDir, "EventDAO.json"),
    JSON.stringify(daoArtifact.abi, null, 2)
  );

  const chainId = (await ethers.provider.getNetwork()).chainId;
  const configContent = `// Tự động sinh từ scripts/deploy.ts
export const CONTRACT_CONFIG = {
  chainId: ${chainId},
  daoAddress: "${daoAddress}",
  tokenAddress: "${tokenAddress}",
  networkName: "${network.name}",
};
`;

  fs.writeFileSync(path.join(frontendConfigDir, "config.ts"), configContent);
  console.log(`📁 Contract ABIs and config written to frontend/src/`);

  // 5. Seed initial demo data on local development
  if (isLocal) {
    console.log("🌱 Seeding multi-stage demo data for local environment...");
    const [, member2, member3] = await ethers.getSigners();

    // Members join DAO
    await (await token.connect(deployer).joinDAO({ value: ethers.parseEther("1.0") })).wait(); // 1000 EVT
    await (await token.connect(member2).joinDAO({ value: ethers.parseEther("0.8") })).wait(); // 800 EVT
    await (await token.connect(member3).joinDAO({ value: ethers.parseEther("0.5") })).wait(); // 500 EVT
    await ethers.provider.send("evm_mine", []);

    // Proposal #1 -> Completed (full happy-path lifecycle)
    await (
      await dao.connect(member2).createProposal(
        "Workshop Solidity & Bảo mật Smart Contract",
        JSON.stringify({
          description: "Chuỗi 2 buổi thực hành viết và kiểm thử hợp đồng thông minh bằng Hardhat & OpenZeppelin cho sinh viên năm 3–4.",
          location: "Hội trường B4 — ĐH Bách Khoa",
          date: "2026-11-18",
          organizerName: "CLB An toàn thông tin",
          category: "Workshop",
        }),
        ethers.parseEther("1.0"),
        7 * 24 * 3600
      )
    ).wait();
    await (await dao.connect(deployer).vote(1, true)).wait();
    await (await dao.connect(member3).vote(1, true)).wait();
    await ethers.provider.send("evm_increaseTime", [610]);
    await ethers.provider.send("evm_mine", []);
    await (await dao.finalizeVoting(1)).wait();
    await (await dao.connect(deployer).contribute(1, { value: ethers.parseEther("0.6") })).wait();
    await (await dao.connect(member3).contribute(1, { value: ethers.parseEther("0.4") })).wait();
    await (await dao.finalizeFunding(1)).wait();
    await (await dao.connect(member2).withdrawFirstTranche(1)).wait();
    await (
      await dao.connect(member2).submitReport(
        1,
        JSON.stringify({
          summary: "Đã tổ chức thành công với 145 sinh viên tham dự, hoàn thiện 3 bài lab kiểm thử Reentrancy & ERC20Votes.",
          attendees: 145,
          evidence: "ipfs://QmWorkshopSolidity2026Report",
        }),
        ethers.parseEther("0.96")
      )
    ).wait();
    await (await dao.connect(deployer).voteReport(1, true)).wait();
    await (await dao.connect(member3).voteReport(1, true)).wait();
    await ethers.provider.send("evm_increaseTime", [610]);
    await ethers.provider.send("evm_mine", []);
    await (await dao.finalizeReport(1)).wait();
    console.log("✨ Seeded proposal #1 (Completed)");

    // Proposal #2 -> Funded first, then submitReport after #3's time jump so reportEnd stays active!
    await (
      await dao.connect(deployer).createProposal(
        "Ngày hội Tình nguyện Xanh & Số hóa Thư viện",
        JSON.stringify({
          description: "Trang bị máy quét tài liệu và tổ chức tình nguyện phân loại 2.000 đầu sách giáo trình mở cho tân sinh viên.",
          location: "Thư viện Trung tâm Khu A",
          date: "2026-11-28",
          organizerName: "Đội Công tác Xã hội",
          category: "Cộng đồng",
        }),
        ethers.parseEther("0.8"),
        5 * 24 * 3600
      )
    ).wait();
    await (await dao.connect(member2).vote(2, true)).wait();
    await (await dao.connect(member3).vote(2, true)).wait();
    await ethers.provider.send("evm_increaseTime", [610]);
    await ethers.provider.send("evm_mine", []);
    await (await dao.finalizeVoting(2)).wait();
    await (await dao.connect(member2).contribute(2, { value: ethers.parseEther("0.8") })).wait();
    await (await dao.finalizeFunding(2)).wait();

    // Proposal #3 -> Fundraising (active contribution phase)
    await (
      await dao.connect(member3).createProposal(
        "Giải đấu Thể thao Điện tử Sinh viên Open Cup",
        JSON.stringify({
          description: "Giải đấu giao lưu liên khoa với hệ thống livestream, bình luận viên và quỹ giải thưởng minh bạch qua escrow.",
          location: "Nhà thi đấu Đa năng",
          date: "2026-12-20",
          organizerName: "Hội Sinh viên Khoa CNTT",
          category: "Giải đấu",
        }),
        ethers.parseEther("1.2"),
        7 * 24 * 3600
      )
    ).wait();
    await (await dao.connect(deployer).vote(3, true)).wait();
    await (await dao.connect(member2).vote(3, true)).wait();
    await ethers.provider.send("evm_increaseTime", [610]);
    await ethers.provider.send("evm_mine", []);
    await (await dao.finalizeVoting(3)).wait();
    await (await dao.connect(deployer).contribute(3, { value: ethers.parseEther("0.45") })).wait();
    console.log("✨ Seeded proposal #3 (Fundraising)");

    // Now withdraw tranche 1 & submit report for Proposal #2 so reportEnd is fresh (~10 mins)
    await (await dao.connect(deployer).withdrawFirstTranche(2)).wait();
    await (
      await dao.connect(deployer).submitReport(
        2,
        JSON.stringify({
          summary: "Đã bàn giao 2 máy quét sách và số hóa 2.150 đầu sách. Đính kèm hóa đơn VAT và biên bản bàn giao thư viện.",
          attendees: 62,
          evidence: "ipfs://QmGreenLibraryReport2026",
        }),
        ethers.parseEther("0.78")
      )
    ).wait();
    console.log("✨ Seeded proposal #2 (Reporting)");

    // Proposal #4 -> Voting (newly opened for governance vote)
    await (
      await dao.connect(deployer).createProposal(
        "Web3 University Hackathon 2026",
        JSON.stringify({
          description: "Cuộc thi lập trình DApp 36 giờ dành cho sinh viên công nghệ, tổng giải thưởng 1.5 ETH cùng cố vấn kỹ thuật từ doanh nghiệp.",
          location: "Tòa nhà Innovation Hub / Hybrid",
          date: "2026-12-28",
          organizerName: "Ban điều hành CLB Blockchain",
          category: "Hackathon",
        }),
        ethers.parseEther("1.5"),
        7 * 24 * 3600
      )
    ).wait();
    await (await dao.connect(member2).vote(4, true)).wait();
    console.log("✨ Seeded proposal #4 (Voting)");
  }

  console.log("==================================================");
  console.log("🚀 Deployment completed successfully!");
  console.log("==================================================");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
