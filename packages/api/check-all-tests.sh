#!/bin/bash

echo "=== API Test Suite Analysis ==="
echo "Checking all test files for pass/fail rates..."
echo ""

# Get all test files
TEST_FILES=$(npx jest --listTests 2>/dev/null)

TOTAL_SUITES=0
FAILING_SUITES=0
CRITICAL_FAILURES=""

# Check each test file
while IFS= read -r test_file; do
    if [ -z "$test_file" ]; then
        continue
    fi
    
    TOTAL_SUITES=$((TOTAL_SUITES + 1))
    TEST_NAME=$(basename "$test_file")
    
    # Run the test and capture results
    RESULT=$(npx jest "$test_file" --no-coverage --testTimeout=3000 2>&1 | grep "Tests:")
    
    if echo "$RESULT" | grep -q "failed"; then
        FAILING_SUITES=$((FAILING_SUITES + 1))
        
        # Extract numbers
        FAILED=$(echo "$RESULT" | sed -n 's/.*\([0-9]\+\) failed.*/\1/p')
        PASSED=$(echo "$RESULT" | sed -n 's/.*\([0-9]\+\) passed.*/\1/p')
        TOTAL=$((FAILED + PASSED))
        
        if [ "$TOTAL" -gt 0 ]; then
            PASS_RATE=$((PASSED * 100 / TOTAL))
        else
            PASS_RATE=0
        fi
        
        echo "❌ $TEST_NAME: $FAILED failed, $PASSED passed (${PASS_RATE}% pass rate)"
        
        # Mark as critical if pass rate < 97%
        if [ "$PASS_RATE" -lt 97 ]; then
            CRITICAL_FAILURES="$CRITICAL_FAILURES\n  - $TEST_NAME: ${PASS_RATE}% (needs ${FAILED} fixes)"
        fi
    else
        echo "✅ $TEST_NAME: All tests passing"
    fi
done <<< "$TEST_FILES"

echo ""
echo "=== SUMMARY ==="
echo "Total test suites: $TOTAL_SUITES"
echo "Failing suites: $FAILING_SUITES"
echo ""

if [ -n "$CRITICAL_FAILURES" ]; then
    echo "🚨 CRITICAL: Suites below 97% pass rate:"
    echo -e "$CRITICAL_FAILURES"
else
    echo "✅ All suites meet 97% pass rate requirement"
fi