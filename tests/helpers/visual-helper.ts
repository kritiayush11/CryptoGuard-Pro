import { Page, expect } from '@playwright/test';
import pixelmatch from 'pixelmatch';
import { PNG } from 'pngjs';
import fs from 'fs';
import path from 'path';

export class VisualTestHelper {
  constructor(private page: Page) {}

  async takeScreenshot(name: string, options?: { fullPage?: boolean }) {
    const screenshotPath = path.join('test-results', 'screenshots', `${name}.png`);
    await this.page.screenshot({
      path: screenshotPath,
      fullPage: options?.fullPage || false,
    });
    return screenshotPath;
  }

  async compareScreenshot(name: string, threshold = 0.2) {
    const actualPath = await this.takeScreenshot(`${name}-actual`);
    const expectedPath = path.join('tests', 'visual', 'expected', `${name}.png`);

    if (!fs.existsSync(expectedPath)) {
      // First run - save as expected
      fs.copyFileSync(actualPath, expectedPath);
      return { match: true, diff: 0 };
    }

    const actual = PNG.sync.read(fs.readFileSync(actualPath));
    const expected = PNG.sync.read(fs.readFileSync(expectedPath));

    const { width, height } = actual;
    const diff = new PNG({ width, height });

    const numDiffPixels = pixelmatch(actual.data, expected.data, diff.data, width, height, {
      threshold,
    });

    const diffPath = path.join('test-results', 'screenshots', `${name}-diff.png`);
    fs.writeFileSync(diffPath, PNG.sync.write(diff));

    const diffPercentage = numDiffPixels / (width * height);

    return {
      match: diffPercentage <= threshold,
      diff: diffPercentage,
      diffPath,
    };
  }

  async waitForAnimation() {
    await this.page.waitForTimeout(1000); // Wait for animations to complete
  }

  async hideElements(selectors: string[]) {
    for (const selector of selectors) {
      await this.page.addStyleTag({
        content: `${selector} { visibility: hidden !important; }`,
      });
    }
  }
}
