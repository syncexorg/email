import test from 'node:test';
import assert from 'node:assert/strict';
import { extractVerificationInfo } from './codeExtractor.js';

test('extracts Chinese verification code', () => {
  const res = extractVerificationInfo(
    '【测试平台】注册验证',
    '您好，您的注册验证码为：482910，请在 10 分钟内完成验证。'
  );
  assert.equal(res.code, '482910');
});

test('extracts English verification code and link', () => {
  const res = extractVerificationInfo(
    'Verify your email',
    'Your verification code is: 739104. Or click https://example.com/auth/verify?token=abc123 to continue.'
  );
  assert.equal(res.code, '739104');
  assert.equal(res.link, 'https://example.com/auth/verify?token=abc123');
});

test('extracts hyphenated code and prioritizes subject', () => {
  const res = extractVerificationInfo(
    '【服务】您的验证码 123-456',
    '如果您无法查看图片，请联系客服 2026。'
  );
  assert.equal(res.code, '123-456');
});

test('extracts alphanumeric code with prefix', () => {
  const res = extractVerificationInfo(
    'Login OTP',
    'Your security code is G-482910 for login.'
  );
  assert.equal(res.code, 'G-482910');
});

test('ignores plain numbers when email is not verification-related', () => {
  const res = extractVerificationInfo(
    'Weekly Newsletter 2026',
    'Welcome to issue 1024 of our developer digest.'
  );
  assert.equal(res.code, null);
});
