# Universal Stamps Protocol - Security Guide

## 🔐 Security Architecture Overview

The Universal Stamps Protocol implements a defense-in-depth security strategy across all layers of the infrastructure. This document outlines the security measures, best practices, and compliance requirements.

## 🛡️ Security Layers

### 1. Network Security

#### VPC Configuration
- **Private Subnets**: Application components run in private subnets with no direct internet access
- **Public Subnets**: Only load balancers and NAT gateways in public subnets
- **Network ACLs**: Stateless firewall rules at subnet level
- **Security Groups**: Stateful firewall rules at instance level

#### Network Segmentation
```
Internet Gateway
        │
    ┌───▼───┐
    │  ALB  │ (Public Subnet)
    └───┬───┘
        │
    ┌───▼───┐
    │  ECS  │ (Private Subnet)
    └───┬───┘
        │
┌───────┼───────┐
│       │       │
▼       ▼       ▼
RDS   Redis   Secrets
(Private Subnets)
```

#### Security Group Rules

**ALB Security Group:**
```hcl
ingress {
  from_port   = 80
  to_port     = 80
  protocol    = "tcp"
  cidr_blocks = ["0.0.0.0/0"]
}

ingress {
  from_port   = 443
  to_port     = 443
  protocol    = "tcp"
  cidr_blocks = ["0.0.0.0/0"]
}
```

**ECS Security Group:**
```hcl
ingress {
  from_port       = 0
  to_port         = 65535
  protocol        = "tcp"
  security_groups = [aws_security_group.alb.id]
}
```

### 2. Application Security

#### AWS WAF Protection
- **Rate Limiting**: 2000 requests per IP per 5 minutes
- **Common Attacks**: Protection against OWASP Top 10
- **SQL Injection**: Automatic detection and blocking
- **XSS Protection**: Content filtering and validation
- **Bad Bots**: Automated bot detection and blocking

#### HTTPS Everywhere
- **TLS 1.3**: Latest encryption standards
- **Perfect Forward Secrecy**: Ephemeral key exchange
- **HSTS**: HTTP Strict Transport Security headers
- **Certificate Pinning**: Prevents MITM attacks

#### API Security
```javascript
// Rate limiting middleware
app.use('/api', rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // limit each IP to 100 requests per windowMs
  message: 'Too many requests from this IP'
}));

// CORS configuration
app.use(cors({
  origin: process.env.ALLOWED_ORIGINS?.split(',') || ['https://universalstamps.com'],
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

// Security headers
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", "data:", "https:"],
      connectSrc: ["'self'"]
    }
  },
  hsts: {
    maxAge: 31536000,
    includeSubDomains: true,
    preload: true
  }
}));
```

### 3. Container Security

#### Image Security
- **Minimal Base Images**: Alpine Linux for smaller attack surface
- **Multi-stage Builds**: No development dependencies in production
- **Security Scanning**: Automated vulnerability scanning with Trivy
- **Image Signing**: Container image signing and verification

#### Runtime Security
```dockerfile
# Security hardening in Dockerfiles
RUN addgroup -g 1001 -S appgroup && \
    adduser -S appuser -u 1001 -G appgroup

USER appuser

# Read-only filesystem
RUN chmod -R a-w /app && \
    mkdir -p /tmp && \
    chown -R appuser:appgroup /tmp

VOLUME ["/tmp"]
```

#### Container Configuration
```yaml
# docker-compose.yml security settings
services:
  api:
    cap_drop:
      - ALL
    cap_add:
      - CHOWN
      - SETGID
      - SETUID
    security_opt:
      - no-new-privileges:true
    read_only: true
    tmpfs:
      - /tmp
    user: "1001:1001"
```

### 4. Data Security

#### Encryption at Rest
- **RDS**: AES-256 encryption for database
- **ElastiCache**: Encryption for Redis cache
- **S3**: Server-side encryption for object storage
- **EBS**: Encrypted volumes for container storage

#### Encryption in Transit
- **TLS 1.3**: All client communications
- **VPC Endpoints**: Encrypted AWS service communications
- **Redis AUTH**: Password-protected cache access
- **Database SSL**: Encrypted database connections

#### Secrets Management
```javascript
// Secure secret retrieval
const AWS = require('aws-sdk');
const secretsManager = new AWS.SecretsManager({ region: 'us-east-1' });

async function getSecret(secretId) {
  try {
    const data = await secretsManager.getSecretValue({ SecretId: secretId }).promise();
    return JSON.parse(data.SecretString);
  } catch (error) {
    console.error('Error retrieving secret:', error);
    throw new Error('Failed to retrieve secret');
  }
}
```

### 5. Identity and Access Management

