const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("Equilibria v0.2", function () {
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

    await engine.updateSignals(
      ethers.parseEther("10"),
      ethers.parseEther("1"),
      ethers.parseEther("0.1")
    );

    await policy.setInvariantEngine(await engine.getAddress());

    await token.connect(treasury).transferOwnership(owner.address);
    await token.setPolicyController(await policy.getAddress());

    return { owner, treasury, user, token, policy, engine, initialSupply, maxSupply, oneDay, expansionBps };
  }

  it("mints initial supply to treasury and transfers ownership", async function () {
    const { owner, treasury, token, initialSupply } = await deployFixture();

    expect(await token.balanceOf(treasury.address)).to.equal(initialSupply);
    expect(await token.owner()).to.equal(owner.address);
  });

  it("does not expose arbitrary owner minting", async function () {
    const { token } = await deployFixture();
    expect(token.mint).to.equal(undefined);
  });

  it("allows policy minting within adjustment limit", async function () {
    const { owner, user, token, policy, oneDay } = await deployFixture();

    await ethers.provider.send("evm_increaseTime", [oneDay + 1]);
    await ethers.provider.send("evm_mine");

    const amount = ethers.parseEther("10");

    await policy.connect(owner).expandSupply(user.address, amount);

    expect(await token.balanceOf(user.address)).to.equal(amount);
  });

  it("blocks policy minting above adjustment limit", async function () {
    const { owner, user, policy, oneDay } = await deployFixture();

    await ethers.provider.send("evm_increaseTime", [oneDay + 1]);
    await ethers.provider.send("evm_mine");

    const excessiveAmount = ethers.parseEther("100");

    await expect(
      policy.connect(owner).expandSupply(user.address, excessiveAmount)
    ).to.be.revertedWith("Policy: amount exceeds limit");
  });

  it("allows treasury burn after allowance", async function () {
    const { owner, treasury, token, policy, initialSupply } = await deployFixture();

    const burnAmount = ethers.parseEther("100");

    await token.connect(treasury).approve(await policy.getAddress(), burnAmount);
    await policy.connect(owner).burnTreasurySupply(burnAmount);

    expect(await token.balanceOf(treasury.address)).to.equal(initialSupply - burnAmount);
  });

  it("can disable policy minting", async function () {
    const { owner, user, policy, oneDay } = await deployFixture();

    await policy.connect(owner).setExpansionPaused(true);

    await ethers.provider.send("evm_increaseTime", [oneDay + 1]);
    await ethers.provider.send("evm_mine");

    await expect(
      policy.connect(owner).expandSupply(user.address, ethers.parseEther("1"))
    ).to.be.revertedWith("Policy: expansion paused");
  });
});
