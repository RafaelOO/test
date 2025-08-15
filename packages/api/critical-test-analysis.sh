#!/bin/bash

echo "=== CRITICAL TEST ANALYSIS ==="
echo "Identifying test files with <97% pass rate..."
echo ""

# Critical test files we know are problematic
declare -a CRITICAL_TESTS=(
    "src/routes/__tests__/oauth.routes.test.ts"
    "src/__tests__/services/auth-cache.service.test.ts"
    "src/__tests__/stamps-routes.test.ts"
    "src/middleware/__tests__/auth.middleware.test.ts"
    "src/config/__tests__/redis.test.ts"
    "src/__tests__/rate-limiting.test.ts"
    "src/__tests__/security-middleware.test.ts"
    "src/__tests__/bitcoin-routes.test.ts"
    "src/services/auth/__tests__/oauth.service.test.ts"
    "src/middleware/__tests__/redis-rate-limit.test.ts"
)

CRITICAL_COUNT=0

for test_file in "${CRITICAL_TESTS[@]}"; do
    if [ -f "$test_file" ]; then
        echo "Analyzing: $(basename $test_file)"
        
        # Run test with timeout
        OUTPUT=$(timeout 10 npx jest "$test_file" --no-coverage --testTimeout=3000 2>&1)
        
        # Extract test results
        TESTS_LINE=$(echo "$OUTPUT" | grep "Tests:")
        
        if [ -n "$TESTS_LINE" ]; then
            # Parse the results
            if echo "$TESTS_LINE" | grep -q "failed"; then
                FAILED=$(echo "$TESTS_LINE" | sed -n 's/.*\([0-9]\+\) failed.*/\1/p')
                PASSED=$(echo "$TESTS_LINE" | sed -n 's/.*\([0-9]\+\) passed.*/\1/p')
                TOTAL=$((FAILED + PASSED))
                
                if [ "$TOTAL" -gt 0 ]; then
                    PASS_RATE=$((PASSED * 100 / TOTAL))
                else
                    PASS_RATE=0
                fi
                
                if [ "$PASS_RATE" -lt 97 ]; then
                    echo "  ❌ CRITICAL: ${PASS_RATE}% pass rate ($FAILED/$TOTAL failing)"
                    CRITICAL_COUNT=$((CRITICAL_COUNT + 1))
                    
                    # Show first few failure reasons
                    echo "$OUTPUT" | grep -A 2 "●" | head -10 | sed 's/^/    /'
                    echo ""
                else
                    echo "  ⚠️  ${PASS_RATE}% pass rate ($FAILED/$TOTAL failing) - close to threshold"
                fi
            else
                echo "  ✅ 100% pass rate"
            fi
        else
            echo "  ⏱️  Test timed out or no output"
            CRITICAL_COUNT=$((CRITICAL_COUNT + 1))
        fi
        echo ""
    fi
done

echo "=== SUMMARY ==="
echo "Critical test files needing fixes: $CRITICAL_COUNT"
echo ""

if [ "$CRITICAL_COUNT" -gt 0 ]; then
    echo "🚨 ACTION REQUIRED: $CRITICAL_COUNT test files are below 97% threshold"
    echo "These must be fixed before any other work can proceed."
else
    echo "✅ All analyzed test files meet the 97% pass rate requirement"
fi