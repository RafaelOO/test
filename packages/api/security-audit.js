#!/usr/bin/env node

/**
 * Universal Stamps Protocol - Security Audit Script
 * Comprehensive security validation and testing
 */

const { validateRedisSecurity, getSecurityStatus } = require('./dist/config/redis-security');
const { validateRedisConfig, getRedisConfig } = require('./dist/config/redis');

console.log('🔍 Universal Stamps Protocol - Security Audit');
console.log('===============================================\n');

// Test different environment configurations
const environments = ['development', 'staging', 'production'];
const testConfigs = [
  {
    name: 'Secure Production Config',
    config: {
      host: 'prod-cache.amazonaws.com',
      port: 6380,
      password: 'secure-password-with-16-chars-and-symbols!',
      tls: {},
      connectTimeout: 10000,
      maxRetriesPerRequest: 3
    },
    env: 'production'
  },
  {
    name: 'Insecure Production Config',
    config: {
      host: 'prod-cache.amazonaws.com',
      port: 6379,
      password: 'weak',
      tls: undefined,
      connectTimeout: undefined,
      maxRetriesPerRequest: undefined
    },
    env: 'production'
  },
  {
    name: 'Development Config',
    config: {
      host: 'localhost',
      port: 6379,
      password: undefined,
      tls: undefined,
      connectTimeout: 5000,
      maxRetriesPerRequest: 3
    },
    env: 'development'
  },
  {
    name: 'Remote Without Auth',
    config: {
      host: 'remote-redis.com',
      port: 6379,
      password: undefined,
      tls: undefined
    },
    env: 'staging'
  }
];

let totalTests = 0;
let passedTests = 0;
let warnings = 0;
let criticalIssues = 0;

console.log('🛡️  Security Validation Tests\n');

testConfigs.forEach(({ name, config, env }) => {
  console.log(`\n📋 Testing: ${name} (${env})`);
  console.log('─'.repeat(50));
  
  // Set environment
  const originalEnv = process.env.NODE_ENV;
  process.env.NODE_ENV = env;
  
  try {
    const result = validateRedisSecurity(config);
    totalTests++;
    
    console.log(`✅ Security Score: ${result.score}/100`);
    console.log(`🔍 Valid: ${result.valid}`);
    console.log(`⚠️  Issues: ${result.issues.length}`);
    console.log(`💡 Warnings: ${result.warnings.length}`);
    
    // Analyze results
    if (result.valid && result.score >= 80) {
      console.log('✅ PASS: Security validation passed');
      passedTests++;
    } else if (result.score >= 60) {
      console.log('⚠️  WARN: Security issues detected but acceptable');
      passedTests++;
      warnings++;
    } else {
      console.log('❌ FAIL: Critical security issues detected');
      criticalIssues++;
    }
    
    // Show critical and high severity issues
    const criticalAndHigh = result.issues.filter(i => 
      i.severity === 'critical' || i.severity === 'high'
    );
    
    if (criticalAndHigh.length > 0) {
      console.log('\n🚨 Critical/High Issues:');
      criticalAndHigh.forEach(issue => {
        console.log(`   ${issue.severity.toUpperCase()}: ${issue.message}`);
        console.log(`   Recommendation: ${issue.recommendation}`);
      });
    }
    
    // Show warnings
    if (result.warnings.length > 0) {
      console.log('\n⚠️  Security Warnings:');
      result.warnings.forEach(warning => {
        console.log(`   - ${warning.message}`);
      });
    }
    
  } catch (error) {
    console.log(`❌ ERROR: ${error.message}`);
    totalTests++;
  } finally {
    // Restore environment
    process.env.NODE_ENV = originalEnv;
  }
});

console.log('\n' + '='.repeat(60));
console.log('📊 Security Audit Summary');
console.log('='.repeat(60));

console.log(`📈 Total Tests: ${totalTests}`);
console.log(`✅ Passed: ${passedTests}`);
console.log(`⚠️  Warnings: ${warnings}`);
console.log(`❌ Critical Issues: ${criticalIssues}`);
console.log(`🎯 Success Rate: ${Math.round((passedTests / totalTests) * 100)}%`);

