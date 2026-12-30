const { ethers,network }=require("hardhat");
const {verifyCode}=require("./iel_asset_check");
async function main(){
 const {chainId}=await ethers.provider.getNetwork();
 const local=network.name==="hardhat"&&chainId===31337n, sepolia=network.name==="sepolia"&&chainId===11155111n;
 if(!local&&!(sepolia&&process.env.CONFIRM_CIEL_TESTNET==="YES"))throw Error("Only local or explicitly approved Sepolia");
 const signers=await ethers.getSigners();if(!signers.length)throw Error("Dedicated funded test signer required");
 const treasury=local?signers[0].address:ethers.getAddress(process.env.EQL_TEST_TREASURY||"");
 const reporters=local?signers.slice(1,4).map(s=>s.address):(process.env.EQL_TEST_REPORTERS||"").split(",").map(s=>ethers.getAddress(s.trim()));
 if(reporters.length!==3||new Set([treasury,...reporters].map(a=>a.toLowerCase())).size!==4||[treasury,...reporters].some(a=>a===ethers.ZeroAddress)||(!local&&reporters.some(a=>a.toLowerCase()===signers[0].address.toLowerCase())))throw Error("Distinct public role addresses required");
 const token=await(await ethers.getContractFactory("EquilibriaCielTest",signers[0])).deploy(ethers.parseEther("1000"),ethers.parseEther("1000000"),treasury,...reporters);
 const tr=await token.deploymentTransaction().wait();if(tr.status!==1)throw Error("Token receipt failed");
 const tokenAddress=await token.getAddress();await verifyCode(ethers.provider,"EquilibriaCielTest",tokenAddress,[await token.cap(),treasury,...reporters]);
 if(await token.symbol()!=="tEQL7"||await token.totalSupply()!==ethers.parseEther("1000"))throw Error("Token state mismatch");
 console.log(JSON.stringify({phase:"token",chainId:String(chainId),address:tokenAddress,transactionHash:tr.hash,block:tr.blockNumber,localSimulation:local}));
 const v=await(await ethers.getContractFactory("IELCielSettlementTest",signers[0])).deploy(tokenAddress);
 const r=await v.deploymentTransaction().wait();if(r.status!==1)throw Error("Vault receipt failed");
 const address=await v.getAddress();await verifyCode(ethers.provider,"IELCielSettlementTest",address,[tokenAddress]);
 if(await v.token()!==tokenAddress||await v.totalClaims()!==0n||await v.head()!==ethers.ZeroHash)throw Error("Vault state mismatch");
 console.log(JSON.stringify({phase:"settlement",chainId:String(chainId),address,asset:tokenAddress,transactionHash:r.hash,block:r.blockNumber,localSimulation:local}));
}
main().catch(e=>{console.error(e);process.exitCode=1});