#### IAM Roles and Policies
```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": [
        "secretsmanager:GetSecretValue"
      ],
      "Resource": [
        "arn:aws:secretsmanager:us-east-1:*:secret:usp-*"
      ]
    },
    {
      "Effect": "Allow",
      "Action": [
        "logs:CreateLogGroup",
        "logs:CreateLogStream",
        "logs:PutLogEvents"
      ],
      "Resource": "arn:aws:logs:us-east-1:*:log-group:/ecs/usp-*"
    }
  ]
}
```

#### Service Authentication
- **JWT Tokens**: Signed authentication tokens
- **API Keys**: Rate-limited API access
- **OAuth 2.0**: Third-party authentication support

## 🔍 Security Monitoring

### 1. CloudWatch Security Metrics

```javascript
// Custom security metrics
const cloudwatch = new AWS.CloudWatch();

// Track failed authentication attempts
await cloudwatch.putMetricData({
  Namespace: 'USP/Security',
  MetricData: [{
    MetricName: 'FailedAuthentication',
    Value: 1,
    Timestamp: new Date(),
    Dimensions: [
      { Name: 'Source', Value: req.ip },
      { Name: 'Endpoint', Value: req.path }
    ]
  }]
}).promise();
```

### 2. AWS GuardDuty
- **Threat Detection**: Machine learning-based anomaly detection
- **Malicious IP**: Known bad actor identification
- **Cryptocurrency Mining**: Unauthorized mining detection
- **Data Exfiltration**: Unusual data transfer patterns

### 3. AWS Config Rules
- **Compliance Monitoring**: Automated compliance checking
- **Configuration Changes**: Track security-related changes
- **Remediation**: Automatic fixing of non-compliant resources

### 4. CloudTrail Logging
```json
{
  "eventVersion": "1.08",
  "userIdentity": {
    "type": "AssumedRole",
    "principalId": "AIDACKCEVSQ6C2EXAMPLE",
    "arn": "arn:aws:sts::123456789012:assumed-role/USP-ECS-Role/task-id",
    "accountId": "123456789012"
  },
  "eventTime": "2024-01-01T12:00:00Z",
  "eventSource": "secretsmanager.amazonaws.com",
  "eventName": "GetSecretValue",
  "sourceIPAddress": "10.0.1.100",
  "resources": [{
    "ARN": "arn:aws:secretsmanager:us-east-1:123456789012:secret:usp-secrets-abc123",
    "accountId": "123456789012"
  }]
}
```

## 🚨 Incident Response

### 1. Security Incident Classification

**Critical (P1)**: Immediate response required
- Data breach or unauthorized access
- Service completely compromised
- Active attack in progress

**High (P2)**: Response within 1 hour
- Suspicious activity detected
- Security control failure
- Compliance violation

**Medium (P3)**: Response within 4 hours
- Security warnings
- Policy violations
- Configuration drift

### 2. Response Procedures

```bash
#!/bin/bash
# Security incident response script

# 1. Isolate affected resources
aws ec2 modify-security-group-rules --group-id sg-xxx --security-group-rules \
  GroupId=sg-xxx,SecurityGroupRuleId=sgr-xxx,Description="EMERGENCY ISOLATION"

# 2. Create forensic snapshots
aws ec2 create-snapshot --volume-id vol-xxx --description "Forensic snapshot $(date)"

# 3. Enable detailed logging
aws logs put-retention-policy --log-group-name /ecs/usp --retention-in-days 365

# 4. Notify security team
aws sns publish --topic-arn arn:aws:sns:us-east-1:xxx:security-alerts \
  --message "Security incident detected: $(date)"
```

### 3. Communication Plan
- **Internal**: Slack #security-incidents channel
- **External**: security@universalstamps.com
- **Escalation**: CTO and CISO notification
- **Public**: Status page updates if customer-facing

## 🔧 Security Best Practices

### 1. Development Security

#### Secure Coding Guidelines
```javascript
// Input validation
const Joi = require('joi');

const uploadSchema = Joi.object({
  filename: Joi.string().pattern(/^[a-zA-Z0-9._-]+$/).max(255).required(),
  size: Joi.number().integer().positive().max(10485760), // 10MB max
  type: Joi.string().valid('image/jpeg', 'image/png', 'image/gif').required()
});

// SQL injection prevention
const query = 'SELECT * FROM stamps WHERE id = ? AND user_id = ?';
const result = await db.query(query, [stampId, userId]);

// XSS prevention
const sanitizedInput = DOMPurify.sanitize(userInput, {
  ALLOWED_TAGS: ['b', 'i', 'em', 'strong'],
  ALLOWED_ATTR: []
});
```

#### Dependency Management
```bash
# Regular security audits
npm audit --audit-level=high
npm audit fix

# Automated dependency updates
npx ncu -u
npm update

# Vulnerability scanning
npx snyk test
npx snyk monitor
```

### 2. Infrastructure Security

