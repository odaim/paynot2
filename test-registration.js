const http = require('http');

const testData = {
  name: "New Test User",
  email: `newtest${Date.now()}@example.com`,
  password: "test123",
  currency: "JOD",
  language: "ar"
};

const postData = JSON.stringify(testData);

const options = {
  hostname: 'localhost',
  port: 5001,
  path: '/register',
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Content-Length': Buffer.byteLength(postData)
  }
};

const req = http.request(options, (res) => {
  console.log(`Status: ${res.statusCode}`);
  console.log(`Headers: ${JSON.stringify(res.headers)}`);

  let data = '';
  res.on('data', (chunk) => {
    data += chunk;
  });

  res.on('end', () => {
    console.log('Response body:', data);
  });
});

req.on('error', (e) => {
  console.error(`Problem with request: ${e.message}`);
});

req.write(postData);
req.end();