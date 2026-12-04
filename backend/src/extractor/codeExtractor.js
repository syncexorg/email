const KEYWORD_REGEX =
  /(?:验证码|校验码|动态码|安全码|确认码|激活码|code|otp|verify|verification|passcode|pin)/i;

const CODE_PATTERNS = [
  // 中文关键词后紧跟带横杠或普通 4-8 位含数字验证码（如 123-456、G-482910、A9B2C4）
  /(?:验证码|校验码|动态码|安全码|确认码|激活码)[是为：: \t]*((?=[A-Z0-9-]*\d)(?:[A-Z0-9]{1,4}-[A-Z0-9]{3,6}|[A-Z0-9]{4,8}))/i,
  // 英文关键词后紧跟带横杠或普通 4-8 位含数字验证码
  /(?:verification[ \t]*code|security[ \t]*code|otp|passcode|pin|code)(?:[ \t]+is|[ \t]*[:=]|[ \t]+)[ \t]*((?=[A-Z0-9-]*\d)(?:[A-Z0-9]{1,4}-[A-Z0-9]{3,6}|[A-Z0-9]{4,8}))/i,
  // 独立成行的 6 位数字或 3-3 分隔数字
  /(?:^|\n)[ \t]*(\d{3}-\d{3}|\d{6})[ \t]*(?:\n|$)/,
  // 宽泛数字规则（仅在上下文包含验证关键词时启用）
  /\b(\d{4,8})\b/,
];

const LINK_PATTERNS = [
  /https?:\/\/[^\s"'<>()]+(?:verify|confirm|activate|auth|token|magic|callback)[^\s"'<>()]*/i,
];

function stripHtml(html) {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function matchCodeInText(text) {
  if (!text) return null;
  const hasKeyword = KEYWORD_REGEX.test(text);

  for (let i = 0; i < CODE_PATTERNS.length; i++) {
    if (i === CODE_PATTERNS.length - 1 && !hasKeyword) {
      continue;
    }
    const match = text.match(CODE_PATTERNS[i]);
    if (match?.[1]) {
      return match[1];
    }
  }
  return null;
}

export function extractVerificationInfo(subject, textBody, htmlBody = '') {
  const plain = textBody.trim() || stripHtml(htmlBody);

  // 优先从主题中提取（部分平台正文是图片，但主题直接带验证码），再回退到主题+正文
  const code =
    matchCodeInText(subject) || matchCodeInText(`${subject}\n${plain}`);

  let link = null;
  const linkSource = `${plain}\n${htmlBody}`;
  for (const pattern of LINK_PATTERNS) {
    const match = linkSource.match(pattern);
    if (match?.[0]) {
      link = match[0].replace(/[.,;!?]+$/, '');
      break;
    }
  }

  return { code, link };
}
