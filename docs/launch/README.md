# Sepolia wallet-signing helper
The v0.6 compiled bytecode and ABI selectors are pinned to the original
standalone release, compiler 0.8.26, optimizer 200. No keys, hosted RPC,
analytics, external scripts or mainnet transaction route. The public page
requests ordinary wallet approvals for deployment and transfer, and verifies
runtime bytecode (including immutable values), constructor arguments, initial
supply, receipts and the exact 1 tEQL transfer event via the wallet's RPC.

Dedicated test account becomes test treasury; three distinct reporter public
addresses and a distinct founder recipient are required. Separate addresses
on one device are not operationally independent. Testnet funds have no
monetary value. Source verification at an explorer remains separate.

Run the local end-to-end replay from repository root after npm ci:
    npx hardhat compile
    node scripts/replay_wallet_launch.cjs

The replay substitutes Sepolia chain ID on an ephemeral Hardhat chain; it
does not broadcast public transactions. Frozen release checksums are
unchanged; this helper is a later additive change.
