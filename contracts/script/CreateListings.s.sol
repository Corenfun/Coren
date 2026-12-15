// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {CorenMarket} from "../src/CorenMarket.sol";

interface ScriptVm {
    function envOr(string calldata name, address defaultValue) external returns (address);
    function startBroadcast() external;
    function stopBroadcast() external;
}

contract CreateAllDemoListings {
    ScriptVm private constant vm = ScriptVm(address(uint160(uint256(keccak256("hevm cheat code")))));

    address public constant DEFAULT_MARKET = 0xa6795D7e8C82fc0e132696f32F9C33fc249B83a8;

    /// @notice Creates listings #2..#18 for the remaining demo catalog assets (#1 is Dogger Bank Tranche).
    function run() external returns (uint256 firstListingId, uint256 lastListingId) {
        address marketAddress = vm.envOr("COREN_MARKET_ADDRESS", DEFAULT_MARKET);
        CorenMarket market = CorenMarket(marketAddress);

        bytes32[4] memory featuredIds = [
            keccak256("crn-wind-01"),
            keccak256("crn-solar-02"),
            keccak256("crn-hydro-03"),
            keccak256("crn-battery-04")
        ];
        uint256[4] memory featuredPrices = [
            uint256(0.0001 ether),
            0.0002 ether,
            0.0003 ether,
            0.0004 ether
        ];
        uint256[4] memory featuredHourlyRates = [
            uint256(0.000001 ether),
            0.000001 ether,
            0.000002 ether,
            0.000002 ether
        ];

        bytes32[13] memory extraIds = [
            keccak256("crn-asset-06"),
            keccak256("crn-asset-07"),
            keccak256("crn-asset-08"),
            keccak256("crn-asset-09"),
            keccak256("crn-asset-10"),
            keccak256("crn-asset-11"),
            keccak256("crn-asset-12"),
            keccak256("crn-asset-13"),
            keccak256("crn-asset-14"),
            keccak256("crn-asset-15"),
            keccak256("crn-asset-16"),
            keccak256("crn-asset-17"),
            keccak256("crn-asset-18")
        ];

        vm.startBroadcast();

        for (uint256 i = 0; i < 4; ++i) {
            uint256 id = market.createListing(
                featuredIds[i],
                featuredPrices[i],
                featuredHourlyRates[i],
                true
            );
            if (i == 0) firstListingId = id;
            lastListingId = id;
        }

        for (uint256 j = 0; j < 13; ++j) {
            uint256 idx = j + 1;
            uint256 priceWei = ((idx % 9) + 2) * 0.0002 ether;
            uint256 hourlyRateWei = ((idx % 3) + 1) * 0.000001 ether;
            bool rentable = (idx % 4 != 3);

            lastListingId = market.createListing(
                extraIds[j],
                priceWei,
                hourlyRateWei,
                rentable
            );
        }

        vm.stopBroadcast();
    }
}
