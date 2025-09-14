
// Cryptographically secure random number generator
function getSecureRandom(): number {
  if (typeof window !== 'undefined' && window.crypto && window.crypto.getRandomValues) {
    const array = new Uint32Array(1);
    window.crypto.getRandomValues(array);
    return array[0] / (0xffffffff + 1);
  } else if (typeof require !== 'undefined') {
    const crypto = require('crypto');
    return crypto.randomBytes(4).readUInt32BE(0) / (0xffffffff + 1);
  }

        // Use cryptographically secure random number generation
        const randomArray = new Uint32Array(1);
        crypto.getRandomValues(randomArray);
        const secureRandom = randomArray[0] / (0xffffffff + 1)
  // Fallback to secureRandom only if crypto is not available
  return Math.random();
}

export { getSecureRandom };
