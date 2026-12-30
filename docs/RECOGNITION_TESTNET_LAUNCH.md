# v0.6 testnet launch guide (tEQL)

This is a separate test-only contract; old EQL deployments are not migrated.

## Local launch rehearsal (no funds)

    npm ci
    python -B recognition/verify.py
    npm test
    npx hardhat run scripts/deploy_recognition_test.js --network hardhat

The local script deploys 1,000 tEQL with a 1,000,000 tEQL cap (18 decimals),
checks the receipt, contract bytecode, supply, treasury, and three reporter
addresses, and writes a local-only deployment report. These defaults match
the earlier v0.5 test scale, not the v0.2 README's proposed real-token values.
Hardhat's in-memory chain disappears after the process ends. For a persistent
local demonstration run a local Hardhat node in a separate terminal and use
the localhost network. Never use its well-known test keys on public chains.

## Remote launch (Sepolia or Amoy, test tokens only)

Before deploying, create three independent reporter addresses and a treasury
address under your control on the chosen test network; provision a dedicated
deployer test wallet and obtain test gas from a legitimate faucet.
Keep credentials in local environment/private secret storage; do not send
private keys in chat, source control, or deployment records.

- Configure the existing RPC and PRIVATE_KEY environment variables locally.
  PRIVATE_KEY must be in the format required by the installed Hardhat version
  (0x-prefixed 32-byte hex). Do not use a mainnet wallet.
- Set EQL_TEST_TREASURY to the test treasury public address.
- Set EQL_TEST_REPORTERS to three comma-separated distinct public addresses,
  each separate from deployer and treasury.
- Set CONFIRM_EQL_TESTNET=YES only after verifying configuration and tests.
- Run one of the following commands, not a mainnet network:

    npx hardhat run scripts/deploy_recognition_test.js --network sepolia
    npx hardhat run scripts/deploy_recognition_test.js --network amoy

The script checks network name and chain ID before sending and rechecks
the receipt and wiring. Record the actual network, transaction hash, block,
contract address and deployed bytecode. A local receipt is not a public
testnet deployment. The script does not broadcast any pre-seeded permissive
economic report, list tokens, solicit investment or perform a sale.

## Trial policy cycle

1. Compute a candidate interval only from the declared validated source
   contract; preserve candidate IDs, evidence, source/version and date.
2. If an acquisition is required, independently acquire that reading or hold.
3. Reporter accounts independently verify the candidate record, compare the
   supplied supply to on-chain totalSupply and use the same report packet.
4. Each reporter uses attest(report). The second matching vote allows a
   permissionless execute(report), provided the epoch, freshness and cooldown
   are valid. Report creation and both votes must fit the same UTC-day epoch
   and 1-hour freshness window. A new epoch resets eligibility to vote;
   the 24-hour rolling settlement cooldown still applies.
5. If contraction is intended, the treasury may approve this exact contract
   for voluntary burn before execution. Insufficient allowance clips the
   amount, possibly to zero. Expansion automatically credits treasury.
6. Retain Attested and Settled events and the separately verified original
   evidence for IEL ingestion. The application does not file an IEL receipt
   automatically.

If keys are lost or compromised, stop using that test instance and deploy a
new one. The immutable prototype deliberately has no administrator.
