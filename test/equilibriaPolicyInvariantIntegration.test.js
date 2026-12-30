const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("Equilibria v0.4 Policy-Invariant Integration", function () {
  async function deployFixture() {
    const [owner, treasury, user] = await ethers.getSigners();

    const initialSupply = ethers.parseEther("1000");
    const maxSupply = ethers.parseEther("1000000");
    const oneDay = 24 * 60 * 60;
    const expansionBps = 100;

    const Equilibria = await ethers.getContractFactory("Equilibria");
    const token = await Equilibria.deploy(initialSupply, maxSupply, treasury.address);
    await token.waitForDeployment();

    const EquilibriaPolicy = await ethers.getContractFactory("EquilibriaPolicy");
    const policy = await EquilibriaPolicy.deploy(
      await token.getAddress(),
      treasury.address,
      oneDay,
      expansionBps,
      owner.address
    );
    await policy.waitForDeployment();

    const Engine = await ethers.getContractFactory("EquilibriaInvariantEngine");
    const engine = await Engine.deploy(owner.address, ethers.parseEther("1"));
    await engine.waitForDeployment();

    await token.connect(treasury).transferOwnership(owner.address);
    await token.setPolicyController(await policy.getAddress());

    return { owner, treasury, user, token, policy, engine, oneDay };
  }

  it("blocks expansion when no invariant engine is configured", async function () {
    const { owner, user, policy, oneDay } = await deployFixture();

    await ethers.provider.send("evm_increaseTime", [oneDay + 1]);
    await ethers.provider.send("evm_mine");

    await expect(
      policy.connect(owner).expandSupply(user.address, ethers.parseEther("1"))
    ).to.be.revertedWith("Policy: invariant blocks expansion");
  });

  it("blocks expansion when invariant score is too low", async function () {
    const { owner, user, policy, engine, oneDay } = await deployFixture();

    await policy.setInvariantEngine(await engine.getAddress());

    await engine.updateSignals(
      ethers.parseEther("0.1"),
      ethers.parseEther("100"),
      ethers.parseEther("0.9")
    );

    await ethers.provider.send("evm_increaseTime", [oneDay + 1]);
    await ethers.provider.send("evm_mine");

    await expect(
      policy.connect(owner).expandSupply(user.address, ethers.parseEther("1"))
    ).to.be.revertedWith("Policy: invariant blocks expansion");
  });

  it("allows expansion when invariant score is healthy", async function () {
    const { owner, user, token, policy, engine, oneDay } = await deployFixture();

    await policy.setInvariantEngine(await engine.getAddress());

    await engine.updateSignals(
      ethers.parseEther("10"),
      ethers.parseEther("1"),
      ethers.parseEther("0.1")
    );

    await ethers.provider.send("evm_increaseTime", [oneDay + 1]);
    await ethers.provider.send("evm_mine");

    await policy.connect(owner).expandSupply(user.address, ethers.parseEther("1"));

    expect(await token.balanceOf(user.address)).to.equal(ethers.parseEther("1"));
  });
});
