// scan-lambda/engines/blockchain-tester/index.ts
// Blockchain / Smart Contract Security Testing Engine
import type { Engine, ScanContext, Finding } from '../../types';
import { makeFingerprint } from '../../utils/finding-inserter';
import { readAllFiles } from '../../utils/file-reader';

// Solidity-specific vulnerability patterns
const SOLIDITY_CHECKS: Array<{
  pattern: RegExp;
  ruleId: string;
  title: string;
  description: string;
  severity: 'critical' | 'high' | 'medium' | 'low' | 'info';
  cweIds: string[];
  cvssScore: number;
  remediation: string;
  ref: string;
}> = [
  {
    pattern: /\.call\{value:/,
    ruleId: 'BC-REENTRANCY',
    title: 'Potential Reentrancy Attack Vector (call with value)',
    description: 'The contract uses .call{value:...}() which can enable reentrancy attacks if state is not updated before the call. This is how the DAO hack ($50M) and many DeFi exploits occurred.',
    severity: 'critical',
    cweIds: ['CWE-841'],
    cvssScore: 9.8,
    remediation: 'Use the Checks-Effects-Interactions pattern. Update state before making external calls. Or use ReentrancyGuard from OpenZeppelin.',
    ref: 'https://consensys.github.io/smart-contract-best-practices/attacks/reentrancy/',
  },
  {
    pattern: /tx\.origin/,
    ruleId: 'BC-TX-ORIGIN',
    title: 'Dangerous tx.origin Authentication',
    description: 'Using tx.origin for authorization is vulnerable to phishing attacks where a malicious contract tricks the original sender into calling it.',
    severity: 'high',
    cweIds: ['CWE-290'],
    cvssScore: 8.1,
    remediation: 'Replace tx.origin with msg.sender for authentication checks.',
    ref: 'https://consensys.github.io/smart-contract-best-practices/recommendations/#avoid-using-txorigin',
  },
  {
    pattern: /block\.timestamp|now\b/,
    ruleId: 'BC-TIMESTAMP',
    title: 'Block Timestamp Dependency (Miner Manipulation Risk)',
    description: 'Using block.timestamp or now for randomness or time-sensitive logic can be manipulated by miners within ~30 seconds, enabling manipulation of lotteries, auctions, or time-locks.',
    severity: 'medium',
    cweIds: ['CWE-330'],
    cvssScore: 5.9,
    remediation: 'Avoid using block.timestamp for randomness. Use Chainlink VRF for verifiable randomness.',
    ref: 'https://consensys.github.io/smart-contract-best-practices/development-recommendations/solidity-specific/timestamp-dependence/',
  },
  {
    pattern: /delegatecall\(/,
    ruleId: 'BC-DELEGATECALL',
    title: 'Unchecked delegatecall Usage',
    description: 'delegatecall executes external contract code in the context of the calling contract, with shared storage. Malicious or buggy delegate targets can overwrite critical state.',
    severity: 'high',
    cweIds: ['CWE-829'],
    cvssScore: 8.6,
    remediation: 'Validate the target address of delegatecall. Use OpenZeppelin\'s upgradeable proxy patterns which handle this safely.',
    ref: 'https://blog.openzeppelin.com/proxy-patterns/',
  },
  {
    pattern: /selfdestruct\(|suicide\(/,
    ruleId: 'BC-SELFDESTRUCT',
    title: 'selfdestruct() Can Brick Contract',
    description: 'selfdestruct() removes the contract from the blockchain permanently. If access controls are weak, an attacker can destroy the contract and drain its ETH balance.',
    severity: 'critical',
    cweIds: ['CWE-284'],
    cvssScore: 9.1,
    remediation: 'Remove selfdestruct unless absolutely necessary. If required, protect with onlyOwner or multi-sig authorization.',
    ref: 'https://consensys.github.io/smart-contract-best-practices/recommendations/#be-aware-of-the-tradeoffs-between-send-transfer-and-callvalue',
  },
  {
    pattern: /\buint\b(?!\d)\s+\w+\s*=\s*\w+\s*-/,
    ruleId: 'BC-INTEGER-UNDERFLOW',
    title: 'Potential Integer Underflow (Pre-Solidity 0.8)',
    description: 'Integer underflow/overflow in Solidity < 0.8.0 can silently wrap around. E.g., 0 - 1 = 2^256-1 for uint. This has been exploited in multiple DeFi token contracts.',
    severity: 'high',
    cweIds: ['CWE-191'],
    cvssScore: 7.5,
    remediation: 'Use Solidity >= 0.8.0 (overflow checks built-in) or SafeMath from OpenZeppelin for older versions.',
    ref: 'https://consensys.github.io/smart-contract-best-practices/attacks/insecure-arithmetic/',
  },
  {
    pattern: /function\s+\w+\s*\([^)]*\)\s+(?!external|internal|private|public)\s*\{/,
    ruleId: 'BC-MISSING-VISIBILITY',
    title: 'Function Missing Explicit Visibility Modifier',
    description: 'Solidity functions without explicit visibility default to public in older versions. All functions should explicitly declare visibility (public, external, internal, or private).',
    severity: 'medium',
    cweIds: ['CWE-668'],
    cvssScore: 5.3,
    remediation: 'Add explicit visibility modifiers (public/external/internal/private) to all functions.',
    ref: 'https://docs.soliditylang.org/en/latest/cheatsheet.html#visibility-and-getters',
  },
  {
    pattern: /require\(.*==\s*address\(0\)|require\(.*address\(0\)\s*==/,
    ruleId: 'BC-ZERO-ADDRESS',
    title: 'Missing Zero Address Validation',
    description: 'Function parameters accept the zero address (0x0) without validation. Sending ETH or tokens to the zero address burns them permanently.',
    severity: 'medium',
    cweIds: ['CWE-20'],
    cvssScore: 5.0,
    remediation: 'Validate that address parameters are not address(0): require(_addr != address(0), "Zero address");',
    ref: 'https://consensys.github.io/smart-contract-best-practices/development-recommendations/',
  },
];

// JavaScript/TypeScript Web3 checks
const WEB3_JS_CHECKS: Array<{
  pattern: RegExp;
  ruleId: string;
  title: string;
  description: string;
  severity: 'critical' | 'high' | 'medium' | 'low' | 'info';
  remediation: string;
}> = [
  {
    pattern: /privateKey\s*[:=]\s*['"][0-9a-fA-F]{64}['"]/,
    ruleId: 'BC-PK-HARDCODED',
    title: 'Hardcoded Private Key in Web3 Code',
    description: 'A 64-character hex string that looks like an Ethereum private key is hardcoded in source code. If this is a real key, the associated wallet is completely compromised.',
    severity: 'critical',
    remediation: 'Never hardcode private keys. Use environment variables or hardware security modules (HSMs). Rotate the compromised key immediately.',
  },
  {
    pattern: /confirm\.do=false|gasPrice\s*:\s*0\b/,
    ruleId: 'BC-ZERO-GAS',
    title: 'Transaction with Zero Gas Price',
    description: 'Setting gasPrice: 0 will cause transactions to fail on mainnet or be deprioritized indefinitely by miners. Use ethers.provider.getFeeData() for dynamic fees.',
    severity: 'low',
    remediation: 'Use EIP-1559 gas estimation: const { maxFeePerGas, maxPriorityFeePerGas } = await provider.getFeeData();',
  },
  {
    pattern: /window\.ethereum\.enable\(\)/,
    ruleId: 'BC-DEPRECATED-ENABLE',
    title: 'Deprecated ethereum.enable() API Usage',
    description: 'window.ethereum.enable() is deprecated and removed in modern wallet extensions (MetaMask). Use eth_requestAccounts instead.',
    severity: 'medium',
    remediation: 'Replace with: await window.ethereum.request({ method: "eth_requestAccounts" });',
  },
];

export class BlockchainTesterEngine implements Engine {
  name = 'blockchain_testing';
  displayName = 'Blockchain & Smart Contract Security Testing';

  async *run(context: ScanContext): AsyncGenerator<Finding> {
    const { scanDir, scanId, projectId } = context;

    // --- Solidity smart contract analysis ---
    const solidityFiles = readAllFiles(scanDir, ['.sol']);
    for (const file of solidityFiles) {
      for (const check of SOLIDITY_CHECKS) {
        if (check.pattern.test(file.content)) {
          yield {
            scanId, projectId, category: 'blockchain_testing',
            severity: check.severity,
            title: check.title,
            description: `${file.path}: ${check.description}`,
            ruleId: check.ruleId,
            filePath: file.path,
            cweIds: check.cweIds,
            cvssScore: check.cvssScore,
            remediation: check.remediation,
            references: [check.ref, 'https://swcregistry.io/'],
            fingerprint: makeFingerprint([projectId, 'blockchain', check.ruleId, file.path]),
            engineName: this.name,
          };
        }
      }
    }

    // --- Web3 JavaScript/TypeScript checks ---
    const jsFiles = readAllFiles(scanDir, ['.ts', '.js', '.tsx', '.jsx']);
    const web3Files = jsFiles.filter(f =>
      /ethers|web3|viem|wagmi|@openzeppelin|hardhat|truffle|anchor|solana/i.test(f.content)
    );

    for (const file of web3Files) {
      for (const check of WEB3_JS_CHECKS) {
        if (check.pattern.test(file.content)) {
          yield {
            scanId, projectId, category: 'blockchain_testing',
            severity: check.severity,
            title: check.title,
            description: `${file.path}: ${check.description}`,
            ruleId: check.ruleId,
            filePath: file.path,
            remediation: check.remediation,
            references: ['https://docs.ethers.org/', 'https://consensys.github.io/smart-contract-best-practices/'],
            fingerprint: makeFingerprint([projectId, 'blockchain', check.ruleId, file.path]),
            engineName: this.name,
          };
        }
      }

      // Wallet mnemonic exposure check
      if (/mnemonic|seedPhrase|seed_phrase/i.test(file.content) && /['"][a-z ]{20,}['"]/i.test(file.content)) {
        yield {
          scanId, projectId, category: 'blockchain_testing', severity: 'critical',
          title: 'Potential Wallet Mnemonic/Seed Phrase Exposed in Code',
          description: `${file.path} may contain a raw wallet mnemonic or seed phrase. Exposed mnemonics allow full wallet takeover and complete fund loss.`,
          ruleId: 'BC-MNEMONIC-EXPOSED', filePath: file.path,
          cweIds: ['CWE-312'], cvssScore: 10.0,
          remediation: 'Never store mnemonics in code or version control. Use encrypted keystores or hardware wallets. Rotate the exposed wallet immediately.',
          references: ['https://iancoleman.io/bip39/'],
          fingerprint: makeFingerprint([projectId, 'blockchain', 'mnemonic', file.path]),
          engineName: this.name,
        };
      }
    }

    // Summary finding if no blockchain code found
    if (solidityFiles.length === 0 && web3Files.length === 0) {
      yield {
        scanId, projectId, category: 'blockchain_testing', severity: 'info',
        title: 'No Smart Contract or Web3 Code Detected',
        description: 'No Solidity (.sol) files or Web3 library usage was detected in this codebase. Blockchain security tests were skipped.',
        ruleId: 'BC-NO-CODE',
        remediation: 'N/A — ensure this engine is disabled if the project is not a blockchain application.',
        references: [],
        fingerprint: makeFingerprint([projectId, 'blockchain', 'no-code']),
        engineName: this.name,
      };
    }
  }
}
