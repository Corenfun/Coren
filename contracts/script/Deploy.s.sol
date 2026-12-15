// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {CorenMarket} from "../src/CorenMarket.sol";

interface ScriptVm {
    function envAddress(string calldata name) external returns (address);
    function startBroadcast() external;
    function stopBroadcast() external;
}

contract DeployCorenMarket {
    ScriptVm private constant vm = ScriptVm(address(uint160(uint256(keccak256("hevm cheat code")))));

    address public constant DEFAULT_FEE_RECIPIENT = 0xf7674b8997D45E483400A0c725d6FF75CCaA45Ca;

    function run() external returns (CorenMarket deployed) {
        address owner = vm.envAddress("COREN_OWNER_ADDRESS");
        vm.startBroadcast();
        deployed = new CorenMarket(
            owner,
            DEFAULT_FEE_RECIPIENT,
            100, // buyFeeBps = 1.00%
            100, // sellFeeBps = 1.00%
            250, // rentFeeBps = 2.50%
            0.05 ether // maxTxCapWei
        );
        vm.stopBroadcast();
    }
}
