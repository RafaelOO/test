// Simple API test script
const http = require('http');

// Start server in test mode
process.env.DISABLE_SERVER_START = 'false';
process.env.PORT = '3005';
process.env.NODE_ENV = 'test';

const app = require('./dist/index.js').default;

const server = app.listen(3005, () => {
  console.log('Test server started on port 3005');
  
  // Test API endpoints
  setTimeout(() => {
    // Test health endpoint
    http.get('http://localhost:3005/api/health', (res) => {
      console.log('Health endpoint status:', res.statusCode);
    });
    
    // Test status endpoint  
    http.get('http://localhost:3005/api/status/', (res) => {
      console.log('Status endpoint status:', res.statusCode);
    });
    
    // Test main API endpoint
    http.get('http://localhost:3005/api/', (res) => {
      console.log('Main API endpoint status:', res.statusCode);
      
      // Close server
      setTimeout(() => {
        server.close();
        console.log('Test completed successfully');
        process.exit(0);
      }, 1000);
    });
  }, 1000);
});