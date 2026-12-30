// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/token/ERC20/extensions/ERC20Burnable.sol";
import "@openzeppelin/contracts/token/ERC20/extensions/ERC20Capped.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title Equilibria
 * @dev EQL token with capped supply and policy-controlled minting.
 */
contract Equilibria is ERC20, ERC20Burnable, ERC20Capped, Ownable {
    address public policyController;

    event PolicyControllerUpdated(address indexed oldController, address indexed newController);

    modifier onlyPolicyController() {
        require(msg.sender == policyController, "Equilibria: caller is not policy controller");
        _;
    }

    constructor(
        uint256 initialSupply,
        uint256 maxSupply,
        address initialOwner
    )
        ERC20("Equilibria", "EQL")
        ERC20Capped(maxSupply)
        Ownable(initialOwner)
    {
        require(initialOwner != address(0), "Equilibria: owner is zero address");
        require(maxSupply > 0, "Equilibria: max supply is zero");
        require(initialSupply <= maxSupply, "Equilibria: initial supply exceeds cap");

        _mint(initialOwner, initialSupply);
    }

    function setPolicyController(address newController) external onlyOwner {
        require(newController != address(0), "Equilibria: controller is zero address");
        address oldController = policyController;
        policyController = newController;
        emit PolicyControllerUpdated(oldController, newController);
    }

    function policyMint(address to, uint256 amount) external onlyPolicyController {
        require(to != address(0), "Equilibria: mint to zero address");
        _mint(to, amount);
    }

    function _update(
        address from,
        address to,
        uint256 value
    )
        internal
        override(ERC20, ERC20Capped)
    {
        super._update(from, to, value);
    }
}