#### Terraform Security
```bash
# Security scanning for Infrastructure as Code
tfsec .
checkov -f main.tf
terrascan scan -t aws

# State file security
terraform init \
  -backend-config="encrypt=true" \
  -backend-config="bucket=usp-terraform-state" \
  -backend-config="key=production/terraform.tfstate" \
  -backend-config="region=us-east-1"
```

#### Container Security
```bash
# Image vulnerability scanning
trivy image --severity HIGH,CRITICAL usp-api:latest
docker scan usp-api:latest

# Runtime security monitoring
falco --rules-file /etc/falco/falco_rules.yaml
```

### 3. Operational Security

#### Regular Security Tasks
- **Daily**: Review security alerts and logs
- **Weekly**: Vulnerability scanning and patching
- **Monthly**: Access review and cleanup
- **Quarterly**: Security architecture review

#### Security Metrics Dashboard
```javascript
// Security KPIs
const securityMetrics = {
  vulnerabilities: {
    critical: 0,
    high: 2,
    medium: 15,
    low: 45
  },
  incidents: {
    thisMonth: 1,
    resolved: 1,
    averageResolutionTime: '2.5 hours'
  },
  compliance: {
    configRules: '98%',
    patchLevel: '95%',
    accessReview: '100%'
  }
};
```

## 📋 Compliance and Auditing

### 1. Compliance Frameworks

#### SOC 2 Type II
- **Security**: Logical and physical access controls
- **Availability**: System availability and performance
- **Confidentiality**: Protection of confidential information
- **Processing Integrity**: System processing accuracy

#### GDPR Compliance
- **Data Protection**: Encryption and access controls
- **Right to be Forgotten**: Data deletion procedures
- **Data Breach Notification**: 72-hour notification requirement
- **Privacy by Design**: Security built into the system

### 2. Audit Trail
```sql
-- Audit log table structure
CREATE TABLE audit_log (
    id SERIAL PRIMARY KEY,
    user_id UUID,
    action VARCHAR(50) NOT NULL,
    resource_type VARCHAR(50),
    resource_id UUID,
    ip_address INET,
    user_agent TEXT,
    timestamp TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    details JSONB
);

-- Example audit entry
INSERT INTO audit_log (user_id, action, resource_type, resource_id, ip_address, details)
VALUES (
    'user-123',
    'STAMP_UPLOAD',
    'stamp',
    'stamp-456',
    '192.168.1.100',
    '{"filename": "artwork.png", "size": 1048576}'
);
```

## 🔄 Continuous Security

### 1. Security Pipeline Integration

```yaml
# .github/workflows/security.yml
name: Security Pipeline
on: [push, pull_request]

jobs:
  security-scan:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      
      - name: Run SAST
        uses: securecodewarrior/github-action-add-sarif@v1
        with:
          sarif-file: 'security-scan-results.sarif'
      
      - name: Run Dependency Check
        run: |
          npm audit --audit-level=high
          npx snyk test --severity-threshold=high
      
      - name: Container Security Scan
        run: |
          trivy image --format sarif --output container-scan.sarif $IMAGE_NAME
      
      - name: Infrastructure Security Scan
        run: |
          tfsec --format sarif --out terraform-scan.sarif infrastructure/terraform/
```

### 2. Automated Security Testing

```javascript
// Security test examples
describe('API Security', () => {
  it('should prevent SQL injection', async () => {
    const maliciousInput = "1'; DROP TABLE users; --";
    const response = await request(app)
      .get(`/api/stamps/${maliciousInput}`)
      .expect(400);
    
    expect(response.body.error).toContain('Invalid input');
  });

  it('should enforce rate limiting', async () => {
    const requests = Array.from({ length: 101 }, () => 
      request(app).get('/api/stamps')
    );
    
    const responses = await Promise.all(requests);
    const rateLimitedResponses = responses.filter(r => r.status === 429);
    
    expect(rateLimitedResponses.length).toBeGreaterThan(0);
  });

  it('should validate file uploads', async () => {
    const response = await request(app)
      .post('/api/stamps/upload')
      .attach('file', Buffer.from('malicious script'), 'script.js')
      .expect(400);
    
    expect(response.body.error).toContain('Invalid file type');
  });
});
```

## 📞 Security Contacts

### Internal Team
- **Security Team**: security@universalstamps.com
- **DevOps Team**: devops@universalstamps.com
- **On-call Engineer**: +1-XXX-XXX-XXXX

### External Contacts
- **AWS Support**: Premium support plan
- **Security Vendor**: security-vendor@company.com
- **Legal**: legal@universalstamps.com

### Reporting Vulnerabilities
- **Bug Bounty**: security-bounty@universalstamps.com
- **Responsible Disclosure**: 90-day disclosure policy
- **PGP Key**: Available at https://universalstamps.com/.well-known/pgp-key

---

*This security guide is reviewed and updated quarterly by the security team.*