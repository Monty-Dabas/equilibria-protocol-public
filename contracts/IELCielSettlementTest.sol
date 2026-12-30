// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "@openzeppelin/contracts/utils/math/Math.sol";
import "./EquilibriaCielTest.sol";

/// @notice Experimental IEL monetary layer: escrow-backed tEQL claims.
/// Ethereum is the sole settlement consensus; no separate mint or bridge signer.
contract IELCielSettlementTest is ReentrancyGuard {
    using SafeERC20 for IERC20;
    IERC20 public immutable token;
    mapping(address => uint256) public balanceOf;
    mapping(address => uint256) public nextNonce;
    uint256 public totalClaims;
    uint256 public sequence;
    uint256 public entropy;
    bytes32 public head;
    bytes32 public constant DOMAIN = sha256("IEL-EQL-CIEL-SETTLEMENT-v2");

    // kind: 1 deposit, 2 internal transfer, 3 withdraw
    event Receipt(uint256 indexed index, address indexed actor, address indexed recipient,
        uint8 kind, uint256 amount, uint256 nonce, bytes32 evidence,
        uint256 claims, uint256 entropyAfter, bytes32 previousHead, bytes32 newHead);

    event CielTransferCertificate(uint256 indexed index, bytes32 sourceEvidence, uint256 senderBefore, uint256 recipientBefore, bytes32 priorHead, bytes32 certificate);

    constructor(EquilibriaCielTest asset) {
        require(block.chainid == 31337 || block.chainid == 11155111, "Test chain only");
        require(address(asset).code.length > 0, "No asset");
        require(keccak256(bytes(asset.symbol())) == keccak256(bytes("tEQL7")) &&
            asset.decimals() == 18, "Wrong asset");
        require(asset.treasury() != address(this), "Vault cannot be monetary treasury");
        token = IERC20(address(asset));
    }

    function _check(uint256 amount, uint256 nonce, bytes32 evidence) private view {
        require(amount > 0, "Zero amount");
        require(nonce == nextNonce[msg.sender], "Stale nonce");
        require(evidence != bytes32(0), "Missing evidence");
    }

    function deposit(uint256 amount, uint256 nonce, bytes32 evidence) external nonReentrant {
        _check(amount, nonce, evidence);
        uint256 beforeBalance = token.balanceOf(address(this));
        token.safeTransferFrom(msg.sender, address(this), amount);
        require(token.balanceOf(address(this)) == beforeBalance + amount, "Non-exact deposit");
        balanceOf[msg.sender] += amount;
        totalClaims += amount;
        _record(1, msg.sender, amount, nonce, evidence);
    }

    function send(address recipient, uint256 amount, uint256 nonce, bytes32 evidence,
        uint256 expectedSender, uint256 expectedRecipient, bytes32 expectedHead) external nonReentrant {
        _check(amount, nonce, evidence);
        require(recipient != address(0) && recipient != address(this) && recipient != msg.sender,
            "Invalid recipient");
        require(balanceOf[msg.sender] >= amount, "Insufficient claim");
        require(expectedHead == head && expectedSender == balanceOf[msg.sender] &&
            expectedRecipient == balanceOf[recipient], "Stale recognition cut");
        bytes32 certificate = sha256(abi.encode(DOMAIN, block.chainid, address(this), msg.sender,
            recipient, amount, nonce, expectedSender, expectedRecipient, expectedHead, evidence));
        balanceOf[msg.sender] -= amount;
        balanceOf[recipient] += amount;
        _record(2, recipient, amount, nonce, certificate);
        emit CielTransferCertificate(sequence, evidence, expectedSender, expectedRecipient, expectedHead, certificate);
    }

    function withdraw(uint256 amount, uint256 nonce, bytes32 evidence) external nonReentrant {
        _check(amount, nonce, evidence);
        require(balanceOf[msg.sender] >= amount, "Insufficient claim");
        balanceOf[msg.sender] -= amount;
        totalClaims -= amount;
        uint256 beforeBalance = token.balanceOf(address(this));
        uint256 beforeRecipient = token.balanceOf(msg.sender);
        token.safeTransfer(msg.sender, amount);
        require(token.balanceOf(address(this)) + amount == beforeBalance &&
            token.balanceOf(msg.sender) == beforeRecipient + amount, "Non-exact withdrawal");
        _record(3, msg.sender, amount, nonce, evidence);
    }

    function _record(uint8 kind, address recipient, uint256 amount, uint256 nonce, bytes32 evidence) private {
        require(token.balanceOf(address(this)) >= totalClaims, "Underbacked");
        nextNonce[msg.sender] = nonce + 1;
        sequence += 1;
        entropy += 1 + Math.sqrt(amount);
        bytes32 previous = head;
        head = sha256(abi.encode(DOMAIN, block.chainid, address(this), sequence, previous,
            kind, msg.sender, recipient, amount, nonce, evidence, totalClaims, entropy));
        emit Receipt(sequence, msg.sender, recipient, kind, amount, nonce, evidence,
            totalClaims, entropy, previous, head);
    }
}
