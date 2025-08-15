# Universal Stamps Protocol - Docker Infrastructure

This directory contains a comprehensive, security-hardened Docker infrastructure for the Universal Stamps Protocol (USP). The implementation follows industry best practices for containerized applications with a focus on security, performance, and monitoring.

## 🏗️ Architecture Overview

The Docker infrastructure consists of multiple secure containers orchestrated through Docker Compose:

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│     Nginx       │    │    Frontend     │    │      API        │
│  (Reverse Proxy)│◄───┤   (React App)   │◄───┤  (Node.js API)  │
└─────────────────┘    └─────────────────┘    └─────────────────┘
         │                        │                      │
         ▼                        ▼                      ▼
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   Monitoring    │    │    Database     │    │  Bitcoin Node   │
│ (Prometheus +   │    │ (PostgreSQL +   │    │   (Regtest)     │
│   Grafana)      │    │     Redis)      │    │                 │
└─────────────────┘    └─────────────────┘    └─────────────────┘
```

## 🔧 Components

### Core Services
- **Bitcoin Regtest Node**: Secure Bitcoin Core running in regtest mode
- **PostgreSQL Database**: Primary data storage with encryption
- **Redis Cache**: High-performance caching layer
- **Node.js API**: Backend service with comprehensive security
- **React Frontend**: User interface with optimized build
- **Nginx Reverse Proxy**: SSL termination, load balancing, and security headers

### Monitoring & Observability
- **Prometheus**: Metrics collection and alerting
- **Grafana**: Visualization dashboards and monitoring
- **Node Exporter**: System metrics collection

## 🛡️ Security Features

### Container Security
- **Non-root users**: All containers run as non-privileged users
- **Read-only filesystems**: Containers use read-only root filesystems
- **Security options**: AppArmor profiles and no-new-privileges
- **Capability dropping**: Minimal Linux capabilities required
- **Resource limits**: CPU, memory, and process limits enforced

### Network Security
- **Internal network isolation**: Services communicate on isolated networks
- **Port binding**: Services bound to localhost only where appropriate
- **SSL/TLS encryption**: All external communications encrypted
- **Rate limiting**: Protection against abuse and DoS attacks

### Data Security
- **Docker secrets**: Sensitive data managed through Docker secrets
- **Encrypted volumes**: Data encryption at rest
- **Secure file permissions**: Proper file ownership and permissions
- **Input validation**: Comprehensive validation in all entry points

### Application Security
- **Security headers**: Comprehensive HTTP security headers
- **CSP policies**: Content Security Policy implementation
- **HTTPS enforcement**: Automatic HTTP to HTTPS redirection
- **Vulnerability scanning**: Automated security scanning

## 📁 File Structure

```
infrastructure/docker/
├── README.md                       # This file
├── docker-compose.secure.yml       # Production-ready compose file
├── docker-compose.yml             # Development compose file
├── setup-docker.sh                # Automated setup script
├── Dockerfile.api.secure           # Secure API container
├── Dockerfile.frontend.secure      # Secure frontend container
├── bitcoin-regtest/               # Bitcoin node configuration
│   ├── Dockerfile.secure          # Secure Bitcoin container
│   ├── entrypoint.secure.sh       # Secure entrypoint script
│   └── bitcoin.conf               # Bitcoin configuration
├── nginx/                         # Nginx configuration
│   ├── nginx.conf                 # Main nginx config
│   ├── default.secure.conf        # Secure server configuration
│   ├── frontend.conf              # Frontend container config
│   └── ssl/                       # SSL certificates
├── redis/                         # Redis configuration
│   └── redis.conf                 # Secure Redis config
├── monitoring/                    # Monitoring configuration
│   ├── prometheus.yml             # Prometheus configuration
│   └── grafana/                   # Grafana dashboards & config
├── secrets/                       # Docker secrets (DO NOT COMMIT)
│   ├── postgres_password.txt
│   ├── bitcoin_rpc_password.txt
│   ├── grafana_password.txt
│   └── grafana_secret_key.txt
├── data/                          # Persistent data volumes
│   ├── bitcoin/
│   ├── postgres/
│   ├── redis/
│   ├── prometheus/
│   └── grafana/
├── logs/                          # Application logs
│   └── api/
└── cache/                         # Nginx cache
    └── nginx/
