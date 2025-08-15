#!/bin/bash
set -euo pipefail  # Enhanced error handling with undefined variable protection
IFS=$'\n\t'       # Set secure Internal Field Separator

# Security: Validate environment
if [ "$(id -u)" = "0" ]; then
    echo "Warning: Running as root, switching to bitcoin user..."
    exec gosu bitcoin "$0" "$@"
fi

# Function to wait for Bitcoin RPC to be ready with timeout
wait_for_rpc() {
    local timeout=60
    local elapsed=0
    
    echo "Waiting for Bitcoin RPC to be ready (timeout: ${timeout}s)..."
    while [ $elapsed -lt $timeout ]; do
        if bitcoin-cli -regtest -datadir="${BITCOIN_DATA}" getblockchaininfo > /dev/null 2>&1; then
            echo "Bitcoin RPC is ready!"
            return 0
        fi
        sleep 1
        elapsed=$((elapsed + 1))
    done
    
    echo "Error: Bitcoin RPC failed to start within ${timeout} seconds"
    return 1
}

# Function to initialize regtest environment
init_regtest() {
    echo "Initializing regtest environment..."
    
    # Security: Use explicit paths and validate commands
    local bitcoin_cli="/usr/local/bin/bitcoin-cli -regtest -datadir=${BITCOIN_DATA}"
    
    # Create a wallet if it doesn't exist (with error handling)
    if ! $bitcoin_cli listwallets 2>/dev/null | grep -q "testwallet"; then
        echo "Creating test wallet..."
        if ! $bitcoin_cli createwallet "testwallet" false false "" false false true 2>/dev/null; then
            echo "Warning: Failed to create wallet (may already exist)"
        fi
    fi
    
    # Generate initial blocks if blockchain is empty
    local block_count
    block_count=$($bitcoin_cli getblockcount 2>/dev/null || echo "0")
    
    if [ "$block_count" -eq "0" ]; then
        echo "Generating initial blocks..."
        # Generate an address for mining rewards with validation
        local mining_address
        if ! mining_address=$($bitcoin_cli getnewaddress "mining" "bech32" 2>/dev/null); then
            echo "Error: Failed to generate mining address"
            return 1
        fi
        
        # Validate address format (basic bech32 validation)
        if [[ ! "$mining_address" =~ ^bcrt1[a-z0-9]{39,59}$ ]]; then
            echo "Error: Invalid mining address format: $mining_address"
            return 1
        fi
        
        echo "Mining address: $mining_address"
        
        # Generate 101 blocks to make coinbase rewards spendable
        if ! $bitcoin_cli generatetoaddress 101 "$mining_address" > /dev/null 2>&1; then
            echo "Error: Failed to generate initial blocks"
            return 1
        fi
        echo "Generated 101 initial blocks"
    fi
    
    return 0
}

# Main execution
main() {
    # Security: Validate BITCOIN_DATA environment variable
    if [ -z "${BITCOIN_DATA:-}" ]; then
        echo "Error: BITCOIN_DATA environment variable not set"
        exit 1
    fi
    
    # Security: Ensure data directory exists with proper permissions
    if [ ! -d "${BITCOIN_DATA}" ]; then
        echo "Error: Bitcoin data directory does not exist: ${BITCOIN_DATA}"
        exit 1
    fi
    
    # Security: Check directory ownership (should be bitcoin user)
    if [ "$(stat -c '%U' "${BITCOIN_DATA}")" != "bitcoin" ]; then
        echo "Error: Bitcoin data directory not owned by bitcoin user"
        exit 1
    fi
    
    if [ "${1:-}" = "bitcoind" ]; then
        # Start bitcoind with explicit parameters
        echo "Starting Bitcoin Core in regtest mode..."
        
        # Security: Use explicit command with validated parameters
        /usr/local/bin/bitcoind \
            -regtest \
            -printtoconsole \
            -datadir="${BITCOIN_DATA}" \
            -rpcallowip=127.0.0.1 \
            -rpcbind=127.0.0.1 \
            -maxconnections=10 \
            -maxuploadtarget=100 \
            "$@" &
        
        local bitcoind_pid=$!
        
        # Wait for RPC to be ready with timeout
        sleep 5
        if ! wait_for_rpc; then
            echo "Error: Failed to start Bitcoin daemon"
            kill $bitcoind_pid 2>/dev/null || true
            exit 1
        fi
        
        # Initialize regtest environment
        if ! init_regtest; then
            echo "Error: Failed to initialize regtest environment"
            kill $bitcoind_pid 2>/dev/null || true
            exit 1
        fi
        
        # Wait for bitcoind process
        wait $bitcoind_pid
    else
        # Security: Validate and execute other commands
        # Only allow specific bitcoin-cli commands
        case "${1:-}" in
            bitcoin-cli|bitcoin-tx|bitcoin-util)
                exec "$@"
                ;;
            *)
                echo "Error: Unauthorized command: ${1:-}"
                exit 1
                ;;
        esac
    fi
}

# Execute main function with all arguments
main "$@"