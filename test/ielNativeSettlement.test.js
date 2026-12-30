const { expect } = require("chai");
const { ethers } = require("hardhat");
const fs = require("node:fs");
const { createHash } = require("node:crypto");

const U = ethers.parseEther;
const ev = ethers.id("public synthetic evidence only");
async function setup() {
  const [a,b,c,d,e] = await ethers.getSigners();
  const token = await (await ethers.getContractFactory("EquilibriaRecognitionTest")).deploy(U("1000"),U("1000000"),a.address,c.address,d.address,e.address);
  const vault = await (await ethers.getContractFactory("IELNativeSettlementTest")).deploy(await token.getAddress());
  await token.approve(await vault.getAddress(),U("100"));
  return {a,b,c,d,e,token,vault};
}
function receiptRecord(vault,r) {
  const log = r.logs.find(l=>l.address.toLowerCase()===vault.target.toLowerCase()&&vault.interface.parseLog(l)?.name==="Receipt");
  const event = vault.interface.parseLog(log);
  const x=event.args;
  return {index:String(x.index),actor:x.actor.toLowerCase(),recipient:x.recipient.toLowerCase(),kind:Number(x.kind),amount:String(x.amount),nonce:String(x.nonce),evidence:x.evidence,claims:String(x.claims),entropy:String(x.entropyAfter),previous:x.previousHead,head:x.newHead,tx:r.hash,block:String(r.blockNumber),logIndex:String(log.index)};
}
describe("IEL native settlement test layer", function(){
  it("deposit, native transfer and withdrawal preserve exact backing and export local receipts",async()=>{
    const {a,b,token,vault}=await setup();
    const records=[];
    for(const tx of [await vault.deposit(U("100"),0,ev),await vault.send(b.address,U("37"),1,ev),await vault.connect(b).withdraw(U("12"),0,ev)]) records.push(receiptRecord(vault,await tx.wait()));
    expect(await vault.balanceOf(a.address)).eq(U("63")); expect(await vault.balanceOf(b.address)).eq(U("25"));
    expect(await vault.totalClaims()).eq(U("88"));expect(await token.balanceOf(vault.target)).eq(U("88"));expect(await token.balanceOf(b.address)).eq(U("12"));
    expect(await vault.sequence()).eq(3);expect(await vault.head()).eq(records.at(-1).head);
    const abi=ethers.AbiCoder.defaultAbiCoder(); const domain=ethers.sha256(ethers.toUtf8Bytes("IEL-EQL-SETTLEMENT-v1"));
    for(const r of records){
      const encoded=abi.encode(["bytes32","uint256","address","uint256","bytes32","uint8","address","address","uint256","uint256","bytes32","uint256","uint256"],[domain,31337,vault.target,r.index,r.previous,r.kind,r.actor,r.recipient,r.amount,r.nonce,r.evidence,r.claims,r.entropy]);
      expect("0x"+createHash("sha256").update(Buffer.from(encoded.slice(2),"hex")).digest("hex")).eq(r.head);
    }
    if(process.env.IEL_FIXTURE)fs.writeFileSync(process.env.IEL_FIXTURE,JSON.stringify({mode:"local-hardhat-synthetic",chainId:31337,settlement:vault.target.toLowerCase(),asset:token.target.toLowerCase(),records,checkpoint:{head:await vault.head(),sequence:"3",claims:String(await vault.totalClaims()),vaultBalance:String(await token.balanceOf(vault.target))}},null,2)+"\n");
  });
  it("rejects replay, overspending, foreign spending, zero and self transfer",async()=>{
    const {a,b,c,vault}=await setup();
    await vault.deposit(U("100"),0,ev);
    await vault.send(b.address,U("70"),1,ev);
    await expect(vault.send(c.address,U("1"),1,ev)).revertedWith("Stale nonce");
    await expect(vault.send(c.address,U("31"),2,ev)).revertedWith("Insufficient claim");
    await expect(vault.connect(c).withdraw(U("1"),0,ev)).revertedWith("Insufficient claim");
    await expect(vault.send(a.address,U("1"),2,ev)).revertedWith("Invalid recipient");
    await expect(vault.send(c.address,0,2,ev)).revertedWith("Zero amount");
    await expect(vault.send(c.address,1,2,ethers.ZeroHash)).revertedWith("Missing evidence");
    expect(await vault.sequence()).eq(2);expect(await vault.nextNonce(a.address)).eq(2);
  });
  it("serializes simultaneous conflicting sends; failed payment has no partial effects",async()=>{
    const {a,b,c,vault}=await setup();
    await vault.deposit(U("100"),0,ev);
    const results=await Promise.allSettled([vault.send(b.address,U("80"),1,ev),vault.send(c.address,U("80"),1,ev)]);
    expect(results.filter(x=>x.status==="fulfilled").length).eq(1);
    expect(await vault.balanceOf(a.address)).eq(U("20"));
    expect(await vault.balanceOf(b.address)+await vault.balanceOf(c.address)).eq(U("80"));
    expect(await vault.totalClaims()).eq(U("100"));expect(await vault.sequence()).eq(2);
  });
  it("direct ERC20 donations never create a claim or authorize a withdrawal",async()=>{
    const {a,b,token,vault}=await setup();
    await token.transfer(vault.target,U("5"));expect(await vault.totalClaims()).eq(0);
    await expect(vault.withdraw(U("5"),0,ev)).revertedWith("Insufficient claim");
    await vault.deposit(U("100"),0,ev);await vault.withdraw(U("100"),1,ev);
    expect(await vault.totalClaims()).eq(0);expect(await token.balanceOf(vault.target)).eq(U("5"));
  });
  it("matches exact compiled asset and settlement code, including immutable values",async()=>{
    const {a,token,vault}=await setup();
    const {verifyAsset,verifyCode}=require("../scripts/iel_asset_check");
    await verifyAsset(ethers.provider,token.target);
    await verifyCode(ethers.provider,"IELNativeSettlementTest",vault.target,[token.target]);
    let wrong=false;try{await verifyCode(ethers.provider,"IELNativeSettlementTest",vault.target,[a.address])}catch(e){wrong=true}
    expect(wrong).eq(true);
  });
  it("rejects failed escrow funding atomically",async()=>{
    const {b,vault}=await setup();await expect(vault.connect(b).deposit(1,0,ev)).reverted;
    expect(await vault.sequence()).eq(0);expect(await vault.totalClaims()).eq(0);expect(await vault.head()).eq(ethers.ZeroHash);
  });
});
