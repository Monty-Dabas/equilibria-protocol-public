const {expect}=require("chai");
const {ethers}=require("hardhat");
const fs=require("node:fs");
const C=require("../recognition/CIEL_CERTIFICATE.json");
const U=ethers.parseEther, ZERO=ethers.ZeroHash, ev=ethers.id("synthetic source record");
const packets=Object.fromEntries(C.cases.map(c=>[c.id,c.packet]));
async function setup(){
 const [a,b,c,d,e]=await ethers.getSigners();
 const token=await (await ethers.getContractFactory("EquilibriaCielTest")).deploy(U("1000"),U("1000000"),a.address,c.address,d.address,e.address);
 return {a,b,c,d,e,token};
}
async function report(token,id){
 return {epoch:await token.currentEpoch(),observedAt:(await ethers.provider.getBlock("latest")).timestamp,supply:await token.totalSupply(),previousPolicyHead:await token.policyHead(),packet:packets[id],evidenceHash:ev};
}
function receipt(v,r){
 const log=r.logs.find(l=>l.address.toLowerCase()===v.target.toLowerCase()&&v.interface.parseLog(l)?.name==="Receipt");
 const x=v.interface.parseLog(log).args;
 const c=r.logs.find(l=>l.address.toLowerCase()===v.target.toLowerCase()&&v.interface.parseLog(l)?.name==="CielTransferCertificate");
 const rec={index:String(x.index),actor:x.actor.toLowerCase(),recipient:x.recipient.toLowerCase(),kind:Number(x.kind),amount:String(x.amount),nonce:String(x.nonce),evidence:x.evidence,claims:String(x.claims),entropy:String(x.entropyAfter),previous:x.previousHead,head:x.newHead,tx:r.hash,block:String(r.blockNumber),logIndex:String(log.index)};
 if(c){const y=v.interface.parseLog(c).args;rec.ciel={sourceEvidence:y.sourceEvidence,senderBefore:String(y.senderBefore),recipientBefore:String(y.recipientBefore),priorHead:y.priorHead,certificate:y.certificate};}
 return rec;
}
describe("C-IEL monetary and native transfer gates v0.7",function(){
 it("matches every independent Python certificate (including refused observations)",async()=>{
  const {token}=await setup();
  for(const c of C.cases){if(c.admitted){const interval=await token.certifiedInterval(c.packet);expect(interval.map(Number),c.id).deep.eq(c.interval)}else await expect(token.certifiedInterval(c.packet),c.id).reverted;}
 });
 it("requires mathematical admission AND distinct reporter quorum, settles capped expansion",async()=>{
  const {token,c,d}=await setup();
  const blind=await report(token,"blind");await expect(token.connect(c).attest(blind)).revertedWith("Blind target");
  const r=await report(token,"robust-expand");await token.connect(c).attest(r);
  await expect(token.execute(r)).revertedWith("No quorum");
  await expect(token.connect(c).attest(r)).revertedWith("Already voted");
  await token.connect(d).attest(r);await token.execute(r);
  expect(await token.totalSupply()).eq(U("1010"));expect(await token.policyHead()).not.eq(ZERO);
  await expect(token.execute(r)).reverted;
 });
 it("voluntary contraction with 1% bound, refused stale head and hold at seam",async()=>{
  const {a,c,d,token}=await setup();
  const r=await report(token,"robust-contract");await token.approve(token.target,U("4"));
  const stale={...r,previousPolicyHead:ev};await expect(token.connect(c).attest(stale)).revertedWith("Stale policy head");
  await token.connect(c).attest(r);await token.connect(d).attest(r);await token.execute(r);
  expect(await token.totalSupply()).eq(U("996"));
  const {token:t}=await setup();const hold=await report(t,"touch-deadband");const q=await t.quote(hold);expect(q[0]).eq(0);expect(q[1]).eq(0);
 });
 it("certifies exact pre-state cut, rejects stale/duplicate/wrong balance and preserves backing",async()=>{
  const {a,b,token}=await setup();const v=await (await ethers.getContractFactory("IELCielSettlementTest")).deploy(token.target);
  await token.approve(v.target,U("100"));const recs=[receipt(v,await (await v.deposit(U("100"),0,ev)).wait())];
  const head=await v.head(),bal=await v.balanceOf(a.address);
  await expect(v.send(b.address,U("37"),1,ev,bal-1n,0,head)).revertedWith("Stale recognition cut");
  await expect(v.send(b.address,U("37"),1,ev,bal,0,ZERO)).revertedWith("Stale recognition cut");
  const t=await v.send(b.address,U("37"),1,ev,bal,0,head);recs.push(receipt(v,await t.wait()));
  await expect(v.send(b.address,U("37"),1,ev,bal,0,head)).revertedWith("Stale nonce");
  await expect(v.send(b.address,U("64"),2,ev,U("63"),U("37"),await v.head())).revertedWith("Insufficient claim");
  recs.push(receipt(v,await (await v.connect(b).withdraw(U("12"),0,ev)).wait()));
  expect(await v.totalClaims()).eq(U("88"));expect(await token.balanceOf(v.target)).eq(U("88"));
  expect(await v.balanceOf(a.address)).eq(U("63"));expect(await v.balanceOf(b.address)).eq(U("25"));
  if(process.env.CIEL_TX_FIXTURE)fs.writeFileSync(process.env.CIEL_TX_FIXTURE,JSON.stringify({mode:"local-hardhat-ciel-synthetic",chainId:31337,settlement:v.target.toLowerCase(),asset:token.target.toLowerCase(),records:recs,checkpoint:{head:await v.head(),sequence:"3",claims:String(await v.totalClaims()),vaultBalance:String(await token.balanceOf(v.target))}},null,2)+"\n");
 });
});
