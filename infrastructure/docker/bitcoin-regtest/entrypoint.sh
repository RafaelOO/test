#!/bin/bash
set -e

# Function to wait for Bitcoin RPC to be ready
wait_for_rpc() {
    echo "Waiting for Bitcoin RPC to be ready..."
    while ! gosu bitcoin bitcoin-cli -regtest getblockchaininfo > /dev/null 2>&1; do
        sleep 1
    done
    echo "Bitcoin RPC is ready!"
}

# Function to initialize regtest environment
init_regtest() {
    echo "Initializing regtest environment..."
    
    # Create a wallet if it doesn't exist
    if ! gosu bitcoin bitcoin-cli -regtest listwallets | grep -q "testwallet"; then
        echo "Creating test wallet..."
        gosu bitcoin bitcoin-cli -regtest createwallet "testwallet" false false "" false false true
    fi
    
    # Generate initial blocks if blockchain is empty
    BLOCK_COUNT=$(gosu bitcoin bitcoin-cli -regtest getblockcount)
    if [ "$BLOCK_COUNT" -eq "0" ]; then
        echo "Generating initial blocks..."
        # Generate an address for mining rewards
        MINING_ADDRESS=$(gosu bitcoin bitcoin-cli -regtest getnewaddress "mining" "bech32")
        echo "Mining address: $MINING_ADDRESS"
        
        # Generate 101 blocks to make coinbase rewards spendable
        gosu bitcoin bitcoin-cli -regtest generatetoaddress 101 "$MINING_ADDRESS"
        echo "Generated 101 initial blocks"
    fi
}

# Initialize Bitcoin data directory permissions
chown -R bitcoin:bitcoin /home/bitcoin/.bitcoin

if [ "$1" = "bitcoind" ]; then
    # Start bitcoind in background for initialization
    echo "Starting Bitcoin Core in regtest mode..."
    exec gosu bitcoin "$@" &
    BITCOIND_PID=$!
    
    # Wait for RPC to be ready
    sleep 10
    wait_for_rpc
    
    # Initialize regtest environment
    init_regtest
    
    # Wait for bitcoind process
    wait $BITCOIND_PID
else
    # Run other commands as bitcoin user
    exec gosu bitcoin "$@"
fi