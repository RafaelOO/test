# Bitcoin Core Regtest Node
FROM debian:bullseye-slim

# Install dependencies
RUN apt-get update && apt-get install -y \
    curl \
    gpg \
    gosu \
    && rm -rf /var/lib/apt/lists/*

# Bitcoin Core version
ENV BITCOIN_VERSION=25.0
ENV BITCOIN_DATA=/home/bitcoin/.bitcoin

# Download and verify Bitcoin Core
RUN cd /tmp && \
    curl -SLO "https://bitcoin.org/bin/bitcoin-core-${BITCOIN_VERSION}/bitcoin-${BITCOIN_VERSION}-x86_64-linux-gnu.tar.gz" && \
    curl -SLO "https://bitcoin.org/bin/bitcoin-core-${BITCOIN_VERSION}/SHA256SUMS" && \
    curl -SLO "https://bitcoin.org/bin/bitcoin-core-${BITCOIN_VERSION}/SHA256SUMS.asc" && \
    gpg --keyserver hkp://keyserver.ubuntu.com --recv-keys 01EA5486DE18A882D4C2684590C8019E36C2E964 && \
    gpg --verify SHA256SUMS.asc && \
    grep "bitcoin-${BITCOIN_VERSION}-x86_64-linux-gnu.tar.gz" SHA256SUMS | sha256sum -c - && \
    tar -xzf "bitcoin-${BITCOIN_VERSION}-x86_64-linux-gnu.tar.gz" -C /usr/local --strip-components=1 && \
    rm -rf /tmp/*

# Create bitcoin user
RUN useradd -r -m -s /bin/bash bitcoin && \
    mkdir -p ${BITCOIN_DATA} && \
    chown -R bitcoin:bitcoin ${BITCOIN_DATA}

# Copy bitcoin configuration
COPY bitcoin.conf ${BITCOIN_DATA}/bitcoin.conf
COPY entrypoint.sh /usr/local/bin/entrypoint.sh

# Set permissions
RUN chmod +x /usr/local/bin/entrypoint.sh && \
    chown bitcoin:bitcoin ${BITCOIN_DATA}/bitcoin.conf

# Expose ports
EXPOSE 18443 18444

# Create volume
VOLUME ["${BITCOIN_DATA}"]

# Health check
HEALTHCHECK --interval=30s --timeout=10s --retries=3 --start-period=60s \
    CMD gosu bitcoin bitcoin-cli -regtest getblockchaininfo || exit 1

# Set entrypoint
ENTRYPOINT ["/usr/local/bin/entrypoint.sh"]

# Default command
CMD ["bitcoind", "-regtest", "-printtoconsole"]