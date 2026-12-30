const { expect } = require("chai");
const { ethers } = require("hardhat");

const DAY = 86400;
const HOUR = 3600;
const hash = ethers.id("synthetic candidate evidence, not market data");

describe("Equilibria recognition test v0.6", function () {
  async function fixture(initial = 1000n, cap = 2000n) {
    const [treasury, a, b, c, outsider] = await ethers.getSigners();
    const T = await ethers.getContractFactory("EquilibriaRecognitionTest");
    const token = await T.deploy(initial, cap, treasury.address, a.address, b.address, c.address);
    await token.waitForDeployment();
    const now = (await ethers.provider.getBlock("latest")).timestamp;
    await ethers.provider.send("evm_setNextBlockTimestamp", [Math.floor(now/DAY)*DAY + DAY + 100]);
    await ethers.provider.send("evm_mine");
    async function report(lo, hi, overrides = {}) {
      const observedAt = (await ethers.provider.getBlock("latest")).timestamp;
      return { epoch: Math.floor(observedAt/DAY), observedAt, supply: await token.totalSupply(),
        lowerBps: lo, upperBps: hi, evidenceHash: hash, ...overrides };
    }
    async function quorum(r) {
      await token.connect(a).attest(r);
      await token.connect(b).attest(r);
    }
    return { token, treasury, a, b, c, outsider, report, quorum, T };
  }

  it("exposes no owner or replaceable mint controller", async function () {
    const { token, treasury } = await fixture();
    expect(await token.symbol()).to.equal("tEQL");
    expect(await token.balanceOf(treasury.address)).to.equal(1000n);
    expect(token.owner).to.equal(undefined);
    expect(token.policyMint).to.equal(undefined);
    expect(token.setPolicyController).to.equal(undefined);
  });

  it("blocks outsider, missing quorum, duplicate vote and replay; mints exact bound to treasury", async function () {
    const { token, treasury, a, b, outsider, report } = await fixture();
    const r = await report(125, 900);
    await expect(token.connect(outsider).attest(r)).to.be.revertedWith("Not reporter");
    await token.connect(a).attest(r);
    await expect(token.connect(a).attest(r)).to.be.revertedWith("Already voted");
    await expect(token.connect(outsider).execute(r)).to.be.revertedWith("No quorum");
    await token.connect(b).attest(r);
    expect(await token.quote(r)).to.deep.equal([1n, 10n]);
    await expect(token.connect(outsider).execute(r)).to.emit(token, "Settled")
      .withArgs(r.epoch, await token.reportHash(r), hash, 1n, 10n, 1000n, 1010n);
    expect(await token.balanceOf(treasury.address)).to.equal(1010n);
    await expect(token.execute(r)).to.be.revertedWith("Invalid or settled epoch");
  });

  it("conflicting honest reports do not combine into quorum", async function () {
    const { token, a, b, report } = await fixture();
    const r = await report(125, 900);
    const s = { ...r, lowerBps: -900 };
    await token.connect(a).attest(r);
    await token.connect(b).attest(s);
    expect(await token.reportHash(r)).not.to.equal(await token.reportHash(s));
    await expect(token.execute(r)).to.be.revertedWith("No quorum");
    await expect(token.execute(s)).to.be.revertedWith("No quorum");
  });

  it("holds on zero crossing or contact with deadband", async function () {
    const { token, report, quorum } = await fixture();
    for(const [lo, hi] of [[-900,900],[-900,-25],[25,900],[-25,25]]) {
      expect(await token.quote(await report(lo,hi))).to.deep.equal([0n, 0n]);
    }
    const r = await report(-900,900);
    await quorum(r);
    await token.execute(r);
    expect(await token.totalSupply()).to.equal(1000n);
    expect(await token.executed(r.epoch)).to.equal(true);
  });

  it("burns only explicitly authorized treasury tokens, clipped by allowance", async function () {
    const { token, treasury, outsider, report, quorum } = await fixture();
    await token.transfer(outsider.address, 500n);
    const r = await report(-900, -125);
    expect(await token.quote(r)).to.deep.equal([0n, 0n]);
    await token.connect(treasury).approve(await token.getAddress(), 3n);
    expect(await token.quote(r)).to.deep.equal([-1n, 3n]);
    await quorum(r);
    await token.execute(r);
    expect(await token.balanceOf(outsider.address)).to.equal(500n);
    expect(await token.balanceOf(treasury.address)).to.equal(497n);
    expect(await token.totalSupply()).to.equal(997n);
    expect(await token.allowance(treasury.address, await token.getAddress())).to.equal(0n);
  });

  it("clips mint to cap and floors token atoms", async function () {
    const { token, report, quorum } = await fixture(1000n, 1002n);
    const r = await report(10000,10000);
    expect(await token.quote(r)).to.deep.equal([1n, 2n]);
    await quorum(r);
    await token.execute(r);
    expect(await token.totalSupply()).to.equal(1002n);
    const next = await fixture(9n,1000n);
    expect(await next.token.quote(await next.report(10000,10000))).to.deep.equal([0n,0n]);
  });

  it("rejects invalid interval, stale, future, missing evidence, wrong supply and cross-contract replay", async function () {
    const { token, a, report, quorum, T, treasury, b, c } = await fixture();
    for(const [r, reason] of [
      [await report(100, 99), "Invalid interval"],
      [await report(-10001, 0), "Invalid interval"],
      [await report(0, 10001), "Invalid interval"],
      [await report(100, 200, {supply:999n}), "Supply changed"],
      [await report(100, 200, {evidenceHash:ethers.ZeroHash}), "Missing evidence"],
    ]) await expect(token.connect(a).attest(r)).to.be.revertedWith(reason);
    const r = await report(125,900);
    await expect(token.connect(a).attest({...r, observedAt:r.observedAt+100})).to.be.revertedWith("Stale or future evidence");
    await quorum(r);
    const other = await T.deploy(1000n,2000n,treasury.address,a.address,b.address,c.address);
    expect(await other.reportHash(r)).not.to.equal(await token.reportHash(r));
    await expect(other.execute(r)).to.be.revertedWith("No quorum");
    await ethers.provider.send("evm_increaseTime",[HOUR+1]);
    await ethers.provider.send("evm_mine");
    await expect(token.execute(r)).to.be.revertedWith("Stale or future evidence");
  });

  it("enforces rolling cooldown even across epoch boundary", async function () {
    const { token, report, quorum } = await fixture();
    let now = (await ethers.provider.getBlock("latest")).timestamp;
    const nextDay = Math.floor(now/DAY)*DAY + DAY;
    await ethers.provider.send("evm_setNextBlockTimestamp",[nextDay-30]);
    await ethers.provider.send("evm_mine");
    const r = await report(125,900);
    await quorum(r);
    await token.execute(r);
    await ethers.provider.send("evm_setNextBlockTimestamp",[nextDay+10]);
    await ethers.provider.send("evm_mine");
    const s = await report(125,900);
    await quorum(s);
    await expect(token.execute(s)).to.be.revertedWith("Cooldown");
    // Recovery after the rolling interval, in a fresh epoch.
    await ethers.provider.send("evm_setNextBlockTimestamp",[nextDay+DAY+100]);
    await ethers.provider.send("evm_mine");
    const t = await report(125,900);
    await quorum(t);
    await token.execute(t);
    expect(await token.totalSupply()).to.equal(1020n);
  });

  it("rejects duplicate reporters in deployment", async function () {
    const { T, treasury, a, b } = await fixture();
    await expect(T.deploy(1000n,2000n,treasury.address,a.address,a.address,b.address))
      .to.be.revertedWith("Duplicate reporter");
  });
});
