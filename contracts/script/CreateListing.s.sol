// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {CorenMarket} from "../src/CorenMarket.sol";

interface ScriptVm {
    function envAddress(string calldata name) external returns (address);
    function startBroadcast() external;
    function stopBroadcast() external;
}

contract CreateDemoListing {
    ScriptVm private constant vm = ScriptVm(address(uint160(uint256(keccak256("hevm cheat code")))));

    bytes32 public constant DOGGER_BANK_ASSET_ID = keccak256("crn-asset-05");
    uint256 public constant DEMO_PRICE_WEI = 0.0001 ether;
    uint256 public constant DEMO_HOURLY_RATE_WEI = 0.000001 ether;

    function run() external returns (uint256 listingId) {
        address marketAddress = vm.envAddress("COREN_MARKET_ADDRESS");
        vm.startBroadcast();
        listingId = CorenMarket(marketAddress).createListing(
            DOGGER_BANK_ASSET_ID,
            DEMO_PRICE_WEI,
            DEMO_HOURLY_RATE_WEI,
            true
        );
        vm.stopBroadcast();
    }
}
