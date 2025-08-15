-- Universal Stamps Protocol Database Initialization
-- This script sets up the initial database schema for USP

-- Create extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Stamps table to store artwork metadata and transaction info
CREATE TABLE IF NOT EXISTS stamps (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    txid VARCHAR(64) UNIQUE NOT NULL,
    artist_address VARCHAR(128) NOT NULL,
    artwork_hash VARCHAR(64) NOT NULL,
    artwork_metadata JSONB NOT NULL,
    mode VARCHAR(20) NOT NULL CHECK (mode IN ('INSTANT', 'EFFICIENT', 'BALANCED')),
    fee_rate INTEGER NOT NULL,
    transaction_size INTEGER,
    confirmation_target INTEGER,
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'CONFIRMED', 'FAILED')),
    block_height INTEGER,
    confirmations INTEGER DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Wallets table to track connected wallets
CREATE TABLE IF NOT EXISTS wallets (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    address VARCHAR(128) UNIQUE NOT NULL,
    wallet_type VARCHAR(20) NOT NULL CHECK (wallet_type IN ('XVERSE', 'LEATHER', 'UNISAT')),
    public_key VARCHAR(130),
    is_active BOOLEAN DEFAULT TRUE,
    last_connected_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Transactions table to track all Bitcoin transactions
CREATE TABLE IF NOT EXISTS transactions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    txid VARCHAR(64) UNIQUE NOT NULL,
    raw_transaction TEXT NOT NULL,
    input_addresses TEXT[],
    output_addresses TEXT[],
    total_input_value BIGINT,
    total_output_value BIGINT,
    fee BIGINT,
    size INTEGER,
    vsize INTEGER,
    weight INTEGER,
    block_hash VARCHAR(64),
    block_height INTEGER,
    confirmations INTEGER DEFAULT 0,
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'CONFIRMED', 'FAILED')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Smart mode analytics table
CREATE TABLE IF NOT EXISTS mode_analytics (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_address VARCHAR(128) NOT NULL,
    recommended_mode VARCHAR(20) NOT NULL CHECK (recommended_mode IN ('INSTANT', 'EFFICIENT', 'BALANCED')),
    actual_mode VARCHAR(20) NOT NULL CHECK (actual_mode IN ('INSTANT', 'EFFICIENT', 'BALANCED')),
    artwork_size INTEGER NOT NULL,
    network_conditions JSONB NOT NULL,
    user_preferences JSONB,
    prediction_confidence DECIMAL(5,4),
    outcome_satisfaction INTEGER CHECK (outcome_satisfaction BETWEEN 1 AND 5),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Network conditions table for smart mode learning
CREATE TABLE IF NOT EXISTS network_conditions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    mempool_size INTEGER NOT NULL,
    average_fee_rate INTEGER NOT NULL,
    confirmation_times JSONB NOT NULL, -- Store times for different fee rates
    network_hashrate BIGINT,
    difficulty DECIMAL,
    block_interval INTEGER,
    recorded_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_stamps_txid ON stamps(txid);
CREATE INDEX IF NOT EXISTS idx_stamps_artist_address ON stamps(artist_address);
CREATE INDEX IF NOT EXISTS idx_stamps_status ON stamps(status);
CREATE INDEX IF NOT EXISTS idx_stamps_created_at ON stamps(created_at);

CREATE INDEX IF NOT EXISTS idx_wallets_address ON wallets(address);
CREATE INDEX IF NOT EXISTS idx_wallets_wallet_type ON wallets(wallet_type);
CREATE INDEX IF NOT EXISTS idx_wallets_is_active ON wallets(is_active);

CREATE INDEX IF NOT EXISTS idx_transactions_txid ON transactions(txid);
CREATE INDEX IF NOT EXISTS idx_transactions_block_height ON transactions(block_height);
CREATE INDEX IF NOT EXISTS idx_transactions_status ON transactions(status);

CREATE INDEX IF NOT EXISTS idx_mode_analytics_user_address ON mode_analytics(user_address);
CREATE INDEX IF NOT EXISTS idx_mode_analytics_created_at ON mode_analytics(created_at);

CREATE INDEX IF NOT EXISTS idx_network_conditions_recorded_at ON network_conditions(recorded_at);

-- Functions and triggers for updating timestamps
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Apply update triggers
CREATE TRIGGER update_stamps_updated_at BEFORE UPDATE ON stamps
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_transactions_updated_at BEFORE UPDATE ON transactions
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Insert initial network conditions data for testing
INSERT INTO network_conditions (mempool_size, average_fee_rate, confirmation_times, network_hashrate, difficulty, block_interval)
VALUES (
    1000,
    10,
    '{"1": 600, "3": 300, "6": 180, "12": 120, "24": 60}'::jsonb,
    1000000000000,
    1.0,
    600
) ON CONFLICT DO NOTHING;

-- Create a test wallet for development
INSERT INTO wallets (address, wallet_type, public_key)
VALUES (
    'tb1qw508d6qejxtdg4y5r3zarvary0c5xw7kxpjzsx',
    'XVERSE',
    '0279be667ef9dcbbac55a06295ce870b07029bfcdb2dce28d959f2815b16f81798'
) ON CONFLICT (address) DO NOTHING;