// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {Ownable2Step} from "@openzeppelin/contracts/access/Ownable2Step.sol";
import {Pausable} from "@openzeppelin/contracts/utils/Pausable.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/// @title CorenMarket
/// @notice Mainnet-only atomic escrow marketplace for clean-energy credits, storage capacity, and compute budgets.
/// @dev Enforces fee caps (<= 500 bps), 48h timelocked 2-step fee recipient changes, per-tx spend caps, and pull-payment fallbacks.
contract CorenMarket is Ownable2Step, ReentrancyGuard, Pausable {
    uint16 public constant MAX_FEE_BPS = 500; // 5.00% hard ceiling
    uint16 public constant BPS_DENOMINATOR = 10_000;
    uint256 public constant FEE_RECIPIENT_TIMELOCK = 48 hours;

    struct Listing {
        address seller;
        bytes32 assetId;
        uint256 priceWei;
        uint256 hourlyRateWei;
        bool rentable;
        bool active;
    }

    struct Rental {
        uint256 listingId;
        address lessor;
        address renter;
        uint256 escrowedWei;
        uint64 startedAt;
        uint64 endsAt;
        bool active;
    }

    uint16 public buyFeeBps;
    uint16 public sellFeeBps;
    uint16 public rentFeeBps;
    uint256 public maxTxCapWei;

    address public feeRecipient;
    address public pendingFeeRecipient;
    uint256 public feeRecipientUnlockTime;

    uint256 public nextListingId = 1;
    uint256 public nextRentalId = 1;

    mapping(uint256 => Listing) public listings;
    mapping(uint256 => Rental) public rentals;
    mapping(address => uint256) public pendingWithdrawals;

    event ListingCreated(
        uint256 indexed listingId,
        address indexed seller,
        bytes32 indexed assetId,
        uint256 priceWei,
        uint256 hourlyRateWei,
        bool rentable
    );
    event ListingCancelled(uint256 indexed listingId, address indexed seller);
    event AssetBought(
        uint256 indexed listingId,
        address indexed buyer,
        address indexed seller,
        uint256 priceWei,
        uint256 buyFeeWei,
        uint256 sellFeeWei
    );
    event RentalStarted(
        uint256 indexed rentalId,
        uint256 indexed listingId,
        address indexed renter,
        uint256 escrowedWei,
        uint256 rentFeeWei,
        uint64 endsAt
    );
    event RentalEnded(
        uint256 indexed rentalId,
        address indexed endedBy,
        uint256 lessorPaidWei,
        uint256 renterRefundedWei
    );
    event FeeBpsUpdated(uint16 buyFeeBps, uint16 sellFeeBps, uint16 rentFeeBps);
    event MaxTxCapUpdated(uint256 newMaxTxCapWei);
    event FeeRecipientProposed(address indexed proposedRecipient, uint256 unlockTime);
    event FeeRecipientUpdated(address indexed previousRecipient, address indexed newRecipient);
    event WithdrawalQueued(address indexed recipient, uint256 amountWei);
    event Withdrawn(address indexed recipient, uint256 amountWei);

    error ZeroAddress();
    error FeeBpsTooHigh(uint16 requestedBps);
    error InvalidAmount();
    error ExceedsTxCap(uint256 amountWei, uint256 capWei);
    error ListingNotActive(uint256 listingId);
    error ListingNotRentable(uint256 listingId);
    error NotSeller();
    error WrongPaymentValue(uint256 expectedWei, uint256 actualWei);
    error RentalNotActive(uint256 rentalId);
    error UnauthorizedRentalAction();
    error TimelockNotElapsed(uint256 unlockTime, uint256 currentTime);
    error NoPendingFeeRecipient();
    error NothingToWithdraw();

    constructor(
        address initialOwner,
        address initialFeeRecipient,
        uint16 _buyFeeBps,
        uint16 _sellFeeBps,
        uint16 _rentFeeBps,
        uint256 _maxTxCapWei
    ) Ownable(initialOwner) {
        if (initialFeeRecipient == address(0)) revert ZeroAddress();
        if (_buyFeeBps > MAX_FEE_BPS) revert FeeBpsTooHigh(_buyFeeBps);
        if (_sellFeeBps > MAX_FEE_BPS) revert FeeBpsTooHigh(_sellFeeBps);
        if (_rentFeeBps > MAX_FEE_BPS) revert FeeBpsTooHigh(_rentFeeBps);

        feeRecipient = initialFeeRecipient;
        buyFeeBps = _buyFeeBps;
        sellFeeBps = _sellFeeBps;
        rentFeeBps = _rentFeeBps;
        maxTxCapWei = _maxTxCapWei;

        emit FeeBpsUpdated(_buyFeeBps, _sellFeeBps, _rentFeeBps);
        emit MaxTxCapUpdated(_maxTxCapWei);
    }

    function computeFee(uint256 amountWei, uint16 bps) public pure returns (uint256) {
        return (amountWei * uint256(bps)) / uint256(BPS_DENOMINATOR);
    }

    function createListing(
        bytes32 assetId,
        uint256 priceWei,
        uint256 hourlyRateWei,
        bool rentable
    ) external whenNotPaused returns (uint256 listingId) {
        if (priceWei == 0) revert InvalidAmount();
        if (rentable && hourlyRateWei == 0) revert InvalidAmount();

        listingId = nextListingId++;
        listings[listingId] = Listing({
            seller: msg.sender,
            assetId: assetId,
            priceWei: priceWei,
            hourlyRateWei: hourlyRateWei,
            rentable: rentable,
            active: true
        });

        emit ListingCreated(listingId, msg.sender, assetId, priceWei, hourlyRateWei, rentable);
    }

    function cancelListing(uint256 listingId) external {
        Listing storage listing = listings[listingId];
        if (!listing.active) revert ListingNotActive(listingId);
        if (listing.seller != msg.sender) revert NotSeller();

        listing.active = false;
        emit ListingCancelled(listingId, msg.sender);
    }

    function buy(uint256 listingId) external payable nonReentrant whenNotPaused {
        Listing storage listing = listings[listingId];
        if (!listing.active) revert ListingNotActive(listingId);

        uint256 priceWei = listing.priceWei;
        if (priceWei > maxTxCapWei) revert ExceedsTxCap(priceWei, maxTxCapWei);

        uint256 buyFeeWei = computeFee(priceWei, buyFeeBps);
        uint256 expectedTotal = priceWei + buyFeeWei;
        if (msg.value != expectedTotal) revert WrongPaymentValue(expectedTotal, msg.value);

        uint256 sellFeeWei = computeFee(priceWei, sellFeeBps);
        uint256 sellerProceeds = priceWei - sellFeeWei;
        uint256 totalFeeWei = buyFeeWei + sellFeeWei;

        listing.active = false;

        _payoutOrQueue(listing.seller, sellerProceeds);
        _payoutOrQueue(feeRecipient, totalFeeWei);

        emit AssetBought(listingId, msg.sender, listing.seller, priceWei, buyFeeWei, sellFeeWei);
    }

    function rent(
        uint256 listingId,
        uint256 durationHours
    ) external payable nonReentrant whenNotPaused returns (uint256 rentalId) {
        Listing storage listing = listings[listingId];
        if (!listing.active) revert ListingNotActive(listingId);
        if (!listing.rentable) revert ListingNotRentable(listingId);
        if (durationHours == 0) revert InvalidAmount();

        uint256 rentAmountWei = listing.hourlyRateWei * durationHours;
        if (rentAmountWei == 0) revert InvalidAmount();
        if (rentAmountWei > maxTxCapWei) revert ExceedsTxCap(rentAmountWei, maxTxCapWei);

        uint256 rentFeeWei = computeFee(rentAmountWei, rentFeeBps);
        uint256 expectedTotal = rentAmountWei + rentFeeWei;
        if (msg.value != expectedTotal) revert WrongPaymentValue(expectedTotal, msg.value);

        uint64 startedAt = uint64(block.timestamp);
        uint64 endsAt = uint64(block.timestamp + durationHours * 1 hours);

        rentalId = nextRentalId++;
        rentals[rentalId] = Rental({
            listingId: listingId,
            lessor: listing.seller,
            renter: msg.sender,
            escrowedWei: rentAmountWei,
            startedAt: startedAt,
            endsAt: endsAt,
            active: true
        });

        _payoutOrQueue(feeRecipient, rentFeeWei);

        emit RentalStarted(rentalId, listingId, msg.sender, rentAmountWei, rentFeeWei, endsAt);
    }

    function endRental(uint256 rentalId) external nonReentrant {
        Rental storage r = rentals[rentalId];
        if (!r.active) revert RentalNotActive(rentalId);

        if (msg.sender != r.renter && !(msg.sender == r.lessor && block.timestamp >= r.endsAt)) {
            revert UnauthorizedRentalAction();
        }

        r.active = false;

        uint256 totalDuration = uint256(r.endsAt - r.startedAt);
        uint256 elapsed = block.timestamp >= r.endsAt
            ? totalDuration
            : block.timestamp - uint256(r.startedAt);

        uint256 lessorPaidWei = elapsed >= totalDuration
            ? r.escrowedWei
            : (r.escrowedWei * elapsed) / totalDuration;
        uint256 renterRefundedWei = r.escrowedWei - lessorPaidWei;

        if (lessorPaidWei > 0) {
            _payoutOrQueue(r.lessor, lessorPaidWei);
        }
        if (renterRefundedWei > 0) {
            _payoutOrQueue(r.renter, renterRefundedWei);
        }

        emit RentalEnded(rentalId, msg.sender, lessorPaidWei, renterRefundedWei);
    }

    function withdraw() external nonReentrant {
        uint256 amount = pendingWithdrawals[msg.sender];
        if (amount == 0) revert NothingToWithdraw();
        pendingWithdrawals[msg.sender] = 0;

        (bool ok, ) = msg.sender.call{value: amount}("");
        if (!ok) {
            pendingWithdrawals[msg.sender] = amount;
            revert InvalidAmount();
        }
        emit Withdrawn(msg.sender, amount);
    }

    function setFeeBps(uint16 _buyFeeBps, uint16 _sellFeeBps, uint16 _rentFeeBps) external onlyOwner {
        if (_buyFeeBps > MAX_FEE_BPS) revert FeeBpsTooHigh(_buyFeeBps);
        if (_sellFeeBps > MAX_FEE_BPS) revert FeeBpsTooHigh(_sellFeeBps);
        if (_rentFeeBps > MAX_FEE_BPS) revert FeeBpsTooHigh(_rentFeeBps);
        buyFeeBps = _buyFeeBps;
        sellFeeBps = _sellFeeBps;
        rentFeeBps = _rentFeeBps;
        emit FeeBpsUpdated(_buyFeeBps, _sellFeeBps, _rentFeeBps);
    }

    function setMaxTxCapWei(uint256 newMaxTxCapWei) external onlyOwner {
        maxTxCapWei = newMaxTxCapWei;
        emit MaxTxCapUpdated(newMaxTxCapWei);
    }

    function proposeFeeRecipient(address nextRecipient) external onlyOwner {
        if (nextRecipient == address(0)) revert ZeroAddress();
        pendingFeeRecipient = nextRecipient;
        feeRecipientUnlockTime = block.timestamp + FEE_RECIPIENT_TIMELOCK;
        emit FeeRecipientProposed(nextRecipient, feeRecipientUnlockTime);
    }

    function acceptFeeRecipient() external {
        if (pendingFeeRecipient == address(0)) revert NoPendingFeeRecipient();
        if (msg.sender != owner() && msg.sender != pendingFeeRecipient) {
            revert UnauthorizedRentalAction();
        }
        if (block.timestamp < feeRecipientUnlockTime) {
            revert TimelockNotElapsed(feeRecipientUnlockTime, block.timestamp);
        }

        address prev = feeRecipient;
        feeRecipient = pendingFeeRecipient;
        pendingFeeRecipient = address(0);
        feeRecipientUnlockTime = 0;
        emit FeeRecipientUpdated(prev, feeRecipient);
    }

    function pause() external onlyOwner {
        _pause();
    }

    function unpause() external onlyOwner {
        _unpause();
    }

    function _payoutOrQueue(address recipient, uint256 amountWei) private {
        if (amountWei == 0) return;
        (bool ok, ) = recipient.call{value: amountWei}("");
        if (!ok) {
            pendingWithdrawals[recipient] += amountWei;
            emit WithdrawalQueued(recipient, amountWei);
        }
    }
}
