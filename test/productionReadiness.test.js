const {expect}=require("chai");
const {ethers}=require("hardhat");
const C=require("../recognition/CIEL_CERTIFICATE.json");
const U=ethers.parseEther, ev=ethers.id("synthetic readiness evidence");
const packets=Object.fromEntries(C.cases.map(c=>[c.id,c.packet]));
async function setup(initial="1000",cap="1000000"){
  const [treasury,recipient,r1,r2,r3]=await ethers.getSigners();
  const token=await (await ethers.getContractFactory("EquilibriaCielTest")).deploy(U(initial),U(cap),treasury.address,r1.address,r2.address,r3.address);
  const v=await (await ethers.getContractFactory("IELCielSettlementTest")).deploy(token.target);
  const t=(await ethers.provider.getBlock("latest")).timestamp;
  await ethers.provider.send("evm_setNextBlockTimestamp",[(Math.floor(t/86400)+1)*86400+100]);
  await ethers.provider.send("evm_mine",[]);
  const report=async(id)=>({epoch:await token.currentEpoch(),observedAt:(await ethers.provider.getBlock("latest")).timestamp,
    supply:await token.totalSupply(),previousPolicyHead:await token.policyHead(),packet:packets[id],evidenceHash:ev});
  return {treasury,recipient,r1,r2,r3,token,v,report};
}
describe("Sepolia C-IEL release gates and production negative controls",function(){
  it("split report votes cannot be combined; same reporter cannot vote again",async()=>{
    const {token,r1,r2,r3,report}=await setup();
    const a=await report("robust-expand"), b={...a,evidenceHash:ethers.id("different evidence")};
    await token.connect(r1).attest(a); await token.connect(r2).attest(b);
    await expect(token.execute(a)).revertedWith("No quorum");
    await expect(token.connect(r2).attest(a)).revertedWith("Already voted");
    await token.connect(r3).attest(a);await token.execute(a);
    expect(await token.totalSupply()).eq(U("1010"));
  });
  it("expires voted evidence even with quorum",async()=>{
    const {token,r1,r2,report}=await setup();
    const a=await report("robust-expand");
    await token.connect(r1).attest(a);await token.connect(r2).attest(a);
    await ethers.provider.send("evm_setNextBlockTimestamp",[a.observedAt+3601]);
    await expect(token.execute(a)).revertedWith("Stale or future evidence");
    expect(await token.totalSupply()).eq(U("1000"));
  });
  it("caps expansion at the exact remaining headroom",async()=>{
    const {token,r1,r2,report}=await setup("1000","1003");
    const a=await report("robust-expand");
    await token.connect(r1).attest(a);await token.connect(r2).attest(a);
    const q=await token.quote(a);expect(q[0]).eq(1);expect(q[1]).eq(U("3"));
    await token.execute(a);expect(await token.totalSupply()).eq(U("1003"));
  });
  it("contraction cannot burn from a holder or treasury without allowance",async()=>{
    const {token,r1,r2,recipient,report}=await setup();
    await token.transfer(recipient.address,U("100"));
    const a=await report("robust-contract");
    await token.connect(r1).attest(a);await token.connect(r2).attest(a);
    const q=await token.quote(a);expect(q[0]).eq(0);expect(q[1]).eq(0);
    await token.execute(a);expect(await token.balanceOf(recipient.address)).eq(U("100"));
    expect(await token.totalSupply()).eq(U("1000"));
  });
  it("demonstrates scope: ERC20 transfer is not a C-IEL settlement receipt",async()=>{
    const {token,v,recipient}=await setup();
    await token.transfer(recipient.address,U("1"));
    expect(await token.balanceOf(recipient.address)).eq(U("1"));
    expect(await v.sequence()).eq(0);expect(await v.head()).eq(ethers.ZeroHash);
    await token.transfer(v.target,U("2"));
    expect(await token.balanceOf(v.target)).eq(U("2"));expect(await v.totalClaims()).eq(0);
    await expect(v.withdraw(U("1"),0,ev)).revertedWith("Insufficient claim");
  });
  it("stale global receipt head rejects a send after another valid deposit",async()=>{
    const {token,v,treasury,recipient}=await setup();
    await token.transfer(recipient.address,U("2"));
    await token.approve(v.target,U("10"));await v.deposit(U("10"),0,ev);
    const oldHead=await v.head();
    await token.connect(recipient).approve(v.target,U("2"));
    await v.connect(recipient).deposit(U("2"),0,ev);
    await expect(v.send(recipient.address,U("1"),1,ev,U("10"),U("2"),oldHead)).revertedWith("Stale recognition cut");
    await v.send(recipient.address,U("1"),1,ev,U("10"),U("2"),await v.head());
    expect(await v.balanceOf(treasury.address)).eq(U("9"));
    expect(await v.balanceOf(recipient.address)).eq(U("3"));
    expect(await v.totalClaims()).eq(U("12"));
    expect(await token.balanceOf(v.target)).eq(U("12"));
  });
});
