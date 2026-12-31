// Offline only. Independent ethers ABI encoder and compiled event layouts, no EVM.
const test = require("node:test");
const assert = require("node:assert/strict");
const { ethers: e } = require("ethers");
const { replay, VAULT, TOKEN, ORDINARY, START, HOLDERS } = require("../scripts/ciel_replay");
const { decode, checkpoint, logs } = require("../scripts/ciel_snapshot");
const { compare, Reader, ordinary } = require("../scripts/ciel_acceptance");
const abi = require("../artifacts/contracts/IELCielSettlementTest.sol/IELCielSettlementTest.json").abi;
const v = { interface: new e.Interface(abi) };
const a = "0x" + "11".repeat(20), b = "0x" + "22".repeat(20);
const domain = e.sha256(e.toUtf8Bytes("IEL-EQL-CIEL-SETTLEMENT-v2"));
const h = x => e.sha256(e.toUtf8Bytes("SYNTHETIC " + x));
const U = "uint256", A = "address", H = "bytes32";
const encode = (types,values) => e.sha256(e.AbiCoder.defaultAbiCoder().encode(
  [H,U,A,...types], [domain,11155111,VAULT,...values]));
const n = 10n ** 18n + 1n; // floor sqrt = 10^9, one base unit beyond a perfect square
function fixture() {
  const events = [], flows = [];
  let head = e.ZeroHash;
  // Two deposits, exact send, recipient withdrawal. Both prebalances are nonzero.
  const steps = [
    [1,b,b,4n,0,4n,3n],
    [1,a,a,n,0,n+4n,1000000004n],
    [2,a,b,n,1,n+4n,2000000005n],
    [3,b,b,n,1,4n,3000000006n]
  ];
  for (const [i,[kind,actor,to,amount,nonce,claims,entropy]] of steps.entries()) {
    const index = i+1, tx = h("tx"+i), block = START+i, source = h("source"+i);
    function emit(name,args,logIndex) {
      events.push({ ...v.interface.encodeEventLog(v.interface.getEvent(name),args),
        transactionHash:tx, index:logIndex, blockNumber:block, blockHash:h(block), address:VAULT });
    }
    const evidence = kind === 2 ? encode([A,A,U,U,U,U,H,H],[actor,to,amount,nonce,n,4n,head,source]) : source;
    const fields = [index,head,kind,actor,to,amount,nonce,evidence,claims,entropy];
    const next = encode([U,H,"uint8",A,A,U,U,H,U,U],fields);
    emit("Receipt",[index,actor,to,kind,amount,nonce,evidence,claims,entropy,head,next],1);
    if (kind === 2) emit("CielTransferCertificate",[index,source,n,4n,head,evidence],2);
    else flows.push({ tx, block:String(block), logIndex:"0", from:kind === 1 ? actor : VAULT,
      to:kind === 1 ? VAULT : actor, amount:String(amount) });
    head = next;
  }
  const snapshot = { mode:"sepolia-finalized-ciel-snapshot", chainId:11155111, settlement:VAULT,
    asset:TOKEN, records:decode(v,events), checkpoint:{ head, sequence:"4", claims:"4",
      vaultBalance:"4", block:String(START+3), blockHash:h(START+3) } };
  return { events, data:{ snapshot, entropy:"3000000006", accounts:{
    [HOLDERS[0]]:{balance:"0",nextNonce:"0"}, [HOLDERS[1]]:{balance:"0",nextNonce:"0"},
    [a]:{balance:"0",nextNonce:"2"}, [b]:{balance:"4",nextNonce:"2"} }, flows } };
}
test("synthetic deposit → send → withdrawal with nonzero recipient prebalance", () => {
  const { data } = fixture();
  assert.deepEqual(replay(data), {nativeSends:1, surplus:"0",
    witness:{deposit:"2",send:"3",withdraw:"4"}, complete:true});
});
test("surplus never becomes a claim", () => {
  const { data } = fixture();
  data.flows.unshift({tx:h("gift"),block:String(START-1),logIndex:"0",from:a,to:VAULT,amount:"7"});
  data.snapshot.checkpoint.vaultBalance = "11";
  assert.equal(replay(data).surplus, "7");
});
test("a native send alone does not complete the round trip", () => {
  const {data} = fixture();
  const s = data.snapshot;
  s.records.pop(); data.flows.pop();
  const {head,claims,entropy} = s.records.at(-1);
  Object.assign(s.checkpoint,{head,claims,sequence:"3",vaultBalance:claims});
  data.accounts[b] = { balance:claims,nextNonce:"1" };
  data.entropy = entropy;
  const r = replay(data);
  assert.equal(r.nativeSends,1);
  assert.equal(r.complete,false);
});
for (const [name,change,reason] of [
  ["chain",s=>s.chainId=1,/Deployment/],
  ["vault",s=>s.settlement=a,/Deployment/],
  ["asset",s=>s.asset=b,/Deployment/],
  ["zero block hash",(s,r,c)=>c.blockHash=e.ZeroHash,/Missing hash/],
  ["after checkpoint",(s,r,c)=>c.block=String(START+2),/Log scope/],
  ["history gap",s=>s.records.shift(),/Sequence length/],
  ["wrong index",(s,r)=>r.index="2",/Sequence/],
  ["event reorder",s=>s.records.reverse(),/Sequence/],
  ["ordinary tx substitution",(s,r)=>r.tx=ORDINARY,/Log scope/],
  ["numeric amount",(s,r)=>r.amount=Number(n),/uint256/],
  ["leading zero",(s,r)=>r.nonce="01",/uint256/],
  ["overflow",(s,r)=>r.amount=String(1n<<256n),/uint256/],
  ["zero",(s,r)=>r.amount="0",/Zero amount/],
  ["overspend",(s,r)=>r.amount=String(n+1n),/Insufficient/],
  ["self",(s,r)=>r.recipient=a,/Native certificate/],
  ["nonce replay",(s,r)=>r.nonce="0",/Nonce/],
  ["receipt previous",(s,r)=>r.previous=e.ZeroHash,/Previous head/],
  ["stale cut",(s,r)=>r.ciel.priorHead=e.ZeroHash,/Cut head/],
  ["sender cut",(s,r)=>r.ciel.senderBefore=String(n-1n),/Sender prebalance/],
  ["recipient cut",(s,r)=>r.ciel.recipientBefore="0",/Recipient prebalance/],
  ["missing certificate",(s,r)=>delete r.ciel,/Native certificate/],
  ["empty source",(s,r)=>r.ciel.sourceEvidence=e.ZeroHash,/Missing hash/],
  ["source mismatch",(s,r)=>r.ciel.sourceEvidence=h(0),/Transfer SHA/],
  ["certificate",(s,r)=>r.ciel.certificate=h(0),/Transfer SHA/],
  ["receipt evidence",(s,r)=>r.evidence=h(0),/Transfer SHA/],
  ["new head",(s,r)=>r.head=h(0),/Receipt SHA/],
  ["entropy",(s,r)=>r.entropy="0",/Entropy/],
  ["claims",(s,r)=>r.claims="0",/Claims/],
  ["invalid kind",(s,r)=>r.kind=4,/Kind/],
  ["orphan proof",(s,r)=>s.records[0].ciel=r.ciel,/shape/],
  ["withdraw to third party",s=>s.records[3].recipient=a,/shape/],
  ["unfunded deposit",(s,r,c,d)=>d.flows.splice(1,1),/Vault range|Escrow transfer/],
  ["wrong withdrawal tx",(s,r,c,d)=>d.flows[2].tx=h("other"),/Escrow transfer/],
  ["unmatched outflow",(s,r,c,d)=>d.flows.push({...d.flows[2],amount:"1",logIndex:"4"}),/Unmatched withdrawal/],
  ["overstated backing",(s,r,c)=>c.vaultBalance="5",/Escrow conservation/],
  ["underbacked",(s,r,c)=>c.vaultBalance="3",/Escrow conservation/],
  ["final claims",(s,r,c)=>c.claims="0",/Escrow conservation/],
  ["final nonce",(s,r,c,d)=>d.accounts[b].nextNonce="1",/participant/],
  ["final balance",(s,r,c,d)=>d.accounts[b].balance="3",/participant/],
  ["final head",(s,r,c)=>c.head=e.ZeroHash,/Final head/],
  ["final entropy",(s,r,c,d)=>d.entropy="1",/Final head/]
]) test("reject " + name, () => {
  const { data } = fixture(), s = data.snapshot;
  change(s,s.records[2],s.checkpoint,data);
  assert.throws(()=>replay(data), reason);
});
for (const [name,change] of [
  ["missing",xs=>xs.splice(3,1)],
  ["orphan",xs=>xs.unshift(xs[3])],
  ["duplicate",xs=>xs.splice(3,0,xs[3])],
  ["nonadjacent",xs=>xs[3].index++],
  ["other tx",xs=>xs[3].transactionHash=h("bad")],
  ["other block",xs=>xs[3].blockHash=h("bad")],
  ["wrong sequence",xs=>xs[3].topics[1]=e.toBeHex(7,32)]
]) test("reject certificate event: " + name, () => {
  const {events} = fixture();
  change(events);
  assert.throws(()=>decode(v,events),/certificate/i);
});
const provider = (final, canonical, chainId=11155111n) => ({
  getNetwork:async()=>({chainId}), getBlock:async tag=>tag==="finalized"?final:canonical
});
test("require Sepolia finalized and canonical block; never substitute latest", async () => {
  const final = {number:START,hash:h("tip")};
  await assert.rejects(checkpoint(provider(final,final,1n),START),/Sepolia/);
  await assert.rejects(checkpoint(provider(null,final),START),/No finalized/);
  await assert.rejects(checkpoint(provider(final,final),START,START+1),/range/);
  await assert.rejects(checkpoint(provider(final,final),START,START-1),/range/);
  await assert.rejects(checkpoint(provider(final,{...final,hash:h("fork")}),START),/mismatch/);
  assert.deepEqual(await checkpoint(provider(final,final),START), final);
});
test("reject provider disagreement even when both replays are consistent", () => {
  const a = fixture(), b = fixture();
  b.data.snapshot.checkpoint.blockHash = h("fork");
  assert.throws(()=>compare(a,b),/RPC disagreement/);
});
test("reject removed, wrong contract or out-of-range log",async()=>{
  for (const diff of [{removed:true},{address:b},{blockNumber:START+1}]) {
    const p = {getLogs:async()=>[{address:VAULT,blockNumber:START,...diff}]};
    await assert.rejects(logs(p,VAULT,[],START,START,1), /misplaced/);
  }
});
test("ordinary transfer check refuses failed receipt", async () => {
  await assert.rejects(ordinary({getTransactionReceipt:async()=>({status:0})},START),/Ordinary receipt/);
});
test("reject non-read requests before transport, including mixed batch", async () => {
  const reader = new Reader("https://invalid.invalid/");
  try {
    for (const method of ["eth_sign","eth_sendTransaction","eth_sendRawTransaction","personal_sign","eth_accounts"]) {
      await assert.rejects(reader._send([{method:"eth_chainId"},{method}]),/Read-only RPC/);
    }
  } finally { reader.destroy(); }
});
test("fixed SHA-256 answers cross-checked with Python hashlib and math.isqrt", () => {
  const {records,checkpoint} = fixture().data.snapshot;
  assert.equal(records[2].evidence,"0x0a5c4861cb333b799fe35314360cacb2b8224faab2145f0977f1e3810bbfa3e5");
  assert.equal(checkpoint.head,"0xb4a14935cca30e1c3e305a5a0f9a6c3c1a2e1f662f881aae46daacd342211a50");
});
const { spawnSync } = require("node:child_process");
const path = require("node:path");
const file = path.join(__dirname, "../evidence/ciel/sepolia-12448781.json");
const pin = "ac6f55d7fb028aba1728a30534d02fd89cc662539ac690ac6c48dc02921eb99e";
function offline(digest) {
  return spawnSync(process.execPath,[require.resolve("../scripts/ciel_replay"),file,digest],{encoding:"utf8"});
}
test("pinned ordinary transfer and empty vault leave acceptance pending", () => {
  const report = require(file);
  assert.equal(report.ordinary.tx, ORDINARY);
  assert.equal(report.ordinary.amount, "1000000000000000000");
  assert.deepEqual(replay(report.data),{nativeSends:0,surplus:"0",witness:null,complete:false});
  const res = offline(pin);
  assert.equal(res.status,2);
  assert.match(res.stdout,/OFFLINE_REPLAY_ONLY/);
});
test("wrong report digest fails closed", () => {
  const res = offline("0".repeat(64));
  assert.equal(res.status,1);
  assert.match(res.stderr,/Report digest mismatch/);
});
test("the empty vault must still agree with watched accounts", () => {
  const report = structuredClone(require(file));
  report.data.accounts[HOLDERS[0]].nextNonce = "1";
  assert.throws(()=>replay(report.data),/participant/);
});
test("missing live access cannot fall back to fixture", () => {
  const res = spawnSync(process.execPath,[require.resolve("../scripts/ciel_acceptance"),file],
    {encoding:"utf8",env:{...process.env,CIEL_RPC:"",CIEL_WITNESS:""}});
  assert.equal(res.status,1);
  assert.match(res.stderr,/LIVE_UNVERIFIED/);
});
