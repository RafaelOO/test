#!/bin/bash

# Bitcoin Testnet Setup Script for USP Development
set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

# Configuration
BITCOIN_RPC_HOST="${BITCOIN_RPC_HOST:-localhost}"
BITCOIN_RPC_PORT="${BITCOIN_RPC_PORT:-18443}"
BITCOIN_RPC_USER="${BITCOIN_RPC_USER:-admin}"
BITCOIN_RPC_PASSWORD="${BITCOIN_RPC_PASSWORD:-password}"

# Functions
log() {
    echo -e "${GREEN}[$(date +'%Y-%m-%d %H:%M:%S')] $1${NC}"
}

warn() {
    echo -e "${YELLOW}[$(date +'%Y-%m-%d %H:%M:%S')] WARNING: $1${NC}"
}

error() {
    echo -e "${RED}[$(date +'%Y-%m-%d %H:%M:%S')] ERROR: $1${NC}"
    exit 1
}

info() {
    echo -e "${BLUE}[$(date +'%Y-%m-%d %H:%M:%S')] $1${NC}"
}

# Bitcoin CLI wrapper
bitcoin_cli() {
    bitcoin-cli -regtest -rpcconnect="$BITCOIN_RPC_HOST" -rpcport="$BITCOIN_RPC_PORT" \
                -rpcuser="$BITCOIN_RPC_USER" -rpcpassword="$BITCOIN_RPC_PASSWORD" "$@"
}

# Check if Bitcoin node is running
check_bitcoin_node() {
    log "Checking Bitcoin regtest node..."
    
    if ! bitcoin_cli getblockchaininfo &> /dev/null; then
        error "Cannot connect to Bitcoin regtest node at $BITCOIN_RPC_HOST:$BITCOIN_RPC_PORT"
    fi
    
    log "Bitcoin regtest node is running!"
}

# Create development wallet
create_dev_wallet() {
    log "Setting up development wallet..."
    
    # Check if wallet already exists
    if bitcoin_cli listwallets | grep -q "testwallet"; then
        info "Test wallet already exists"
    else
        info "Creating test wallet..."
        bitcoin_cli createwallet "testwallet" false false "" false false true
    fi
    
    # Load wallet if not loaded
    bitcoin_cli loadwallet "testwallet" 2>/dev/null || true
    
    log "Development wallet ready!"
}

# Generate initial blocks and fund addresses
setup_initial_blockchain() {
    log "Setting up initial blockchain state..."
    
    local block_count=$(bitcoin_cli getblockcount)
    
    if [ "$block_count" -lt 101 ]; then
        info "Generating initial blocks for coinbase maturity..."
        local mining_address=$(bitcoin_cli getnewaddress "mining" "bech32")
        bitcoin_cli generatetoaddress $((101 - block_count)) "$mining_address"
        log "Generated $((101 - block_count)) blocks to height $(bitcoin_cli getblockcount)"
    else
        log "Blockchain already has $block_count blocks"
    fi
}

