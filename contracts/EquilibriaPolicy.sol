// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/access/Ownable.sol";

interface IEquilibria {
    function policyMint(address to, uint256 amount) external;
    function burnFrom(address account, uint256 value) external;
    function totalSupply() external view returns (uint256);
    function cap() external view returns (uint256);
}

interface IEquilibriaInvariantEngine {
    function canExpand() external view returns (bool);
}

contract EquilibriaPolicy is Ownable {
    IEquilibria public immutable token;
    IEquilibriaInvariantEngine public invariantEngine;

    address public treasury;

    uint256 public policyWindowSeconds;
    uint256 public maxExpansionBps;
    uint256 public lastExpansionAt;
    bool public expansionPaused;

    event TreasuryUpdated(address indexed oldTreasury, address indexed newTreasury);
    event PolicyUpdated(uint256 policyWindowSeconds, uint256 maxExpansionBps);
    event ExpansionPaused(bool paused);
    event InvariantEngineUpdated(address indexed oldEngine, address indexed newEngine);
    event SupplyExpanded(address indexed to, uint256 amount);
    event TreasuryBurnRequested(uint256 amount);

    constructor(
        address tokenAddress,
        address treasuryAddress,
        uint256 windowSeconds,
        uint256 expansionBps,
        address initialOwner
    )
        Ownable(initialOwner)
    {
        require(initialOwner != address(0), "Policy: owner is zero address");
        require(tokenAddress != address(0), "Policy: token is zero address");
        require(treasuryAddress != address(0), "Policy: treasury is zero address");
        require(windowSeconds > 0, "Policy: window is zero");
        require(expansionBps <= 1000, "Policy: expansion too high");

        token = IEquilibria(tokenAddress);
        treasury = treasuryAddress;
        policyWindowSeconds = windowSeconds;
        maxExpansionBps = expansionBps;
    }

    function setInvariantEngine(address newEngine) external onlyOwner {
        require(newEngine != address(0), "Policy: invariant engine is zero address");
        address oldEngine = address(invariantEngine);
        invariantEngine = IEquilibriaInvariantEngine(newEngine);
        emit InvariantEngineUpdated(oldEngine, newEngine);
    }

    function setTreasury(address newTreasury) external onlyOwner {
        require(newTreasury != address(0), "Policy: treasury is zero address");
        address oldTreasury = treasury;
        treasury = newTreasury;
        emit TreasuryUpdated(oldTreasury, newTreasury);
    }

    function setPolicy(uint256 windowSeconds, uint256 expansionBps) external onlyOwner {
        require(windowSeconds > 0, "Policy: window is zero");
        require(expansionBps <= 1000, "Policy: expansion too high");

        policyWindowSeconds = windowSeconds;
        maxExpansionBps = expansionBps;

        emit PolicyUpdated(windowSeconds, expansionBps);
    }

    function setExpansionPaused(bool paused) external onlyOwner {
        expansionPaused = paused;
        emit ExpansionPaused(paused);
    }

    function maxMintAllowed() public view returns (uint256) {
        uint256 supply = token.totalSupply();
        uint256 tokenCap = token.cap();

        uint256 policyLimit = (supply * maxExpansionBps) / 10000;
        uint256 remainingCap = tokenCap - supply;

        if (policyLimit < remainingCap) {
            return policyLimit;
        }

        return remainingCap;
    }

    function invariantAllowsExpansion() public view returns (bool) {
        if (address(invariantEngine) == address(0)) {
            return false;
        }

        return invariantEngine.canExpand();
    }

    function expandSupply(address to, uint256 amount) external onlyOwner {
        require(!expansionPaused, "Policy: expansion paused");
        require(invariantAllowsExpansion(), "Policy: invariant blocks expansion");
        require(block.timestamp >= lastExpansionAt + policyWindowSeconds, "Policy: window not elapsed");
        require(to != address(0), "Policy: recipient is zero address");
        require(amount > 0, "Policy: amount is zero");
        require(amount <= maxMintAllowed(), "Policy: amount exceeds limit");

        lastExpansionAt = block.timestamp;
        token.policyMint(to, amount);

        emit SupplyExpanded(to, amount);
    }

    function burnTreasurySupply(uint256 amount) external onlyOwner {
        require(amount > 0, "Policy: amount is zero");
        token.burnFrom(treasury, amount);
        emit TreasuryBurnRequested(amount);
    }
}
