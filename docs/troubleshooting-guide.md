# CryptoGuard Pro Troubleshooting Guide

## Table of Contents

1. [Quick Diagnostics](#quick-diagnostics)
2. [Common Issues](#common-issues)
3. [Browser-Specific Issues](#browser-specific-issues)
4. [Performance Problems](#performance-problems)
5. [Security Issues](#security-issues)
6. [Accessibility Problems](#accessibility-problems)
7. [Network Connectivity](#network-connectivity)
8. [Error Code Reference](#error-code-reference)
9. [Advanced Troubleshooting](#advanced-troubleshooting)
10. [Getting Support](#getting-support)

## Quick Diagnostics

### System Health Check

Before diving into specific issues, run these quick checks:

#### 1. Browser Compatibility Check

```javascript
// Open browser console (F12) and run:
console.log('Browser:', navigator.userAgent);
console.log('WebCrypto API:', !!window.crypto?.subtle);
console.log('WebWorkers:', !!window.Worker);
console.log('WebSockets:', !!window.WebSocket);
console.log('Local Storage:', !!window.localStorage);
```

#### 2. Network Connectivity Test

- Visit: `http://localhost:3000/api/health`
- Expected response: `{"status": "healthy", "timestamp": "..."}`
- If fails: Check if backend server is running

#### 3. JavaScript Console Check

- Press `F12` to open developer tools
- Check Console tab for error messages
- Look for red error messages or warnings

#### 4. Storage Check

```javascript
// Check available storage
navigator.storage?.estimate().then((estimate) => {
  console.log('Storage used:', estimate.usage);
  console.log('Storage quota:', estimate.quota);
});
```

### Quick Fixes

Try these solutions for immediate relief:

1. **Refresh the page** (`Ctrl+F5` or `Cmd+Shift+R`)
2. **Clear browser cache** (Settings → Privacy → Clear browsing data)
3. **Disable browser extensions** temporarily
4. **Try incognito/private mode**
5. **Restart the browser**
6. **Check internet connection**

## Common Issues

### Encryption/Decryption Problems

#### Issue: "Encryption Failed" Error

**Symptoms:**

- Error message appears during encryption
- Operation stops unexpectedly
- No encrypted output generated

**Common Causes:**

1. Invalid input data format
2. Unsupported characters in text
3. File size exceeds limits
4. Insufficient browser memory
5. Key generation failure

**Solutions:**

1. **Check Input Data**

   ```javascript
   // Verify text encoding
   const text = 'your text here';
   const encoder = new TextEncoder();
   const bytes = encoder.encode(text);
   console.log('Encoded bytes:', bytes.length);
   ```

2. **Verify File Size**
   - Maximum file size: 100MB per file
   - For larger files, use streaming encryption
   - Check available system memory

3. **Test with Simple Data**
   - Try encrypting simple text like "hello world"
   - If successful, issue is with original data
   - Gradually increase complexity

4. **Check Browser Console**
   - Look for specific error messages
   - Note any memory warnings
   - Check for WebCrypto API errors

**Advanced Solutions:**

- Use different encryption algorithm
- Enable Web Workers for large operations
- Split large files into smaller chunks
- Clear browser storage to free memory

#### Issue: "Decryption Failed" Error

**Symptoms:**

- Cannot decrypt previously encrypted data
- "Invalid key" or "Authentication failed" messages
- Corrupted output or no output

**Common Causes:**

1. Wrong decryption key
2. Algorithm mismatch
3. Corrupted encrypted data
4. Key format issues
5. Missing initialization vector (IV)

**Solutions:**

1. **Verify Key Correctness**

   ```javascript
   // Check key format and length
   const key = 'your-key-here';
   console.log('Key length:', key.length);
   console.log('Key format:', typeof key);
   ```

2. **Algorithm Verification**
   - Ensure decryption algorithm matches encryption
   - Check key size compatibility
   - Verify mode of operation (GCM, EAX, etc.)

3. **Data Integrity Check**
   - Verify encrypted data wasn't modified
   - Check for copy/paste errors
   - Ensure complete data transfer

4. **Key Format Conversion**
   ```javascript
   // Convert between key formats if needed
   const base64Key = btoa(binaryKey);
   const hexKey = Array.from(binaryKey)
     .map((b) => b.toString(16).padStart(2, '0'))
     .join('');
   ```

### Key Management Issues

#### Issue: Keys Not Saving

**Symptoms:**

- Generated keys disappear after page refresh
- "Key not found" errors
- Empty key manager

**Common Causes:**

1. Browser storage disabled
2. Private/incognito mode
3. Storage quota exceeded
4. Browser security settings
5. Third-party cookie blocking

**Solutions:**

1. **Check Storage Availability**

   ```javascript
   // Test localStorage
   try {
     localStorage.setItem('test', 'value');
     localStorage.removeItem('test');
     console.log('localStorage: Available');
   } catch (e) {
     console.log('localStorage: Blocked', e);
   }
   ```

2. **Storage Quota Management**

   ```javascript
   // Check and clear storage
   navigator.storage.estimate().then((estimate) => {
     if (estimate.usage / estimate.quota > 0.9) {
       console.log('Storage nearly full, clearing cache...');
       // Clear old keys or cache
     }
   });
   ```

3. **Browser Settings Check**
   - Enable cookies and site data
   - Disable "Clear data on exit"
   - Allow storage for the site
   - Check privacy settings

#### Issue: Key Import Failures

**Symptoms:**

- "Invalid key format" errors
- Import process fails silently
- Corrupted key data

**Common Causes:**

1. Unsupported key format
2. Password-protected keys without password
3. Corrupted key files
4. Encoding issues
5. Key type mismatch

**Solutions:**

1. **Verify Key Format**

   ```javascript
   // Check if key is valid PEM
   const pemRegex = /-----BEGIN [A-Z ]+-----[\s\S]*-----END [A-Z ]+-----/;
   const isValidPEM = pemRegex.test(keyData);
   console.log('Valid PEM:', isValidPEM);
   ```

2. **Supported Formats**
   - PEM (Privacy-Enhanced Mail)
   - JWK (JSON Web Key)
   - PKCS#12 (.p12, .pfx files)
   - Raw binary data

3. **Password Handling**
   - Provide password for encrypted keys
   - Try empty password for unencrypted keys
   - Check password encoding (UTF-8)

4. **File Encoding Check**
   ```javascript
   // Check file encoding
   const reader = new FileReader();
   reader.onload = (e) => {
     const content = e.target.result;
     console.log('File content preview:', content.substring(0, 100));
   };
   reader.readAsText(keyFile, 'UTF-8');
   ```

### File Processing Issues

#### Issue: File Upload Failures

**Symptoms:**

- Files not uploading
- Upload progress stuck
- "File too large" errors

**Common Causes:**

1. File size exceeds limits
2. Unsupported file types
3. Network connectivity issues
4. Browser memory limitations
5. Server-side restrictions

**Solutions:**

1. **Check File Size Limits**
   - Maximum: 100MB per file
   - Total batch limit: 500MB
   - Use compression for large files

2. **File Type Validation**

   ```javascript
   // Check file type
   const file = document.getElementById('fileInput').files[0];
   console.log('File type:', file.type);
   console.log('File size:', file.size);
   console.log('File name:', file.name);
   ```

3. **Memory Management**
   - Close other browser tabs
   - Restart browser for large files
   - Use streaming for very large files

4. **Network Optimization**
   - Check internet connection speed
   - Try smaller files first
   - Use wired connection if possible

#### Issue: Batch Processing Failures

**Symptoms:**

- Some files process, others fail
- Inconsistent results
- Memory errors during batch operations

**Solutions:**

1. **Reduce Batch Size**
   - Process fewer files at once
   - Use sequential processing instead of parallel
   - Monitor system resources

2. **File Validation**

   ```javascript
   // Validate all files before processing
   const files = Array.from(fileInput.files);
   const validFiles = files.filter((file) => {
     return file.size <= 100 * 1024 * 1024; // 100MB limit
   });
   console.log(`${validFiles.length}/${files.length} files valid`);
   ```

3. **Error Recovery**
   - Enable automatic retry for failed files
   - Save progress between operations
   - Provide detailed error logs

## Browser-Specific Issues

### Google Chrome Issues

#### Issue: WebCrypto API Limitations

**Symptoms:**

- Certain algorithms not available
- Key generation failures
- Performance issues

**Solutions:**

1. Update Chrome to latest version
2. Enable experimental web features: `chrome://flags`
3. Check for corporate policy restrictions
4. Try Chrome Canary for latest features

#### Issue: Memory Limitations

**Solutions:**

1. Increase Chrome memory limit:
   ```bash
   # Launch Chrome with more memory
   chrome --max-old-space-size=8192
   ```
2. Enable hardware acceleration
3. Close unnecessary tabs
4. Use Chrome's task manager to monitor memory

### Firefox Issues

#### Issue: WebWorker Limitations

**Symptoms:**

- Slower performance
- UI freezing during operations
- Limited parallel processing

**Solutions:**

1. Enable WebWorkers in about:config
2. Increase worker limits:
   - `dom.workers.maxPerDomain`: 20
   - `dom.workers.enabled`: true
3. Update Firefox to latest version

#### Issue: Storage Limitations

**Solutions:**

1. Increase storage quota in about:config:
   - `dom.storage.default_quota`: 51200 (50MB)
2. Enable persistent storage
3. Clear Firefox cache regularly

### Safari Issues

#### Issue: Limited WebCrypto Support

**Symptoms:**

- Some algorithms unavailable
- Key import/export issues
- Performance limitations

**Solutions:**

1. Update Safari to latest version
2. Enable experimental features in Develop menu
3. Use alternative algorithms when available
4. Consider using Chrome/Firefox for full features

#### Issue: Voice Navigation Not Working

**Expected Behavior:**

- Voice navigation is not supported in Safari
- Use keyboard shortcuts instead
- Consider using Chrome or Edge for voice features

### Edge Issues

#### Issue: Legacy Edge Compatibility

**Symptoms:**

- Features not working in old Edge
- JavaScript errors
- Missing APIs

**Solutions:**

1. Update to Chromium-based Edge
2. Enable experimental features
3. Clear Edge cache and data
4. Reset Edge settings if needed

## Performance Problems

### Slow Encryption/Decryption

#### Symptoms:

- Operations take longer than expected
- UI becomes unresponsive
- Browser warnings about slow scripts

#### Diagnostic Steps:

1. **Performance Measurement**

   ```javascript
   // Measure operation time
   const startTime = performance.now();
   // ... encryption operation ...
   const endTime = performance.now();
   console.log(`Operation took ${endTime - startTime} milliseconds`);
   ```

2. **Resource Monitoring**
   ```javascript
   // Monitor memory usage
   if (performance.memory) {
     console.log('Used memory:', performance.memory.usedJSHeapSize);
     console.log('Total memory:', performance.memory.totalJSHeapSize);
     console.log('Memory limit:', performance.memory.jsHeapSizeLimit);
   }
   ```

#### Solutions:

1. **Enable Web Workers**
   - Automatically enabled for large operations
   - Prevents UI blocking
   - Allows parallel processing

2. **Algorithm Optimization**
   - Use ChaCha20-Poly1305 for better performance
   - Consider smaller key sizes for testing
   - Use streaming for large files

3. **System Optimization**
   - Close unnecessary applications
   - Use SSD storage
   - Ensure adequate RAM (8GB+ recommended)

4. **Browser Optimization**
   - Enable hardware acceleration
   - Clear browser cache
   - Disable unnecessary extensions

### High Memory Usage

#### Symptoms:

- Browser becomes slow or unresponsive
- "Out of memory" errors
- System performance degradation

#### Solutions:

1. **Memory Management**

   ```javascript
   // Force garbage collection (Chrome DevTools)
   if (window.gc) {
     window.gc();
   }

   // Clear large objects
   largeDataArray = null;
   ```

2. **Streaming Processing**
   - Process files in chunks
   - Use ReadableStream API
   - Implement backpressure handling

3. **Resource Cleanup**
   - Close unused WebWorkers
   - Clear cached data
   - Remove event listeners

### Network Performance Issues

#### Symptoms:

- Slow API responses
- Timeout errors
- Connection failures

#### Diagnostic Steps:

1. **Network Speed Test**

   ```javascript
   // Test API response time
   const startTime = Date.now();
   fetch('/api/health').then(() => {
     const responseTime = Date.now() - startTime;
     console.log(`API response time: ${responseTime}ms`);
   });
   ```

2. **Connection Quality**
   - Check ping times
   - Test with different networks
   - Monitor connection stability

#### Solutions:

1. **Connection Optimization**
   - Use wired connection when possible
   - Close bandwidth-heavy applications
   - Try different DNS servers

2. **Request Optimization**
   - Reduce request payload size
   - Implement request caching
   - Use compression

## Security Issues

### Certificate Validation Errors

#### Issue: SSL Certificate Warnings

**Symptoms:**

- "Certificate not trusted" warnings
- HTTPS connection failures
- Mixed content warnings

**Solutions:**

1. **Certificate Verification**

   ```javascript
   // Check certificate details
   fetch('https://example.com', {
     method: 'HEAD',
   })
     .then((response) => {
       console.log('Certificate valid:', response.ok);
     })
     .catch((error) => {
       console.log('Certificate error:', error);
     });
   ```

2. **Trust Store Updates**
   - Update browser to latest version
   - Check system date/time
   - Clear browser certificate cache

3. **Development Environment**
   - Use self-signed certificates for local development
   - Add certificates to browser trust store
   - Use localhost instead of IP addresses

### Authentication Issues

#### Issue: Session Timeouts

**Symptoms:**

- Frequent re-authentication requests
- "Session expired" messages
- Lost work due to timeouts

**Solutions:**

1. **Session Management**

   ```javascript
   // Check session status
   fetch('/api/auth/status')
     .then((response) => response.json())
     .then((data) => {
       console.log('Session valid:', data.valid);
       console.log('Expires at:', data.expiresAt);
     });
   ```

2. **Auto-renewal**
   - Enable automatic session renewal
   - Implement session warning notifications
   - Save work frequently

### Data Security Concerns

#### Issue: Key Exposure Risks

**Symptoms:**

- Keys visible in browser storage
- Unencrypted key exports
- Key logging concerns

**Solutions:**

1. **Secure Storage**

   ```javascript
   // Use non-extractable keys when possible
   const key = await crypto.subtle.generateKey(
     { name: 'AES-GCM', length: 256 },
     false, // non-extractable
     ['encrypt', 'decrypt']
   );
   ```

2. **Key Protection**
   - Use hardware security modules
   - Implement key wrapping
   - Enable secure deletion

3. **Audit Logging**
   - Monitor key access patterns
   - Log security events
   - Implement anomaly detection

## Accessibility Problems

### Screen Reader Issues

#### Issue: Content Not Being Read

**Symptoms:**

- Screen reader skips content
- Missing or incorrect announcements
- Navigation difficulties

**Solutions:**

1. **ARIA Labels Check**

   ```javascript
   // Check for missing ARIA labels
   const unlabeledElements = document.querySelectorAll(
     'button:not([aria-label]):not([aria-labelledby]), ' +
       'input:not([aria-label]):not([aria-labelledby]):not([id])'
   );
   console.log('Unlabeled elements:', unlabeledElements.length);
   ```

2. **Screen Reader Testing**
   - Test with NVDA (Windows)
   - Test with VoiceOver (macOS)
   - Verify reading order
   - Check landmark navigation

3. **Content Structure**
   - Use proper heading hierarchy
   - Implement skip links
   - Add landmark regions

### Keyboard Navigation Issues

#### Issue: Elements Not Focusable

**Symptoms:**

- Cannot reach elements with Tab key
- Focus indicators missing
- Keyboard traps

**Solutions:**

1. **Focus Management**

   ```javascript
   // Check focusable elements
   const focusableElements = document.querySelectorAll(
     'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
   );
   console.log('Focusable elements:', focusableElements.length);
   ```

2. **Tab Order Verification**
   - Test complete tab sequence
   - Ensure logical order
   - Fix keyboard traps

3. **Focus Indicators**
   - Ensure visible focus rings
   - Test in high contrast mode
   - Verify color contrast ratios

### Voice Navigation Problems

#### Issue: Commands Not Recognized

**Symptoms:**

- Voice commands ignored
- Low recognition accuracy
- No audio feedback

**Solutions:**

1. **Microphone Check**

   ```javascript
   // Test microphone access
   navigator.mediaDevices
     .getUserMedia({ audio: true })
     .then((stream) => {
       console.log('Microphone access granted');
       stream.getTracks().forEach((track) => track.stop());
     })
     .catch((error) => {
       console.log('Microphone access denied:', error);
     });
   ```

2. **Browser Compatibility**
   - Use Chrome or Edge for best support
   - Check Web Speech API availability
   - Update browser to latest version

3. **Environment Optimization**
   - Reduce background noise
   - Use external microphone
   - Speak clearly and at normal pace

## Network Connectivity

### API Connection Issues

#### Issue: Backend Server Unreachable

**Symptoms:**

- "Network Error" messages
- API calls timing out
- 500/502/503 HTTP errors

**Diagnostic Steps:**

1. **Server Status Check**

   ```bash
   # Check if backend is running
   curl -I http://localhost:8000/health

   # Check process status
   ps aux | grep python
   ```

2. **Port Availability**

   ```bash
   # Check if port is in use
   netstat -tlnp | grep :8000
   lsof -i :8000
   ```

3. **Firewall Check**

   ```bash
   # Check firewall rules (Linux)
   sudo ufw status

   # Check Windows firewall
   netsh advfirewall show allprofiles
   ```

#### Solutions:

1. **Start Backend Server**

   ```bash
   cd backend
   python main.py
   # or
   uvicorn main:app --reload --port 8000
   ```

2. **Configuration Check**
   - Verify API endpoint URLs
   - Check CORS settings
   - Validate environment variables

3. **Network Troubleshooting**
   - Try different network connection
   - Check proxy settings
   - Disable VPN temporarily

### WebSocket Connection Issues

#### Issue: Real-time Updates Not Working

**Symptoms:**

- Progress updates not showing
- Live data not refreshing
- WebSocket connection failures

**Solutions:**

1. **WebSocket Testing**

   ```javascript
   // Test WebSocket connection
   const ws = new WebSocket('ws://localhost:8000/ws');
   ws.onopen = () => console.log('WebSocket connected');
   ws.onerror = (error) => console.log('WebSocket error:', error);
   ws.onclose = (event) => console.log('WebSocket closed:', event.code);
   ```

2. **Connection Recovery**
   - Implement automatic reconnection
   - Handle connection state changes
   - Provide fallback polling

3. **Firewall Configuration**
   - Allow WebSocket connections
   - Check proxy WebSocket support
   - Verify port accessibility

## Error Code Reference

### Application Error Codes

#### CG001: Invalid Algorithm Parameter

**Description:** Selected algorithm or parameters are invalid
**Solutions:**

- Check algorithm spelling and case
- Verify parameter ranges
- Use supported algorithm list

#### CG002: Key Generation Failed

**Description:** Unable to generate cryptographic key
**Solutions:**

- Check system entropy
- Try different key parameters
- Restart browser if persistent

#### CG003: Network Operation Timeout

**Description:** Network request exceeded timeout limit
**Solutions:**

- Check internet connection
- Reduce request size
- Increase timeout settings

#### CG004: Storage Quota Exceeded

**Description:** Browser storage limit reached
**Solutions:**

- Clear browser storage
- Export and delete old keys
- Use external storage

#### CG005: Unsupported Browser Feature

**Description:** Required browser API not available
**Solutions:**

- Update browser version
- Try different browser
- Check feature compatibility

#### CG006: Authentication Failed

**Description:** User authentication or authorization failed
**Solutions:**

- Check credentials
- Verify session validity
- Re-authenticate if needed

#### CG007: Data Validation Error

**Description:** Input data failed validation
**Solutions:**

- Check data format
- Verify data integrity
- Use correct encoding

#### CG008: Resource Limit Exceeded

**Description:** Operation exceeded resource limits
**Solutions:**

- Reduce operation size
- Free system resources
- Use streaming processing

### HTTP Error Codes

#### 400 Bad Request

**Common Causes:**

- Invalid request format
- Missing required parameters
- Malformed JSON data

#### 401 Unauthorized

**Common Causes:**

- Missing authentication
- Invalid credentials
- Expired session

#### 403 Forbidden

**Common Causes:**

- Insufficient permissions
- Rate limit exceeded
- Blocked IP address

#### 404 Not Found

**Common Causes:**

- Invalid API endpoint
- Resource not found
- Incorrect URL

#### 429 Too Many Requests

**Common Causes:**

- Rate limit exceeded
- Too many concurrent requests
- API quota reached

#### 500 Internal Server Error

**Common Causes:**

- Server-side bug
- Database connection failure
- Configuration error

#### 502 Bad Gateway

**Common Causes:**

- Proxy server issues
- Backend server down
- Network connectivity problems

#### 503 Service Unavailable

**Common Causes:**

- Server maintenance
- Overloaded server
- Temporary outage

## Advanced Troubleshooting

### Browser Developer Tools

#### Console Debugging

1. **Enable Verbose Logging**

   ```javascript
   // Enable debug mode
   localStorage.setItem('debug', 'true');

   // Set log level
   localStorage.setItem('logLevel', 'debug');
   ```

2. **Network Monitoring**
   - Open Network tab in DevTools
   - Monitor API requests and responses
   - Check for failed requests
   - Analyze response times

3. **Performance Profiling**
   - Use Performance tab
   - Record during problematic operations
   - Identify bottlenecks
   - Analyze memory usage

#### Application Storage Inspection

1. **Local Storage**

   ```javascript
   // View all stored data
   for (let i = 0; i < localStorage.length; i++) {
     const key = localStorage.key(i);
     console.log(key, localStorage.getItem(key));
   }
   ```

2. **IndexedDB**
   - Use Application tab in DevTools
   - Inspect database structure
   - View stored keys and data
   - Clear corrupted data

### System-Level Debugging

#### Process Monitoring

1. **Browser Process**

   ```bash
   # Monitor browser resource usage
   top -p $(pgrep chrome)

   # Windows Task Manager
   tasklist | findstr chrome
   ```

2. **Backend Process**

   ```bash
   # Monitor Python process
   top -p $(pgrep python)

   # Check process details
   ps aux | grep python
   ```

#### Network Analysis

1. **Packet Capture**

   ```bash
   # Capture network traffic (Linux)
   sudo tcpdump -i any port 8000

   # Windows netstat
   netstat -an | findstr :8000
   ```

2. **DNS Resolution**
   ```bash
   # Test DNS resolution
   nslookup localhost
   dig localhost
   ```

### Log Analysis

#### Application Logs

1. **Frontend Logs**

   ```javascript
   // Export console logs
   const logs = [];
   const originalLog = console.log;
   console.log = function (...args) {
     logs.push(args);
     originalLog.apply(console, args);
   };

   // Export logs
   const exportLogs = () => {
     const blob = new Blob([JSON.stringify(logs, null, 2)], { type: 'application/json' });
     const url = URL.createObjectURL(blob);
     const a = document.createElement('a');
     a.href = url;
     a.download = 'frontend-logs.json';
     a.click();
   };
   ```

2. **Backend Logs**

   ```bash
   # View recent logs
   tail -f backend/logs/application.log

   # Search for errors
   grep -i error backend/logs/application.log
   ```

#### Log Patterns

Common patterns to look for:

- Memory allocation failures
- Network timeout errors
- Authentication failures
- Database connection issues
- Cryptographic operation errors

## Getting Support

### Before Contacting Support

1. **Gather Information**
   - Browser version and type
   - Operating system details
   - Error messages and codes
   - Steps to reproduce issue
   - Screenshots or screen recordings

2. **Try Basic Solutions**
   - Clear browser cache
   - Disable extensions
   - Try different browser
   - Check network connection

3. **Document the Issue**
   - When did it start?
   - What changed recently?
   - Does it happen consistently?
   - Are other users affected?

### Support Channels

#### Self-Service Options

1. **Documentation**
   - User guide
   - API documentation
   - Video tutorials
   - FAQ section

2. **Community Resources**
   - User forums
   - GitHub discussions
   - Stack Overflow tags
   - Community wiki

#### Direct Support

1. **Bug Reports**
   - GitHub Issues
   - Include reproduction steps
   - Provide system information
   - Attach relevant logs

2. **Feature Requests**
   - GitHub Discussions
   - Describe use case
   - Explain expected behavior
   - Consider implementation impact

3. **Security Issues**
   - Private security email
   - Encrypted communication
   - Responsible disclosure
   - Follow security policy

### Support Information Template

When contacting support, include:

```
**Issue Description:**
Brief description of the problem

**Environment:**
- Browser: Chrome 95.0.4638.69
- OS: Windows 10 Pro 21H2
- CryptoGuard Pro Version: 1.0.0
- Screen Resolution: 1920x1080

**Steps to Reproduce:**
1. Navigate to encryption playground
2. Select AES-256-GCM algorithm
3. Enter text "test data"
4. Click encrypt button
5. Error appears

**Expected Behavior:**
Text should be encrypted successfully

**Actual Behavior:**
Error message "CG002: Key Generation Failed"

**Additional Information:**
- Issue started after browser update
- Works in incognito mode
- Console shows WebCrypto API error

**Attempted Solutions:**
- Cleared browser cache
- Disabled extensions
- Tried different algorithm
```

### Response Time Expectations

- **Critical Issues**: 4-8 hours
- **High Priority**: 1-2 business days
- **Medium Priority**: 3-5 business days
- **Low Priority**: 1-2 weeks
- **Feature Requests**: 2-4 weeks

---

_This troubleshooting guide is regularly updated based on user feedback and common issues. For the latest version, check the documentation system._
