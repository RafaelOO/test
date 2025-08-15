#!/bin/bash

# Universal Stamps Protocol - Bitcoin Testnet Setup Script
# This script sets up a complete Bitcoin testnet environment for USP

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"
DOCKER_DIR="$PROJECT_ROOT/infrastructure/docker"

echo "🚀 Universal Stamps Protocol - Bitcoin Testnet Setup"
echo "=================================================="

# Function to check if Docker is running
check_docker() {
    if ! docker info > /dev/null 2>&1; then
        echo "❌ Docker is not running. Please start Docker first."
        exit 1
    fi
    echo "✅ Docker is running"
}

# Function to start testnet
start_testnet() {
    echo ""
    echo "📦 Starting Bitcoin Testnet environment..."
    cd "$DOCKER_DIR"
    
    # Stop any existing containers
    docker-compose -f docker-compose.testnet.yml down 2>/dev/null || true
    
    # Start the testnet environment
    docker-compose -f docker-compose.testnet.yml up -d
    
    echo "⏳ Waiting for Bitcoin node to sync (this may take a while on first run)..."
    
    # Wait for Bitcoin node to be ready
    MAX_ATTEMPTS=30
    ATTEMPT=0
    while [ $ATTEMPT -lt $MAX_ATTEMPTS ]; do
        if docker exec usp-bitcoin-testnet bitcoin-cli -testnet -rpcuser=testuser -rpcpassword=testpass getblockchaininfo > /dev/null 2>&1; then
            echo "✅ Bitcoin testnet node is ready!"
            break
        fi
        echo -n "."
        sleep 10
        ATTEMPT=$((ATTEMPT + 1))
    done
    
    if [ $ATTEMPT -eq $MAX_ATTEMPTS ]; then
        echo ""
        echo "⚠️  Bitcoin node is taking longer to sync. You can check progress with:"
        echo "    docker exec usp-bitcoin-testnet bitcoin-cli -testnet -rpcuser=testuser -rpcpassword=testpass getblockchaininfo"
    fi
}

# Function to create a testnet wallet
create_wallet() {
    echo ""
    echo "💰 Creating testnet wallet..."
    
    # Create a new wallet
    docker exec usp-bitcoin-testnet bitcoin-cli -testnet -rpcuser=testuser -rpcpassword=testpass createwallet "usp_wallet" 2>/dev/null || \
    docker exec usp-bitcoin-testnet bitcoin-cli -testnet -rpcuser=testuser -rpcpassword=testpass loadwallet "usp_wallet" 2>/dev/null || true
    
    # Generate a new address
    ADDRESS=$(docker exec usp-bitcoin-testnet bitcoin-cli -testnet -rpcuser=testuser -rpcpassword=testpass getnewaddress "USP Testing" "bech32")
    
    echo "✅ Wallet created!"
    echo ""
    echo "📬 Your testnet address: $ADDRESS"
    echo ""
    echo "💧 Get free testnet coins from these faucets:"
    echo "   • https://bitcoinfaucet.uo1.net/"
    echo "   • https://testnet-faucet.mempool.co/"
    echo "   • https://coinfaucet.eu/en/btc-testnet/"
    echo ""
    echo "   Send coins to: $ADDRESS"
}

# Function to check wallet balance
check_balance() {
    echo ""
    echo "💵 Checking wallet balance..."
    
    BALANCE=$(docker exec usp-bitcoin-testnet bitcoin-cli -testnet -rpcuser=testuser -rpcpassword=testpass getbalance)
    echo "   Current balance: $BALANCE BTC (testnet)"
}

# Function to show connection info
show_connection_info() {
    echo ""
    echo "🔗 Connection Information:"
    echo "================================"
    echo "Bitcoin RPC URL: http://localhost:18332"
    echo "RPC Username: testuser"
    echo "RPC Password: testpass"
    echo ""
    echo "API URL: http://localhost:4001"
    echo "Frontend URL: http://localhost:3001"
    echo "Nginx Proxy: http://localhost:8080"
    echo ""
    echo "📝 Environment variables for .env:"
    echo "BITCOIN_NETWORK=testnet"
    echo "BITCOIN_RPC_URL=http://localhost:18332"
    echo "BITCOIN_RPC_USER=testuser"
    echo "BITCOIN_RPC_PASS=testpass"
}

# Function to test the setup
test_setup() {
    echo ""
    echo "🧪 Testing the setup..."
    
    # Test Bitcoin RPC
    if docker exec usp-bitcoin-testnet bitcoin-cli -testnet -rpcuser=testuser -rpcpassword=testpass getnetworkinfo > /dev/null 2>&1; then
        echo "✅ Bitcoin RPC is working"
    else
        echo "❌ Bitcoin RPC is not responding"
    fi
    
    # Test API
    if curl -s http://localhost:4001/api/health > /dev/null 2>&1; then
        echo "✅ API is running"
    else
        echo "⚠️  API is not yet running (may still be building)"
    fi
    
    # Test Frontend
    if curl -s http://localhost:3001 > /dev/null 2>&1; then
        echo "✅ Frontend is running"
    else
        echo "⚠️  Frontend is not yet running (may still be building)"
    fi
}

# Function to show logs
show_logs() {
    echo ""
    echo "📋 To view logs:"
    echo "   Bitcoin: docker logs -f usp-bitcoin-testnet"
    echo "   API: docker logs -f usp-api-testnet"
    echo "   Frontend: docker logs -f usp-frontend-testnet"
}

# Main execution
main() {
    check_docker
    start_testnet
    create_wallet
    check_balance
    show_connection_info
    test_setup
    show_logs
    
    echo ""
    echo "✨ Bitcoin Testnet setup complete!"
    echo ""
    echo "Next steps:"
    echo "1. Get testnet coins from a faucet (links above)"
    echo "2. Wait for coins to confirm (usually 1-2 blocks)"
    echo "3. Test creating a stamp transaction"
    echo ""
    echo "To stop the testnet environment:"
    echo "   cd $DOCKER_DIR"
    echo "   docker-compose -f docker-compose.testnet.yml down"
}

# Run main function
main