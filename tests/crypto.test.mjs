import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {aesEcbDecrypt, aesCbcDecrypt} from '../vendor/rc-crypto.js';

test('AES-128-ECB descifra igual que Node', () => {
  for (let t = 0; t < 20; t++) {
    const key = crypto.randomBytes(16), pt = crypto.randomBytes(16 * (1 + (t % 4)));
    const c = crypto.createCipheriv('aes-128-ecb', key, null); c.setAutoPadding(false);
    const ct = Buffer.concat([c.update(pt), c.final()]);
    assert.deepEqual(Buffer.from(aesEcbDecrypt(key, ct)), pt);
  }
});
test('AES-128-CBC (IV cero) descifra igual que Node', () => {
  for (let t = 0; t < 20; t++) {
    const key = crypto.randomBytes(16), iv = crypto.randomBytes(16), pt = crypto.randomBytes(16 * (2 + (t % 3)));
    const c = crypto.createCipheriv('aes-128-cbc', key, iv); c.setAutoPadding(false);
    const ct = Buffer.concat([c.update(pt), c.final()]);
    assert.deepEqual(Buffer.from(aesCbcDecrypt(key, ct, iv)), pt);
  }
});
