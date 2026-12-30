const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("EquilibriaInvariantEngine v0.3", function () {
  async function deployFixture() {
    const [owner] = await ethers.getSigners();

    const minimumScore = ethers.parseEther("1");

    const Engine = await ethers.getContractFactory("EquilibriaInvariantEngine");
    const engine = await Engine.deploy(owner.address, minimumScore);
    await engine.waitForDeployment();

    return { owner, engine, minimumScore };
  }

  it("stores invariant signals and computes score", async function () {
    const { engine } = await deployFixture();

    const liquidity = ethers.parseEther("10");
    const volatility = ethers.parseEther("2");
    const supplyRatio = ethers.parseEther("0.2");

    await engine.updateSignals(liquidity, volatility, supplyRatio);

    expect(await engine.liquiditySignal()).to.equal(liquidity);
    expect(await engine.volatilitySignal()).to.equal(volatility);
    expect(await engine.supplyRatio()).to.equal(supplyRatio);
    expect(await engine.invariantScore()).to.be.gt(0);
  });

  it("blocks invalid supply ratio above 1", async function () {
    const { engine } = await deployFixture();

    await expect(
      engine.updateSignals(
        ethers.parseEther("10"),
        ethers.parseEther("2"),
        ethers.parseEther("1.1")
      )
    ).to.be.revertedWith("Invariant: supply ratio above 1");
  });

  it("reports whether expansion is allowed", async function () {
    const { engine } = await deployFixture();

    await engine.updateSignals(
      ethers.parseEther("10"),
      ethers.parseEther("1"),
      ethers.parseEther("0.1")
    );

    expect(await engine.canExpand()).to.equal(true);
  });
});
