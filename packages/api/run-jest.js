#!/usr/bin/env node

const { spawn } = require('child_process');
const path = require('path');

// Run jest with proper arguments
const jestBin = path.join(__dirname, 'node_modules', '.bin', 'jest');

const args = [
  '--no-coverage',
  '--runInBand',
  '--testTimeout=10000',
  '--verbose'
];

console.log('Running tests with arguments:', args.join(' '));

const jest = spawn(jestBin, args, {
  stdio: 'inherit',
  env: { ...process.env, NODE_ENV: 'test' }
});

jest.on('close', (code) => {
  console.log(`\nTests completed with exit code: ${code}`);
  process.exit(code);
});