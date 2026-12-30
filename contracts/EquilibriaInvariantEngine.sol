// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title EquilibriaInvariantEngine
 * @dev Prototype invariant engine for Equilibria v0.3.
 *
 * This contract does not mint directly.
 * It computes and stores an equilibrium score that a policy controller may use.
 */
contract EquilibriaInvariantEngine is Ownable {
    uint256 public constant SCALE = 1e18;

    uint256 public liquiditySignal;
    uint256 public volatilitySignal;
    uint256 public supplyRatio;
    uint256 public invariantScore;

    uint256 public minimumExpansionScore;

    event SignalsUpdated(
        uint256 liquiditySignal,
        uint256 volatilitySignal,
        uint256 supplyRatio,
        uint256 invariantScore
    );

    event MinimumExpansionScoreUpdated(uint256 oldScore, uint256 newScore);

    constructor(address initialOwner, uint256 initialMinimumExpansionScore)
        Ownable(initialOwner)
    {
        minimumExpansionScore = initialMinimumExpansionScore;
    }

    /**
     * @dev Updates protocol signals.
     *
     * liquiditySignal, volatilitySignal, and supplyRatio should be scaled by 1e18.
     *
     * Early v0.3 invariant:
     * Q = (L / (V + 1)) * (1 - S_ratio)
     */
    function updateSignals(
        uint256 newLiquiditySignal,
        uint256 newVolatilitySignal,
        uint256 newSupplyRatio
    ) external onlyOwner {
        require(newSupplyRatio <= SCALE, "Invariant: supply ratio above 1");

        liquiditySignal = newLiquiditySignal;
        volatilitySignal = newVolatilitySignal;
        supplyRatio = newSupplyRatio;

        uint256 remainingSupplySpace = SCALE - newSupplyRatio;

        invariantScore =
            (newLiquiditySignal * remainingSupplySpace) /
            (newVolatilitySignal + 1);

        emit SignalsUpdated(
            liquiditySignal,
            volatilitySignal,
            supplyRatio,
            invariantScore
        );
    }

    function setMinimumExpansionScore(uint256 newScore) external onlyOwner {
        uint256 oldScore = minimumExpansionScore;
        minimumExpansionScore = newScore;
        emit MinimumExpansionScoreUpdated(oldScore, newScore);
    }

    function canExpand() external view returns (bool) {
        return invariantScore >= minimumExpansionScore;
    }
}
