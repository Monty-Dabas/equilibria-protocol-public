# IEL-native monetary settlement (test-only)

Additive layer over EquilibriaRecognitionTest. Native claim units are
escrow-backed tEQL, not another minted token. Ethereum orders transactions.
See [IEL replay, audit and explorer](https://github.com/Monty-Dabas/IEL-Information-Entropy-Ledger/tree/main/native_eql).

Local contract test: `npx hardhat test test/ielNativeSettlement.test.js`.
Generate a local fixture by setting IEL_FIXTURE to a new output file.
For Sepolia only, obtain a funded dedicated signer and verified existing
tEQL asset, set IEL_TEST_ASSET to its address, set CONFIRM_IEL_TESTNET=YES,
then run `npx hardhat run scripts/deploy_iel_settlement.js --network sepolia`.
Keep credentials local; never send secrets to chat. Deployment does not
mint or spend any tEQL. Deposit requires ERC20 approval of exact amount,
then deposit(amount, expectedNonce, evidenceDigest). send(recipient,
amount, expectedNonce, evidenceDigest) transfers backed claims. withdraw
redeems the claims. Avoid direct vault donations (no recovery).
Do not claim production readiness or independently authenticated finality.

Read-only finalized Sepolia snapshot:
`node scripts/iel_snapshot.js <read-only RPC URL> <settlement> <deployment-block> <new-output.json>`.
Compare final checkpoint with independent RPCs and replay via IEL.
No transaction signing or mainnet route in the snapshot tool.
