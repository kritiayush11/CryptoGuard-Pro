// Simple test to verify SSL certificate validation integration
const https = require('https');

async function testCertificateValidation() {
  console.log('Testing SSL certificate validation integration...');

  // Test the backend API endpoint
  const testData = {
    hostname: 'google.com',
    port: 443,
    timeout: 10,
  };

  const postData = JSON.stringify(testData);

  const options = {
    hostname: 'localhost',
    port: 8000,
    path: '/api/network/certificate/validate-simple',
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Content-Length': Buffer.byteLength(postData),
    },
    // Ignore self-signed certificate errors for local testing
    rejectUnauthorized: false,
  };

  return new Promise((resolve, reject) => {
    const req = https.request(options, (res) => {
      let data = '';

      res.on('data', (chunk) => {
        data += chunk;
      });

      res.on('end', () => {
        try {
          const result = JSON.parse(data);
          console.log('✅ Certificate validation successful!');
          console.log(`Subject: ${result.subject}`);
          console.log(`Valid: ${result.is_valid}`);
          console.log(`Expires: ${result.not_after}`);
          resolve(result);
        } catch (error) {
          console.log('❌ Failed to parse response:', data);
          reject(error);
        }
      });
    });

    req.on('error', (error) => {
      console.log('❌ Request failed:', error.message);
      console.log('Make sure the backend server is running on port 8000');
      reject(error);
    });

    req.write(postData);
    req.end();
  });
}

// Run the test
testCertificateValidation()
  .then(() => {
    console.log('\n🎉 SSL certificate integration test completed successfully!');
    process.exit(0);
  })
  .catch((error) => {
    console.log('\n💥 SSL certificate integration test failed:', error.message);
    process.exit(1);
  });