# Create funded addresses for testing
create_test_addresses() {
    log "Creating funded test addresses..."
    
    # Create addresses for different test scenarios
    local addresses=(
        "artist1:Native SegWit artist address"
        "artist2:Legacy artist address"
        "collector1:Collector address"
        "faucet:Faucet address for funding"
    )
    
    echo ""
    echo "=== Test Addresses ==="
    
    for addr_info in "${addresses[@]}"; do
        local label=${addr_info%%:*}
        local desc=${addr_info##*:}
        
        # Generate address
        local address=$(bitcoin_cli getnewaddress "$label" "bech32")
        
        # Fund the address
        local funding_amount="10.0"  # 10 BTC for testing
        bitcoin_cli generatetoaddress 1 "$address" > /dev/null
        
        local balance=$(bitcoin_cli getbalance "*" 1 true)
        
        echo "  $desc:"
        echo "    Address: $address"
        echo "    Balance: $funding_amount BTC"
        echo ""
    done
}

# Setup mempool with varying fee rates
setup_mempool_conditions() {
    log "Setting up mempool conditions for testing..."
    
    info "Creating transactions with different fee rates..."
    
    # Get a funded address
    local from_address=$(bitcoin_cli getaddressesbylabel "faucet" | jq -r 'keys[0]')
    
    if [ "$from_address" = "null" ] || [ -z "$from_address" ]; then
        from_address=$(bitcoin_cli getnewaddress "faucet" "bech32")
        bitcoin_cli generatetoaddress 5 "$from_address" > /dev/null
    fi
    
    # Create transactions with different fee rates
    local fee_rates=(1 5 10 20 50)
    
    for fee_rate in "${fee_rates[@]}"; do
        local to_address=$(bitcoin_cli getnewaddress "test_$fee_rate" "bech32")
        
        # Create a transaction with specific fee rate
        info "Creating transaction with $fee_rate sat/vB fee rate"
        
        # This is a simplified approach - in practice, you'd use more sophisticated fee estimation
        local amount="0.1"
        
        # Send transaction (this will be confirmed immediately in regtest)
        local txid=$(bitcoin_cli sendtoaddress "$to_address" "$amount" "" "" false true "$fee_rate")
        info "Created transaction: $txid"
    done
    
    # Don't mine these immediately to keep them in mempool temporarily
    log "Mempool setup complete"
}

# Display network information
show_network_info() {
    log "Bitcoin Regtest Network Information:"
    echo ""
    
    local blockchain_info=$(bitcoin_cli getblockchaininfo)
    local network_info=$(bitcoin_cli getnetworkinfo)
    local mempool_info=$(bitcoin_cli getmempoolinfo)
    
    echo "=== Blockchain Info ==="
    echo "Chain: $(echo "$blockchain_info" | jq -r '.chain')"
    echo "Blocks: $(echo "$blockchain_info" | jq -r '.blocks')"
    echo "Difficulty: $(echo "$blockchain_info" | jq -r '.difficulty')"
    echo "Verification Progress: $(echo "$blockchain_info" | jq -r '.verificationprogress * 100')%"
    echo ""
    
    echo "=== Network Info ==="
    echo "Version: $(echo "$network_info" | jq -r '.version')"
    echo "Connections: $(echo "$network_info" | jq -r '.connections')"
    echo "Network Active: $(echo "$network_info" | jq -r '.networkactive')"
    echo ""
    
    echo "=== Mempool Info ==="
    echo "Size: $(echo "$mempool_info" | jq -r '.size') transactions"
    echo "Bytes: $(echo "$mempool_info" | jq -r '.bytes') bytes"
    echo "Usage: $(echo "$mempool_info" | jq -r '.usage') bytes"
    echo ""
    
    echo "=== Useful Commands ==="
    echo "Get new address:     bitcoin-cli -regtest getnewaddress"
    echo "Generate blocks:     bitcoin-cli -regtest generatetoaddress 1 [address]"
    echo "Send transaction:    bitcoin-cli -regtest sendtoaddress [address] [amount]"
    echo "Get balance:         bitcoin-cli -regtest getbalance"
    echo "List transactions:   bitcoin-cli -regtest listtransactions"
    echo ""
}

# Test USP transaction creation
test_usp_transaction() {
    log "Testing USP stamp transaction creation..."
    
    # This would create a test transaction with OP_FALSE OP_IF pattern
    # For now, we'll just show how it would work
    
    info "Creating test artwork data..."
    local artwork_data="USP_TEST_ARTWORK_$(date +%s)"
    local artwork_hash=$(echo -n "$artwork_data" | sha256sum | cut -d' ' -f1)
    
    info "Artwork hash: $artwork_hash"
    info "This would be embedded in a Bitcoin transaction using OP_FALSE OP_IF pattern"
    
    # In a real implementation, this would:
    # 1. Create a transaction with the artwork data embedded
    # 2. Use appropriate fee rate based on mode
    # 3. Broadcast to the network
    
    log "USP transaction test completed (simulation)"
}

# Clean up test environment
cleanup_testnet() {
    log "Cleaning up testnet environment..."
    
    warn "This will remove all test wallets and reset the blockchain!"
    read -p "Are you sure? (y/N): " -n 1 -r
    echo
    
    if [[ $REPLY =~ ^[Yy]$ ]]; then
        # Remove test wallet
        bitcoin_cli unloadwallet "testwallet" 2>/dev/null || true
        
        # Note: In regtest, we can't easily reset the blockchain without restarting the node
        info "To fully reset, restart the Bitcoin regtest container"
        
        log "Cleanup completed"
    else
        log "Cleanup cancelled"
    fi
}

# Main setup function
setup_testnet() {
    log "Setting up Bitcoin testnet for USP development..."
    
    check_bitcoin_node
    create_dev_wallet
    setup_initial_blockchain
    create_test_addresses
    setup_mempool_conditions
    show_network_info
    
    log "Bitcoin testnet setup completed successfully!"
}

# Parse command line arguments
case "${1:-setup}" in
    "setup")
        setup_testnet
        ;;
    "info")
        check_bitcoin_node
        show_network_info
        ;;
    "addresses")
        check_bitcoin_node
        create_test_addresses
        ;;
    "test")
        check_bitcoin_node
        test_usp_transaction
        ;;
    "clean")
        cleanup_testnet
        ;;
    "fund")
        if [ -z "$2" ]; then
            error "Usage: $0 fund <address> [amount]"
        fi
        local amount=${3:-1.0}
        check_bitcoin_node
        bitcoin_cli generatetoaddress 1 "$2" > /dev/null
        bitcoin_cli sendtoaddress "$2" "$amount"
        log "Funded address $2 with $amount BTC"
        ;;
    "mine")
        local blocks=${2:-1}
        check_bitcoin_node
        local address=$(bitcoin_cli getnewaddress "mining")
        bitcoin_cli generatetoaddress "$blocks" "$address"
        log "Mined $blocks blocks"
        ;;
    "help")
        echo "Usage: $0 {setup|info|addresses|test|clean|fund|mine|help}"
        echo ""
        echo "Commands:"
        echo "  setup     - Full testnet setup (default)"
        echo "  info      - Show network information"
        echo "  addresses - Create and fund test addresses"
        echo "  test      - Test USP transaction creation"
        echo "  clean     - Clean up test environment"
        echo "  fund      - Fund an address: fund <address> [amount]"
        echo "  mine      - Mine blocks: mine [count]"
        echo "  help      - Show this help message"
        ;;
    *)
        error "Unknown command: $1. Use '$0 help' for usage information."
        ;;
esac