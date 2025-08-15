#!/bin/bash

# Clear any environment variables that might interfere
unset JEST_ARGS

# Run tests with explicit configuration
echo "Running API tests..."
node_modules/.bin/jest \
  --no-coverage \
  --runInBand \
  --testTimeout=30000 \
  --verbose \
  --testMatch='**/__tests__/**/*.test.ts'

# Capture exit code
EXIT_CODE=$?

echo ""
echo "Test execution completed with exit code: $EXIT_CODE"

exit $EXIT_CODE