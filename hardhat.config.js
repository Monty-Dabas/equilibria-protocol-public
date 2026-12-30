require("@nomicfoundation/hardhat-toolbox");
require("dotenv").config();
const { subtask } = require("hardhat/config");
const { TASK_COMPILE_SOLIDITY_GET_SOLC_BUILD } = require("hardhat/builtin-tasks/task-names");

// Exact compiler from the locked npm package; no separate compiler download.
// All retained contracts have pragma ^0.8.24.
subtask(TASK_COMPILE_SOLIDITY_GET_SOLC_BUILD).setAction(async ({solcVersion}, hre, runSuper) => {
  if (solcVersion !== "0.8.26") return runSuper();
  const local = require("solc");
  const longVersion = local.version();
  if (!longVersion.startsWith("0.8.26+commit.8a97fa7a.")) throw Error("Unexpected locked compiler");
  return { compilerPath: require.resolve("solc/soljson.js"), isSolcJs:true, version:solcVersion, longVersion };
});

const PRIVATE_KEY = process.env.PRIVATE_KEY || "";
const SEPOLIA_RPC_URL = process.env.SEPOLIA_RPC_URL || "";
const AMOY_RPC_URL = process.env.AMOY_RPC_URL || "";
const accounts = PRIVATE_KEY !== "" ? [PRIVATE_KEY] : [];

module.exports = {
  solidity: {
    version: "0.8.26",
    settings: {
      optimizer: {
        enabled: true,
        runs: 200
      }
    }
  },
  networks: {
    hardhat: {},
    localhost: {
      url: "http://127.0.0.1:8545"
    },
    sepolia: {
      url: SEPOLIA_RPC_URL,
      accounts
    },
    amoy: {
      url: AMOY_RPC_URL,
      accounts
    }
  },
  etherscan: {
    apiKey: {
      sepolia: process.env.ETHERSCAN_API_KEY || "",
      polygonAmoy: process.env.POLYGONSCAN_API_KEY || ""
    }
  }
};
