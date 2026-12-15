// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {CorenMarket} from "../src/CorenMarket.sol";

interface Vm {
    function prank(address) external;
    function deal(address, uint256) external;
    function warp(uint256) external;
    function expectRevert() external;
    function expectRevert(bytes4) external;
}

contract ReentrantSeller {
    CorenMarket public immutable market;
    uint256 public targetListingId;
    bool public attackBuy;

    constructor(CorenMarket _market) {
        market = _market;
    }

    function create(uint256 priceWei) external returns (uint256) {
        targetListingId = market.createListing(keccak256("WIND-1"), priceWei, 0.001 ether, true);
        return targetListingId;
    }

    function setAttackBuy(bool enabled) external {
        attackBuy = enabled;
    }

    receive() external payable {
        if (attackBuy) {
            attackBuy = false;
            try market.buy{value: msg.value}(targetListingId) {
                revert("reentrancy should have failed");
            } catch {
                // ReentrancyGuard blocked re-entry; force initial send to fail to test pull-payment
                revert("trigger pull payment");
            }
        }
    }
}

contract RevertingReceiver {
    receive() external payable {
        revert("reject eth");
    }
}

contract CorenMarketTest {
    Vm private constant vm = Vm(address(uint160(uint256(keccak256("hevm cheat code")))));

    address private constant OWNER = address(0xA11CE);
    address private constant FEE_RECIPIENT = 0xf7674b8997D45E483400A0c725d6FF75CCaA45Ca;
    address private constant SELLER = address(0xB0B);
    address private constant BUYER = address(0xCAFE);

    CorenMarket private market;

    function setUp() public {
        market = new CorenMarket(OWNER, FEE_RECIPIENT, 100, 100, 250, 0.05 ether);
        vm.deal(SELLER, 10 ether);
        vm.deal(BUYER, 10 ether);
    }

    function testHappyBuySplitsSellerAndFeeAtomically() public {
        vm.prank(SELLER);
        uint256 id = market.createListing(keccak256("CRN-WIND-01"), 0.04 ether, 0.002 ether, true);

        uint256 sellerBefore = SELLER.balance;
        uint256 feeBefore = FEE_RECIPIENT.balance;

        uint256 buyFee = market.computeFee(0.04 ether, 100); // 0.0004
        uint256 sellFee = market.computeFee(0.04 ether, 100); // 0.0004
        uint256 totalPay = 0.04 ether + buyFee;

        vm.prank(BUYER);
        market.buy{value: totalPay}(id);

        require(SELLER.balance - sellerBefore == 0.04 ether - sellFee, "seller proceeds");
        require(FEE_RECIPIENT.balance - feeBefore == buyFee + sellFee, "fee split");
    }

    function testHappyRentEscrowAndEndRental() public {
        vm.prank(SELLER);
        uint256 id = market.createListing(keccak256("CRN-BATT-04"), 0.04 ether, 0.002 ether, true);

        uint256 rentAmount = 0.002 ether * 10; // 0.02 ether
        uint256 rentFee = market.computeFee(rentAmount, 250);
        uint256 feeBefore = FEE_RECIPIENT.balance;
        uint256 sellerBefore = SELLER.balance;

        vm.prank(BUYER);
        uint256 rentalId = market.rent{value: rentAmount + rentFee}(id, 10);

        require(FEE_RECIPIENT.balance - feeBefore == rentFee, "rent fee paid upfront");
        require(address(market).balance == rentAmount, "rent escrowed");

        vm.warp(block.timestamp + 10 hours);
        vm.prank(SELLER);
        market.endRental(rentalId);

        require(SELLER.balance - sellerBefore == rentAmount, "escrow released to lessor");
    }

    function testCancelListing() public {
        vm.prank(SELLER);
        uint256 id = market.createListing(keccak256("CRN-SOLAR-02"), 0.02 ether, 0, false);

        vm.prank(BUYER);
        vm.expectRevert(CorenMarket.NotSeller.selector);
        market.cancelListing(id);

        vm.prank(SELLER);
        market.cancelListing(id);
        (, , , , , bool active) = market.listings(id);
        require(!active, "listing cancelled");
    }

    function testWrongValueReverts() public {
        vm.prank(SELLER);
        uint256 id = market.createListing(keccak256("CRN-1"), 0.02 ether, 0, false);

        vm.prank(BUYER);
        vm.expectRevert();
        market.buy{value: 0.02 ether}(id); // missing buyFee
    }

    function testReentrancyBlockedAndPullPaymentWorks() public {
        ReentrantSeller attacker = new ReentrantSeller(market);
        uint256 id = attacker.create(0.02 ether);
        attacker.setAttackBuy(true);

        uint256 fee = market.computeFee(0.02 ether, 100);
        // Attacker attempts reentrancy, fails, reverts receive(), and queues pull payment!
        vm.prank(BUYER);
        market.buy{value: 0.02 ether + fee}(id);

        uint256 queued = market.pendingWithdrawals(address(attacker));
        require(queued == 0.02 ether - fee, "queued pull payment");
        attacker.setAttackBuy(false);
        vm.prank(address(attacker));
        market.withdraw();
        require(address(attacker).balance == queued, "withdrawn");
    }

    function testPauseAndAccessControlAndTimelock() public {
        vm.prank(BUYER);
        vm.expectRevert();
        market.pause();

        vm.prank(OWNER);
        market.pause();

        vm.prank(SELLER);
        vm.expectRevert();
        market.createListing(keccak256("PAUSED"), 0.01 ether, 0, false);

        vm.prank(OWNER);
        market.unpause();

        // Cap bps at 500
        vm.prank(OWNER);
        vm.expectRevert();
        market.setFeeBps(501, 100, 250);

        // 48h timelock on feeRecipient change
        address nextFee = address(0xFEED);
        vm.prank(OWNER);
        market.proposeFeeRecipient(nextFee);

        vm.prank(OWNER);
        vm.expectRevert();
        market.acceptFeeRecipient();

        vm.warp(block.timestamp + 48 hours);
        vm.prank(OWNER);
        market.acceptFeeRecipient();
        require(market.feeRecipient() == nextFee, "feeRecipient updated");
    }

    function testFeeRoundingEdgeCases() public view {
        require(market.computeFee(0, 100) == 0, "zero");
        require(market.computeFee(1, 100) == 0, "1 wei floors to 0");
        require(market.computeFee(99, 100) == 0, "99 wei floors to 0");
        require(market.computeFee(100, 100) == 1, "100 wei -> 1");
    }

    function testFuzz_FeeMath(uint96 price, uint16 bps) public view {
        uint16 capped = bps % 501;
        uint256 fee = market.computeFee(uint256(price), capped);
        require(fee <= (uint256(price) * 500) / 10_000, "fee exceeds 5%");
    }
}