// Environment-specific tests
console.log('\n🌍 Environment Configuration Tests\n');

environments.forEach(env => {
  console.log(`\n📋 Testing ${env.toUpperCase()} environment`);
  console.log('─'.repeat(30));
  
  const originalEnv = process.env.NODE_ENV;
  process.env.NODE_ENV = env;
  
  try {
    const config = getRedisConfig();
    const validation = validateRedisConfig();
    const securityValidation = validateRedisSecurity(config);
    
    console.log(`🔧 Mode: ${validation.mode}`);
    console.log(`🛡️  Security Score: ${securityValidation.score}/100`);
    console.log(`✅ Config Valid: ${validation.isValid}`);
    console.log(`⚠️  Config Errors: ${validation.errors.length}`);
    console.log(`💡 Config Warnings: ${validation.warnings.length}`);
    
    if (env === 'production') {
      // Production-specific checks
      const prodIssues = securityValidation.issues.filter(i => 
        i.severity === 'critical' || i.severity === 'high'
      );
      
      if (prodIssues.length === 0) {
        console.log('✅ Production security requirements met');
      } else {
        console.log('❌ Production security requirements NOT met');
        console.log('🚨 Production issues found:');
        prodIssues.forEach(issue => {
          console.log(`   - ${issue.message}`);
        });
      }
    }
    
  } catch (error) {
    console.log(`❌ ERROR: ${error.message}`);
  } finally {
    process.env.NODE_ENV = originalEnv;
  }
});

// Best practices check
console.log('\n🏆 Security Best Practices Checklist\n');

const bestPractices = [
  {
    check: 'TLS enabled for production',
    test: () => {
      process.env.NODE_ENV = 'production';
      const config = { host: 'prod.com', tls: {} };
      const result = validateRedisSecurity(config);
      return !result.issues.some(i => i.code === 'TLS_REQUIRED');
    }
  },
  {
    check: 'Strong password validation',
    test: () => {
      const config = { host: 'remote.com', password: 'strong-password-16-chars' };
      const result = validateRedisSecurity(config);
      return !result.issues.some(i => i.code === 'WEAK_PASSWORD');
    }
  },
  {
    check: 'Connection timeout configured',
    test: () => {
      const config = { host: 'localhost', connectTimeout: 5000 };
      const result = validateRedisSecurity(config);
      return !result.issues.some(i => i.code === 'NO_CONNECT_TIMEOUT');
    }
  },
  {
    check: 'Reasonable retry limits',
    test: () => {
      const config = { host: 'localhost', maxRetriesPerRequest: 3 };
      const result = validateRedisSecurity(config);
      return !result.issues.some(i => i.code === 'EXCESSIVE_RETRIES');
    }
  }
];

let practicesPassed = 0;

bestPractices.forEach(practice => {
  try {
    const passed = practice.test();
    if (passed) {
      console.log(`✅ ${practice.check}`);
      practicesPassed++;
    } else {
      console.log(`❌ ${practice.check}`);
    }
  } catch (error) {
    console.log(`⚠️  ${practice.check} - Error: ${error.message}`);
  }
});

console.log(`\n📊 Best Practices Score: ${practicesPassed}/${bestPractices.length} (${Math.round((practicesPassed / bestPractices.length) * 100)}%)`);

// Final recommendations
console.log('\n💡 Security Recommendations\n');

const recommendations = [
  'Use TLS encryption for all production Redis connections',
  'Implement strong passwords (16+ characters) for remote connections',
  'Configure appropriate connection timeouts to prevent hanging connections',
  'Limit retry attempts to prevent resource exhaustion',
  'Use non-standard ports in production environments',
  'Implement proper monitoring and alerting for security events',
  'Regularly rotate authentication tokens and passwords',
  'Use AWS Secrets Manager for production credentials',
  'Enable comprehensive logging for security audits',
  'Implement IP-based rate limiting for suspicious activity'
];

recommendations.forEach((rec, index) => {
  console.log(`${index + 1}. ${rec}`);
});

console.log('\n🎯 Audit Complete');

// Exit with appropriate code
const overallSuccess = (passedTests / totalTests) >= 0.8 && criticalIssues === 0;
process.exit(overallSuccess ? 0 : 1);