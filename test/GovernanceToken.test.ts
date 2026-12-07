import { expect } from "chai";
import { ethers } from "hardhat";
import { GovernanceToken } from "../typechain-types";
import { SignerWithAddress } from "@nomicfoundation/hardhat-ethers/signers";

describe("GovernanceToken", function () {
  let token: GovernanceToken;
  let owner: SignerWithAddress;
  let user1: SignerWithAddress;
  let user2: SignerWithAddress;
  let daoMock: SignerWithAddress;

  beforeEach(async function () {
    [owner, user1, user2, daoMock] = await ethers.getSigners();

    const TokenFactory = await ethers.getContractFactory("GovernanceToken");
    token = (await TokenFactory.deploy(owner.address)) as GovernanceToken;
    await token.waitForDeployment();
  });

  it("Should initialize with correct name and symbol", async function () {
    expect(await token.name()).to.equal("Event Governance Token");
    expect(await token.symbol()).to.equal("EVT");
    expect(await token.RATE()).to.equal(1000n);
  });

  it("Should allow user to join DAO by sending ETH and receive EVT", async function () {
    const ethAmount = ethers.parseEther("1.0");
    await expect(token.connect(user1).joinDAO({ value: ethAmount }))
      .to.emit(token, "JoinedDAO")
      .withArgs(user1.address, ethAmount, ethers.parseEther("1000.0"));

    const balance = await token.balanceOf(user1.address);
    expect(balance).to.equal(ethers.parseEther("1000.0"));

    // User should have self-delegated and received voting power
    const votes = await token.getVotes(user1.address);
    expect(votes).to.equal(ethers.parseEther("1000.0"));
    expect(await token.delegates(user1.address)).to.equal(user1.address);
  });

  it("Should forward ETH to DAO address when DAO is set", async function () {
    await token.connect(owner).setDAO(daoMock.address);
    expect(await token.dao()).to.equal(daoMock.address);

    const ethAmount = ethers.parseEther("0.5");
    const daoBalBefore = await ethers.provider.getBalance(daoMock.address);

    await token.connect(user2).joinDAO({ value: ethAmount });

    const daoBalAfter = await ethers.provider.getBalance(daoMock.address);
    expect(daoBalAfter - daoBalBefore).to.equal(ethAmount);
  });

  it("Should reject setDAO by non-owner", async function () {
    await expect(
      token.connect(user1).setDAO(daoMock.address)
    ).to.be.revertedWithCustomError(token, "OwnableUnauthorizedAccount");
  });

  it("Should reject joinDAO with zero ETH and setDAO with zero address", async function () {
    await expect(token.connect(user1).joinDAO({ value: 0 })).to.be.revertedWith("Must send ETH");
    await expect(token.connect(owner).setDAO(ethers.ZeroAddress)).to.be.revertedWith("Invalid DAO address");
  });

  it("Should allow owner to withdrawTreasury and reject non-owner or excess amount", async function () {
    await token.connect(user1).joinDAO({ value: ethers.parseEther("0.4") });
    await expect(
      token.connect(user1).withdrawTreasury(user1.address, ethers.parseEther("0.1"))
    ).to.be.revertedWithCustomError(token, "OwnableUnauthorizedAccount");

    await expect(
      token.connect(owner).withdrawTreasury(owner.address, ethers.parseEther("1.0"))
    ).to.be.revertedWith("Insufficient balance");

    const balBefore = await ethers.provider.getBalance(user2.address);
    await token.connect(owner).withdrawTreasury(user2.address, ethers.parseEther("0.4"));
    const balAfter = await ethers.provider.getBalance(user2.address);
    expect(balAfter - balBefore).to.equal(ethers.parseEther("0.4"));
  });
});
