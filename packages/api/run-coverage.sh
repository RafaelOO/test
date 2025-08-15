#!/bin/bash
cd /home/rafael/Documents/PoC/michael-1/Solution-3/packages/api
npx jest --testMatch="**/__tests__/**/*.test.ts" --coverage --forceExit 2>&1 | \
  sed -n '/^File.*% Stmts/,/^Test Suites/p' | \
  grep -E "All files|%" | head -1