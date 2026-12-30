const {ethers,network}=require("hardhat");
const {verifyAsset,verifyCode}=require("./iel_asset_check");
async function main(){
  const {chainId}=await ethers.provider.getNetwork();
  if(network.name!=="sepolia"||chainId!==11155111n||process.env.CONFIRM_IEL_TESTNET!=="YES")throw Error("Sepolia-only deployment; explicit confirmation required");
  const asset=ethers.getAddress(process.env.IEL_TEST_ASSET||"");
  await verifyAsset(ethers.provider,asset);
  const [signer]=await ethers.getSigners();if(!signer)throw Error("Dedicated test signer required");
  const v=await (await ethers.getContractFactory("IELNativeSettlementTest",signer)).deploy(asset);
  const tx=v.deploymentTransaction(),r=await tx.wait();if(!r||r.status!==1)throw Error("Failed deployment");
  const address=await v.getAddress();await verifyCode(ethers.provider,"IELNativeSettlementTest",address,[asset]);
  if(await v.totalClaims()!==0n||await v.head()!==ethers.ZeroHash||await v.sequence()!==0n)throw Error("Unexpected initial state");
  console.log(JSON.stringify({chainId:11155111,settlement:address,asset,transactionHash:tx.hash,block:r.blockNumber,finality:"receipt observed; finalized snapshot separate"},null,2));
}
main().catch(e=>{console.error(e);process.exitCode=1});