```

## 🚀 Quick Start

### Prerequisites
- Docker Engine 20.10+
- Docker Compose 2.0+ (or `docker compose`)
- OpenSSL (for certificate generation)
- At least 4GB RAM available for containers

### Setup Instructions

1. **Navigate to Docker directory**:
   ```bash
   cd infrastructure/docker
   ```

2. **Run automated setup**:
   ```bash
   ./setup-docker.sh
   ```

3. **Verify deployment**:
   ```bash
   docker compose -f docker-compose.secure.yml ps
   ```

4. **Access services**:
   - Frontend: https://localhost
   - API: https://localhost/api
   - Grafana: http://localhost:3002
   - Prometheus: http://localhost:9090

### Manual Setup (Alternative)

If you prefer manual setup:

```bash
# 1. Create directory structure
mkdir -p {data,logs,cache,secrets}/{bitcoin,postgres,redis,prometheus,grafana,api,nginx}

# 2. Generate secrets
openssl rand -hex 16 > secrets/postgres_password.txt
openssl rand -hex 16 > secrets/bitcoin_rpc_password.txt
openssl rand -hex 16 > secrets/grafana_password.txt
openssl rand -hex 32 > secrets/grafana_secret_key.txt

# 3. Generate SSL certificates
mkdir -p nginx/ssl
openssl req -x509 -nodes -days 365 -newkey rsa:2048 \
  -keyout nginx/ssl/key.pem -out nginx/ssl/cert.pem \
  -subj "/CN=localhost" -addext "subjectAltName=DNS:localhost,IP:127.0.0.1"

