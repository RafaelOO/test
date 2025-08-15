#!/bin/bash

# Universal Stamps Protocol - Testnet Transaction Script
# This script helps create and broadcast USP transactions on Bitcoin testnet

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"

echo "🎨 Universal Stamps Protocol - Testnet Transaction"
echo "================================================="

# Function to check balance
check_balance() {
    echo "💵 Checking wallet balance..."
    BALANCE=$(docker exec usp-bitcoin-testnet bitcoin-cli -testnet -rpcuser=testuser -rpcpassword=testpass getbalance)
    echo "   Current balance: $BALANCE BTC"
    
    if (( $(echo "$BALANCE < 0.001" | bc -l) )); then
        echo "⚠️  Insufficient balance. You need at least 0.001 BTC for testing."
        echo "   Get testnet coins from: https://bitcoinfaucet.uo1.net/"
        exit 1
    fi
}

# Function to create a USP transaction
create_usp_transaction() {
    echo ""
    echo "📝 Creating USP transaction..."
    
    # Get artwork metadata from user
    read -p "Enter artwork title: " TITLE
    read -p "Enter artist name: " ARTIST
    read -p "Enter artwork description: " DESCRIPTION
    read -p "Choose mode (INSTANT/EFFICIENT/BALANCED): " MODE
    
    # Create JSON payload
    PAYLOAD=$(cat <<EOF
{
    "artwork": {
        "title": "$TITLE",
        "artist": "$ARTIST",
        "description": "$DESCRIPTION",
        "type": "DIGITAL_ART",
        "data": "$(echo "Sample artwork data for $TITLE" | base64)"
    },
    "mode": "$MODE",
    "network": "testnet"
}
EOF
)
    
    echo ""
    echo "📤 Sending transaction request to API..."
    
    # Send to API
    RESPONSE=$(curl -s -X POST http://localhost:4001/api/stamps/create \
        -H "Content-Type: application/json" \
        -d "$PAYLOAD")
    
    if [ $? -eq 0 ]; then
        echo "✅ Transaction created successfully!"
        echo ""
        echo "Response:"
        echo "$RESPONSE" | jq '.' 2>/dev/null || echo "$RESPONSE"
        
        # Extract transaction ID if available
        TX_ID=$(echo "$RESPONSE" | jq -r '.transactionId' 2>/dev/null)
        if [ ! -z "$TX_ID" ] && [ "$TX_ID" != "null" ]; then
            echo ""
            echo "📊 Transaction ID: $TX_ID"
            echo "🔍 View on testnet explorer:"
            echo "   https://mempool.space/testnet/tx/$TX_ID"
            echo "   https://blockstream.info/testnet/tx/$TX_ID"
        fi
    else
        echo "❌ Failed to create transaction"
    fi
}

# Function to check transaction status
check_transaction() {
    echo ""
    read -p "Enter transaction ID to check: " TX_ID
    
    echo "🔍 Checking transaction status..."
    
    # Check via Bitcoin RPC
    TX_INFO=$(docker exec usp-bitcoin-testnet bitcoin-cli -testnet -rpcuser=testuser -rpcpassword=testpass gettransaction "$TX_ID" 2>/dev/null || echo "")
    
    if [ ! -z "$TX_INFO" ]; then
        echo "✅ Transaction found in wallet!"
        echo "$TX_INFO" | jq '.confirmations, .blockhash' 2>/dev/null
    else
        echo "⚠️  Transaction not found in wallet. Checking mempool..."
        
        # Check mempool
        MEMPOOL_INFO=$(docker exec usp-bitcoin-testnet bitcoin-cli -testnet -rpcuser=testuser -rpcpassword=testpass getmempoolentry "$TX_ID" 2>/dev/null || echo "")
        
        if [ ! -z "$MEMPOOL_INFO" ]; then
            echo "📋 Transaction is in mempool, waiting for confirmation"
        else
            echo "❌ Transaction not found. It may not have been broadcast yet."
        fi
    fi
}

# Function to list recent stamps
list_stamps() {
    echo ""
    echo "📜 Fetching recent stamps..."
    
    # Get wallet address
    ADDRESS=$(docker exec usp-bitcoin-testnet bitcoin-cli -testnet -rpcuser=testuser -rpcpassword=testpass getaddressesbylabel "USP Testing" | jq -r 'keys[0]' 2>/dev/null)
    
    if [ ! -z "$ADDRESS" ] && [ "$ADDRESS" != "null" ]; then
        curl -s "http://localhost:4001/api/stamps/user/$ADDRESS" | jq '.' 2>/dev/null || echo "No stamps found"
    else
        echo "No wallet address found"
    fi
}

# Function to estimate fees
estimate_fees() {
    echo ""
    echo "💰 Estimating fees for each mode..."
    
    curl -s http://localhost:4001/api/fees | jq '.' 2>/dev/null || echo "API not responding"
}

# Main menu
show_menu() {
    echo ""
    echo "Choose an action:"
    echo "1) Check wallet balance"
    echo "2) Create USP transaction"
    echo "3) Check transaction status"
    echo "4) List recent stamps"
    echo "5) Estimate fees"
    echo "6) Exit"
    echo ""
    read -p "Enter choice [1-6]: " CHOICE
    
    case $CHOICE in
        1) check_balance ;;
        2) create_usp_transaction ;;
        3) check_transaction ;;
        4) list_stamps ;;
        5) estimate_fees ;;
        6) exit 0 ;;
        *) echo "Invalid choice" ;;
    esac
    
    show_menu
}

# Check if services are running
check_services() {
    if ! docker ps | grep -q usp-bitcoin-testnet; then
        echo "❌ Bitcoin testnet is not running."
        echo "   Run: $SCRIPT_DIR/testnet-setup.sh"
        exit 1
    fi
    
    if ! docker ps | grep -q usp-api-testnet; then
        echo "⚠️  API is not running. Starting it now..."
    fi
}

# Main execution
main() {
    check_services
    show_menu
}

main