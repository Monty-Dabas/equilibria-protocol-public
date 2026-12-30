# Equilibria C-IEL v0.7 · separate test token tEQL7

[Exact mathematical specialization, Python certificates and source provenance](https://github.com/Monty-Dabas/IEL-Information-Entropy-Ledger/blob/main/native_eql/CIEL_MONETARY_V07.md).
Original tEQL v0.6, native v1 vault, frozen evidence and launch helper remain unchanged.
CielMonetaryGate verifies registered observation completeness and consistency,
robust signed interval, full EMK route agreement, symmetric hidden-return
guard, four-layer Lambda prefix and lifted sector. New token enforces
the gate before quorum/settlement, not only in an offline advisor.
New vault requires exact live prebalances, nonce and head for native send.
Test cases use synthetic calibrated coordinates, never market measurements.
Reproduction: npm ci; npm test; npx hardhat run scripts/deploy_ciel_test.js --network hardhat.
Sepolia: dedicated test signer, verified network, distinct treasury and three
reporter addresses, set EQL_TEST_TREASURY and EQL_TEST_REPORTERS, set
CONFIRM_CIEL_TESTNET=YES. Then run scripts/deploy_ciel_test.js on sepolia.
Never share keys or recovery phrase. No production network route.
Snapshot: node scripts/ciel_snapshot.js <read-only Sepolia RPC URL>
<settlement> <deployment block> <new output.json>. Verify independent
checkpoint and run the IEL v2 replay. No live chain assertions before receipts.
