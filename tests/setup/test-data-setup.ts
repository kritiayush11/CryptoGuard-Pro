import fs from 'fs';
import path from 'path';

export class TestDataSetup {
  private testDataDir: string;

  constructor() {
    this.testDataDir = path.join(__dirname, '../data');
    this.ensureDirectoryExists(this.testDataDir);
  }

  private ensureDirectoryExists(dir: string) {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }

  createTestFiles() {
    const files = [
      {
        name: 'small-text.txt',
        content: 'This is a small test file for encryption testing.',
      },
      {
        name: 'medium-text.txt',
        content: 'Lorem ipsum dolor sit amet, consectetur adipiscing elit. '.repeat(100),
      },
      {
        name: 'large-text.txt',
        content: 'Large file content for performance testing. '.repeat(10000),
      },
      {
        name: 'binary-test.bin',
        content: Buffer.from([0x00, 0x01, 0x02, 0x03, 0xff, 0xfe, 0xfd, 0xfc]),
      },
      {
        name: 'unicode-test.txt',
        content: 'Unicode test: 🔐🛡️🔑 Encryption symbols and émojis with àccénts',
      },
      {
        name: 'empty-file.txt',
        content: '',
      },
    ];

    files.forEach((file) => {
      const filePath = path.join(this.testDataDir, file.name);
      if (Buffer.isBuffer(file.content)) {
        fs.writeFileSync(filePath, file.content);
      } else {
        fs.writeFileSync(filePath, file.content, 'utf8');
      }
    });

    console.log(`✅ Created ${files.length} test files in ${this.testDataDir}`);
  }

  createTestKeys() {
    const keys = {
      'test-rsa-2048.pem': `-----BEGIN PRIVATE KEY-----
MIIEvQIBADANBgkqhkiG9w0BAQEFAASCBKcwggSjAgEAAoIBAQC7VJTUt9Us8cKB
wQNfFmuPiKuSRSKhisuZjI0TXeRpMoVibcoHma/RxTXhjpHblcHI6ZLGZRCDLD8k
GjwxbFuIkBwNJuJfiAIvNiTjyqJQHgL0qcWsAgMBAAECggEBALc2lQQqLiiHqHts
GObzYShYaGz4fEvwkGYoQHSINrk0DM4EVwmQPXwDQ0c7EuFiUFoI5UvHiTXhRH/V
AAOCAQEA3VoTBIlLtipSKP1Y/Aw==
-----END PRIVATE KEY-----`,

      'test-ecc-256.pem': `-----BEGIN PRIVATE KEY-----
MIGHAgEAMBMGByqGSM49AgEGCCqGSM49AwEHBG0wawIBAQQg7S96vGSBUEtJf/Uw
MvRvnYe48ltUnOO9Cqx8mBgDrTOhRANCAATYGNvx8obNLEPWowjINXukI1seiVqI
9FLVGAHXVqI1qQFBKTAjlVdNtlI2akjgGd6LDSqW2jdVBXrAYXGDHw==
-----END PRIVATE KEY-----`,
    };

    Object.entries(keys).forEach(([filename, content]) => {
      const filePath = path.join(this.testDataDir, filename);
      fs.writeFileSync(filePath, content);
    });

    console.log(`✅ Created ${Object.keys(keys).length} test key files`);
  }

  createTestCertificates() {
    const certificates = {
      'test-cert.pem': `-----BEGIN CERTIFICATE-----
MIIDXTCCAkWgAwIBAgIJAKoK/heBjcOuMA0GCSqGSIb3DQEBBQUAMEUxCzAJBgNV
BAYTAkFVMRMwEQYDVQQIDApTb21lLVN0YXRlMSEwHwYDVQQKDBhJbnRlcm5ldCBX
aWRnaXRzIFB0eSBMdGQwHhcNMTIwOTEyMjE1MjAyWhcNMTUwOTEyMjE1MjAyWjBF
MQswCQYDVQQGEwJBVTETMBEGA1UECAwKU29tZS1TdGF0ZTEhMB8GA1UECgwYSW50
ZXJuZXQgV2lkZ2l0cyBQdHkgTHRkMIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIB
CgKCAQEAwUdO3fxEzEtcnI7ZKZL412XvZOVJMy/4hm4q4GLSBwrMrz7zuUXrmjyy
OXdxeQe7/VJBBae/5aHiJ7cI0kuoKDiIzAzYAOp+ZZfIYn/KOhkNdcNUAqJU4L/I
2aKKC+XqSttLkA+BHdLLUOlUAOjqHdHduS1yqz3S/Gt2Q5cRzU/bimu6OKb0TMiZ
oTm8Zy2ARrE1qkIL+xJDgGbTxhRn2X+F8TllyPAXyEfhfm0CAwEAAaNQME4wHQYD
VR0OBBYEFJvKs8RfJaXTH08W+SGvzQyKn0H8MB8GA1UdIwQYMBaAFJvKs8RfJaXT
H08W+SGvzQyKn0H8MAwGA1UdEwQFMAMBAf8wDQYJKoZIhvcNAQEFBQADggEBABpz
duFc5mqfZb8OD4L26v1v6llLAw9QC7x5ViO6g3gSeLp6gHmj4rBzLiuGRiV+0A==
-----END CERTIFICATE-----`,
    };

    Object.entries(certificates).forEach(([filename, content]) => {
      const filePath = path.join(this.testDataDir, filename);
      fs.writeFileSync(filePath, content);
    });

    console.log(`✅ Created ${Object.keys(certificates).length} test certificate files`);
  }

  cleanup() {
    if (fs.existsSync(this.testDataDir)) {
      fs.rmSync(this.testDataDir, { recursive: true, force: true });
      console.log(`🧹 Cleaned up test data directory: ${this.testDataDir}`);
    }
  }

  setup() {
    console.log('🔧 Setting up test data...');
    this.createTestFiles();
    this.createTestKeys();
    this.createTestCertificates();
    console.log('✅ Test data setup complete');
  }
}

// Run setup if called directly
if (require.main === module) {
  const setup = new TestDataSetup();

  const command = process.argv[2];
  if (command === 'cleanup') {
    setup.cleanup();
  } else {
    setup.setup();
  }
}
