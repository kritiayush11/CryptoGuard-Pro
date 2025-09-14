/**
 * Simple test to verify Jest setup
 */

describe('Simple Test', () => {
  it('should pass', () => {
    expect(1 + 1).toBe(2);
  });

  it('should import zod', () => {
    const { z } = require('zod');
    const schema = z.string();
    expect(schema.parse('hello')).toBe('hello');
  });
});
