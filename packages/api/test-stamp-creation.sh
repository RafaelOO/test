#!/bin/bash

echo "Testing /api/stamps/create endpoint..."

# Start the API server in the background
cd /home/rafael/Documents/PoC/michael-1/Solution-3/packages/api
npm run dev &
API_PID=$!

# Wait for server to start
sleep 5

# Test with properly formatted request
curl -X POST http://localhost:3001/api/stamps/create \
  -H "Content-Type: application/json" \
  -d '{
    "metadata": {
      "title": "Test Art",
      "artist": "Test Artist", 
      "year": 2024,
      "description": "Test description",
      "contentType": "image/png",
      "fileSize": 1024
    },
    "content": "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg==",
    "mode": "BALANCED",
    "walletAddress": "bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh"
  }' \
  -w "\nStatus: %{http_code}\n"

# Test with missing metadata
echo -e "\n\nTesting with missing metadata:"
curl -X POST http://localhost:3001/api/stamps/create \
  -H "Content-Type: application/json" \
  -d '{
    "content": "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg==",
    "mode": "BALANCED", 
    "walletAddress": "bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh"
  }' \
  -w "\nStatus: %{http_code}\n"

# Kill the API server
kill $API_PID