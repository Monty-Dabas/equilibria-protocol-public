// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/token/ERC20/extensions/ERC20Capped.sol";
import "@openzeppelin/contracts/utils/math/Math.sol";
import "./CielMonetaryGate.sol";

/**
 * Test token only. No owner, external mint controller, adjustable thresholds,
 * price peg or redemption promise. Reports attest a declared compatible set,
 * not the truth of economic inputs. Two of three reporters must agree.
 */
contract EquilibriaCielTest is ERC20, ERC20Capped {
    uint256 public constant BPS = 10_000;
    uint256 public constant MAX_CHANGE_BPS = 100;
    int32 public constant SEAM_BPS = 25;
    uint256 public constant WINDOW = 1 days;
    uint256 public constant MAX_AGE = 1 hours;

    address public immutable treasury;
    address public immutable reporter1;
    address public immutable reporter2;
    address public immutable reporter3;

    struct Report {
        uint256 epoch;
        uint256 observedAt;
        uint256 supply;
        bytes32 previousPolicyHead;
        CielMonetaryGate.Packet packet;
        bytes32 evidenceHash;
    }

    mapping(uint256 => mapping(address => bool)) public voted;
    mapping(bytes32 => uint8) public votes;
    mapping(uint256 => bool) public executed;
    uint256 public lastExecutedAt;
    bytes32 public policyHead;

    event Attested(uint256 indexed epoch, bytes32 indexed reportHash, address indexed reporter, bytes32 evidenceHash);
    event Settled(uint256 indexed epoch, bytes32 indexed reportHash, bytes32 indexed evidenceHash,
        int8 direction, uint256 amount, uint256 beforeSupply, uint256 afterSupply);

    constructor(uint256 initialSupply, uint256 maximumSupply, address treasury_,
        address a, address b, address c)
        ERC20("Equilibria C-IEL Test", "tEQL7") ERC20Capped(maximumSupply)
    {
        require(block.chainid == 31337 || block.chainid == 11155111, "Test chain only");
        require(treasury_ != address(0) && a != address(0) && b != address(0) && c != address(0), "Zero address");
        require(a != b && a != c && b != c, "Duplicate reporter");
        require(a != treasury_ && b != treasury_ && c != treasury_, "Treasury reporter overlap");
        require(initialSupply > 0 && initialSupply <= maximumSupply, "Bad initial supply");
        treasury = treasury_;
        reporter1 = a;
        reporter2 = b;
        reporter3 = c;
        _mint(treasury_, initialSupply);
    }

    function certifiedInterval(CielMonetaryGate.Packet calldata z) external pure returns(int32,int32){return CielMonetaryGate.interval(z);}

    function currentEpoch() public view returns (uint256) { return block.timestamp / WINDOW; }

    function reportHash(Report calldata r) public view returns (bytes32) {
        return keccak256(abi.encode(block.chainid, address(this), r));
    }

    function _check(Report calldata r) private view {
        require(r.epoch == currentEpoch() && !executed[r.epoch], "Invalid or settled epoch");
        require(r.observedAt <= block.timestamp && r.observedAt / WINDOW == r.epoch &&
            block.timestamp - r.observedAt <= MAX_AGE, "Stale or future evidence");
        require(r.supply == totalSupply(), "Supply changed");
        require(r.previousPolicyHead == policyHead, "Stale policy head");
        CielMonetaryGate.interval(r.packet);
        require(r.evidenceHash != bytes32(0), "Missing evidence");
    }

    function attest(Report calldata r) external {
        require(msg.sender == reporter1 || msg.sender == reporter2 || msg.sender == reporter3, "Not reporter");
        _check(r);
        require(!voted[r.epoch][msg.sender], "Already voted");
        voted[r.epoch][msg.sender] = true;
        bytes32 h = reportHash(r);
        votes[h] += 1;
        emit Attested(r.epoch, h, msg.sender, r.evidenceHash);
    }

    // Exact complementary signed seam: the worst compatible pressure controls
    // action; an interval meeting the deadband or crossing zero holds.
    function quote(Report calldata r) public view returns (int8 direction, uint256 amount) {
        _check(r);
        (int32 lowerBps,int32 upperBps)=CielMonetaryGate.interval(r.packet);
        if (lowerBps > SEAM_BPS) {
            uint256 bps = Math.min(MAX_CHANGE_BPS, uint256(int256(lowerBps) - int256(SEAM_BPS)));
            amount = Math.min(Math.mulDiv(r.supply, bps, BPS), cap() - r.supply);
            if (amount > 0) direction = 1;
        } else if (upperBps < -SEAM_BPS) {
            uint256 bps = Math.min(MAX_CHANGE_BPS, uint256(-int256(upperBps) - int256(SEAM_BPS)));
            // Only treasury-approved tokens can be destroyed, and never the
            // entire outstanding supply. No seizure of holder balances.
            amount = Math.min(Math.mulDiv(r.supply, bps, BPS), r.supply - 1);
            amount = Math.min(amount, balanceOf(treasury));
            amount = Math.min(amount, allowance(treasury, address(this)));
            if (amount > 0) direction = -1;
        }
    }

    function execute(Report calldata r) external {
        _check(r);
        bytes32 h = reportHash(r);
        require(votes[h] >= 2, "No quorum");
        require(lastExecutedAt == 0 || block.timestamp - lastExecutedAt >= WINDOW, "Cooldown");
        (int8 direction, uint256 amount) = quote(r);
        executed[r.epoch] = true;
        lastExecutedAt = block.timestamp;
        if (direction == 1) _mint(treasury, amount);
        else if (direction == -1) {
            _spendAllowance(treasury, address(this), amount);
            _burn(treasury, amount);
        }
        policyHead=sha256(abi.encode(policyHead,h,direction,amount,r.supply,totalSupply()));
        emit Settled(r.epoch, h, r.evidenceHash, direction, amount, r.supply, totalSupply());
    }

    function _update(address from, address to, uint256 value) internal override(ERC20, ERC20Capped) {
        super._update(from, to, value);
    }
}