# 4. Set permissions
chmod 600 secrets/*
chmod 600 nginx/ssl/key.pem

# 5. Start services
docker compose -f docker-compose.secure.yml up -d
```

## 🔧 Configuration

### Environment Variables

The following environment variables can be customized:

```bash
# Node.js Environment
NODE_ENV=production

# Bitcoin Configuration
BITCOIN_NETWORK=regtest
BITCOIN_RPC_USER=admin

# Database Configuration
POSTGRES_DB=usp_database
POSTGRES_USER=usp_user

# API Configuration
API_PORT=3001

# Frontend Configuration
REACT_APP_API_URL=https://localhost/api
REACT_APP_BITCOIN_NETWORK=regtest
```

### Security Configuration

#### SSL/TLS Configuration
- Replace self-signed certificates with proper CA certificates for production
- Update `nginx/ssl/cert.pem` and `nginx/ssl/key.pem`
- Configure proper domain names in nginx configuration

#### Secrets Management
- Change all default passwords in `secrets/` directory
- Use proper secret management systems in production
- Rotate secrets regularly

#### Resource Limits
Adjust resource limits in `docker-compose.secure.yml` based on your system:

```yaml
deploy:
  resources:
    limits:
      cpus: '1.0'        # Adjust CPU limit
      memory: 1G         # Adjust memory limit
      pids: 100          # Adjust process limit
```

## 📊 Monitoring

### Metrics Collection
- **Prometheus**: Collects metrics from all services
- **Node Exporter**: System-level metrics
- **Application metrics**: Custom metrics from API and frontend

### Dashboards
- **Grafana**: Pre-configured dashboards for system and application monitoring
- **Real-time alerts**: Configured alerting rules for critical issues

### Log Aggregation
- **Centralized logging**: All containers log to Docker's logging driver
- **Log rotation**: Automatic log rotation with size limits
- **Structured logs**: JSON-formatted logs for easy parsing

## 🔒 Security Best Practices

### Container Security
1. **Use specific image tags**: Avoid `latest` tags in production
2. **Scan images**: Regular vulnerability scanning with tools like Trivy
3. **Multi-stage builds**: Minimize attack surface with minimal runtime images
4. **Non-root users**: All processes run as non-root users

### Network Security
1. **Internal networks**: Services communicate through isolated Docker networks
2. **Port exposure**: Only necessary ports exposed to host
3. **SSL/TLS**: All external communications encrypted
4. **Firewall rules**: Configure host firewall for additional protection

### Data Security
1. **Secrets management**: Use Docker secrets or external secret managers
2. **Encryption at rest**: Enable filesystem encryption for data volumes
3. **Backup encryption**: Encrypt all backups
4. **Access controls**: Implement proper file permissions

### Application Security
1. **Input validation**: Comprehensive validation in all entry points
2. **Security headers**: Implement all relevant security headers
3. **Rate limiting**: Protect against abuse and DoS attacks
4. **Regular updates**: Keep all dependencies updated

## 🧪 Testing

### Health Checks
All services include comprehensive health checks:
- **Startup probes**: Ensure services start correctly
- **Liveness probes**: Detect and restart failed services
- **Readiness probes**: Prevent traffic to unready services

### Integration Testing
```bash
# Test API connectivity
curl -k https://localhost/api/health

# Test frontend availability
curl -k https://localhost

# Test Bitcoin RPC
docker exec usp-bitcoin-regtest bitcoin-cli -regtest getblockchaininfo

# Test database connectivity
docker exec usp-postgres pg_isready -U usp_user -d usp_database
```

### Security Testing
```bash
# Scan containers for vulnerabilities
docker run --rm -v /var/run/docker.sock:/var/run/docker.sock \
  aquasec/trivy image usp-api:secure

# Test SSL configuration
nmap --script ssl-enum-ciphers -p 443 localhost

# Test security headers
curl -I https://localhost
```

## 🚨 Troubleshooting

### Common Issues

#### Container Startup Failures
```bash
# Check container logs
docker compose -f docker-compose.secure.yml logs <service-name>

# Check resource usage
docker stats

# Verify configuration
docker compose -f docker-compose.secure.yml config
```

#### Permission Issues
```bash
# Fix volume permissions
sudo chown -R 999:999 data/bitcoin
sudo chown -R 999:999 data/postgres
sudo chown -R 472:0 data/grafana
```

#### Network Connectivity Issues
```bash
# Check network configuration
docker network ls
docker network inspect docker_usp-internal

# Test service connectivity
docker exec usp-api ping postgres
docker exec usp-frontend ping api
```

#### SSL Certificate Issues
```bash
# Regenerate certificates
rm -rf nginx/ssl/*
openssl req -x509 -nodes -days 365 -newkey rsa:2048 \
  -keyout nginx/ssl/key.pem -out nginx/ssl/cert.pem \
  -subj "/CN=localhost" -addext "subjectAltName=DNS:localhost,IP:127.0.0.1"
```

### Performance Tuning

#### Resource Optimization
- Monitor resource usage with `docker stats`
- Adjust memory limits based on actual usage
- Configure swap accounting if needed

#### Database Performance
- Tune PostgreSQL configuration in `init-db.sql`
- Configure Redis memory policies appropriately
- Monitor database connection pools

#### Nginx Performance
- Tune worker processes and connections
- Configure appropriate buffer sizes
- Enable gzip compression for static assets

## 📋 Maintenance

### Regular Tasks

#### Daily
- Check service health status
- Review security logs
- Monitor resource usage

#### Weekly
- Update Docker images
- Rotate log files
- Review security scan results

#### Monthly
- Update SSL certificates (if needed)
- Review and update security policies
- Perform backup testing

### Backup Strategy

#### Database Backups
```bash
# Create PostgreSQL backup
docker exec usp-postgres pg_dump -U usp_user usp_database > backup.sql

# Restore from backup
docker exec -i usp-postgres psql -U usp_user usp_database < backup.sql
```

#### Bitcoin Data Backup
```bash
# Backup Bitcoin wallet and blockchain data
tar -czf bitcoin-backup.tar.gz data/bitcoin/
```

#### Configuration Backup
```bash
# Backup all configuration files (excluding secrets)
tar -czf config-backup.tar.gz nginx/ monitoring/ bitcoin-regtest/ redis/ \
  --exclude=secrets/ --exclude=nginx/ssl/
```

## 🔄 Updates and Upgrades

### Container Updates
```bash
# Pull latest images
docker compose -f docker-compose.secure.yml pull

# Restart with new images
docker compose -f docker-compose.secure.yml up -d
```

### Security Updates
```bash
# Scan for vulnerabilities
./security-scan.sh

# Update base images in Dockerfiles
# Rebuild custom images
docker compose -f docker-compose.secure.yml build --no-cache
```

## 🤝 Contributing

When contributing to the Docker infrastructure:

1. **Test thoroughly**: All changes must be tested in isolation
2. **Security first**: Consider security implications of all changes  
3. **Documentation**: Update this README for any configuration changes
4. **Backwards compatibility**: Ensure existing deployments continue to work

## 📞 Support

For Docker infrastructure issues:

1. **Check logs**: Review container and application logs
2. **Verify configuration**: Ensure all configuration files are correct
3. **Test connectivity**: Verify network and service connectivity
4. **Review documentation**: Check this README and Docker Compose docs

## 🔗 References

- [Docker Security Best Practices](https://docs.docker.com/engine/security/)
- [Docker Compose Reference](https://docs.docker.com/compose/compose-file/)
- [Nginx Security Guide](https://nginx.org/en/docs/http/securing_http_traffic.html)
- [PostgreSQL Security](https://www.postgresql.org/docs/current/runtime-config-connection.html#RUNTIME-CONFIG-CONNECTION-SECURITY)
- [Bitcoin Core Security](https://bitcoin.org/en/bitcoin-core/security-advisories)

---

**Universal Stamps Protocol Docker Infrastructure**  
*Secure, Scalable, Production-Ready*

Last Updated: August 14, 2025  
Version: 1.0.0