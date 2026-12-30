const fs=require("node:fs");
const {ethers,artifacts}=require("hardhat");
const {verifyAsset,verifyCode}=require("./iel_asset_check");
async function main(){
  const [url,address_,start_,out]=process.argv.slice(2);
  if(!url||!address_||!start_||!out)throw Error("Usage: node scripts/iel_snapshot.js <read-only Sepolia RPC URL> <settlement> <deployment block> <output JSON>");
  const p=new ethers.JsonRpcProvider(url);if((await p.getNetwork()).chainId!==11155111n)throw Error("Sepolia only");
  const address=ethers.getAddress(address_),start=Number(start_);
  if(!Number.isSafeInteger(start)||start<0)throw Error("Invalid deployment block");
  const finalized=await p.getBlock("finalized");if(!finalized||!finalized.hash||finalized.number<start)throw Error("No finalized deployment checkpoint");
  const end=finalized.number,opt={blockTag:end};const a=await artifacts.readArtifact("IELNativeSettlementTest");const v=new ethers.Contract(address,a.abi,p);
  const asset=await v.token(opt);await verifyAsset(p,asset,end);await verifyCode(p,"IELNativeSettlementTest",address,[asset],end);
  const records=[];for(let lo=start;lo<=end;lo+=2000){const logs=await p.getLogs({address,fromBlock:lo,toBlock:Math.min(end,lo+1999),topics:[v.interface.getEvent("Receipt").topicHash]});
    for(const l of logs){if(l.removed)throw Error("Removed log");const x=v.interface.parseLog(l).args;
      records.push({index:String(x.index),actor:x.actor.toLowerCase(),recipient:x.recipient.toLowerCase(),kind:Number(x.kind),amount:String(x.amount),nonce:String(x.nonce),evidence:x.evidence,claims:String(x.claims),entropy:String(x.entropyAfter),previous:x.previousHead,head:x.newHead,tx:l.transactionHash,block:String(l.blockNumber),logIndex:String(l.index)});}}
  records.sort((a,b)=>Number(BigInt(a.block)-BigInt(b.block))||Number(BigInt(a.logIndex)-BigInt(b.logIndex)));
  const t=await verifyAsset(p,asset,end);
  const checkpoint={head:await v.head(opt),sequence:String(await v.sequence(opt)),claims:String(await v.totalClaims(opt)),vaultBalance:String(await t.balanceOf(address,opt)),block:String(end),blockHash:finalized.hash};
  if(BigInt(records.length)!==BigInt(checkpoint.sequence))throw Error("Incomplete log history");
  if((await p.getBlock(end)).hash!==finalized.hash)throw Error("Finalized checkpoint changed");
  const data={mode:"sepolia-finalized-rpc-snapshot",chainId:11155111,settlement:address.toLowerCase(),asset:asset.toLowerCase(),records,checkpoint};
  fs.writeFileSync(out,JSON.stringify(data,null,2)+"\n",{flag:"wx"});
  console.log("Snapshot acquired from configured RPC; independently replay and authenticate checkpoint before use.");
}
if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1});
