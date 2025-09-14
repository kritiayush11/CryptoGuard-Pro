export const testData = {
  encryption: {
    algorithms: ['AES-GCM', 'AES-EAX', 'ChaCha20-Poly1305', 'RSA'],
    keySizes: {
      AES: [128, 192, 256],
      RSA: [1024, 2048, 4096],
      ECC: [256, 384, 521],
    },
    testMessages: [
      'Simple test message',
      'Message with special characters: !@#$%^&*()',
      'Unicode test: 🔐🛡️🔑',
      'Long message: ' + 'x'.repeat(1000),
      'Empty string test',
      'Numbers and symbols: 123456789 !@#$%^&*()',
    ],
  },

  files: {
    testFiles: [
      { name: 'small.txt', size: 1024, content: 'Small file content' },
      { name: 'medium.txt', size: 1024 * 100, content: 'x'.repeat(1024 * 100) },
      { name: 'large.txt', size: 1024 * 1024, content: 'x'.repeat(1024 * 1024) },
    ],
  },

  network: {
    testHosts: ['google.com', 'github.com', 'stackoverflow.com'],
    invalidHosts: ['invalid-hostname-test.invalid', 'nonexistent.domain.test'],
  },

  users: {
    testUser: {
      name: 'Test User',
      email: 'test@example.com',
      preferences: {
        theme: 'dark',
        language: 'en',
      },
    },
  },
};

export const createTestFile = (name: string, content: string): File => {
  return new File([content], name, { type: 'text/plain' });
};

export const generateRandomString = (length: number): string => {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let result = '';
  for (let i = 0; i < length; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
};

export const waitForCondition = async (
  condition: () => Promise<boolean>,
  timeout: number = 10000,
  interval: number = 100
): Promise<void> => {
  const startTime = Date.now();

  while (Date.now() - startTime < timeout) {
    if (await condition()) {
      return;
    }
    await new Promise((resolve) => setTimeout(resolve, interval));
  }

  throw new Error(`Condition not met within ${timeout}ms`);
};
