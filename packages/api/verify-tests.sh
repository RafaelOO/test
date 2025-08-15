#!/bin/bash

echo "=== API Test Verification Script ==="
echo "Date: $(date)"
echo "Location: $(pwd)"
echo ""

echo "1. Running API tests (without coverage)..."
npm test 2>&1 | tee test-output.log

# Extract test results
if grep -q "Tests.*passed.*total" test-output.log; then
    PASSED=$(grep "Tests:" test-output.log | tail -1 | sed 's/.*Tests:.*\([0-9]\+\) passed.*/\1/')
    FAILED=$(grep "Tests:" test-output.log | tail -1 | sed 's/.*\([0-9]\+\) failed.*/\1/')
    TOTAL=$(grep "Tests:" test-output.log | tail -1 | sed 's/.*\([0-9]\+\) total.*/\1/')
    echo ""
    echo "📊 Test Results Summary:"
    echo "   ✅ Passed: $PASSED"
    echo "   ❌ Failed: $FAILED" 
    echo "   📈 Total: $TOTAL"
else
    echo "❌ Could not parse test results"
    exit 1
fi

echo ""
echo "2. Running coverage report..."
timeout 60 npm run test:coverage 2>&1 | tee coverage-output.log

# Check if coverage completed
if grep -q "Coverage" coverage-output.log; then
    echo "✅ Coverage report generated"
    if [ -f coverage/lcov-report/index.html ]; then
        echo "   📄 Coverage report: coverage/lcov-report/index.html"
    fi
    if [ -f coverage/lcov.info ]; then
        echo "   📄 LCOV report: coverage/lcov.info"
    fi
else
    echo "⚠️  Coverage report may have issues"
fi

echo ""
echo "3. Test completion time analysis..."
if grep -q "Time:" test-output.log; then
    TIME=$(grep "Time:" test-output.log | tail -1 | awk '{print $2}')
    echo "   ⏱️  Test execution time: $TIME"
    
    # Check if within acceptable limits
    TIME_NUM=$(echo $TIME | sed 's/s//')
    if (( $(echo "$TIME_NUM < 30" | bc -l) )); then
        echo "   ✅ Tests complete within 30 seconds"
    else
        echo "   ⚠️  Tests taking longer than 30 seconds"
    fi
else
    echo "   ❌ Could not determine test execution time"
fi

echo ""
echo "4. Checking for Redis connection issues..."
REDIS_ERRORS=$(grep -c "ECONNREFUSED.*6379" test-output.log || echo 0)
echo "   Redis connection attempts: $REDIS_ERRORS"
if [ "$REDIS_ERRORS" -eq 0 ]; then
    echo "   ✅ No Redis connection issues"
else
    echo "   ⚠️  Redis mocking may need improvement"
fi

echo ""
echo "5. Final Assessment:"
if [ "$FAILED" -eq 0 ]; then
    echo "   🎉 ALL TESTS PASSING!"
    echo "   Status: READY FOR PRODUCTION"
    exit 0
else
    echo "   ⚠️  $FAILED tests failing"
    echo "   Status: NEEDS FIXES"
    
    echo ""
    echo "Failing tests:"
    grep -A 2 "✕\|FAIL" test-output.log | head -20
    
    exit 1
fi