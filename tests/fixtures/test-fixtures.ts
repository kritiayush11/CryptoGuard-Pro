import { test as base, expect } from '@playwright/test';
import { CryptoTestHelper } from '../helpers/crypto-helper';
import { NetworkTestHelper } from '../helpers/network-helper';
import { VisualTestHelper } from '../helpers/visual-helper';

// Extend basic test with custom fixtures
export const test = base.extend<{
  cryptoHelper: CryptoTestHelper;
  networkHelper: NetworkTestHelper;
  visualHelper: VisualTestHelper;
}>({
  cryptoHelper: async ({ page }, use) => {
    const helper = new CryptoTestHelper(page);
    await use(helper);
  },

  networkHelper: async ({ page }, use) => {
    const helper = new NetworkTestHelper(page);
    await use(helper);
  },

  visualHelper: async ({ page }, use) => {
    const helper = new VisualTestHelper(page);
    await use(helper);
  },
});

export { expect } from '@playwright/test';
