#!/bin/bash

echo "Running API tests (fast mode)..."

# Run jest with parallel execution and minimal output
node_modules/.bin/jest \
  --no-coverage \
  --maxWorkers=4 \
  --testTimeout=10000 \
  --bail \
  --testMatch='**/__tests__/**/*.test.ts' 2>&1 | \
  grep -E "(PASS|FAIL|Test Suites|Tests:|Time:)" | \
  tee test-results.txt

# Extract summary
echo ""
echo "=== TEST SUMMARY ==="
tail -5 test-results.txt

EXIT_CODE=${PIPESTATUS[0]}
exit $EXIT_CODE