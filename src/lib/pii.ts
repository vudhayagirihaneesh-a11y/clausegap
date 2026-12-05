const EXPLICIT_URL_REGEX =
  /\bhttps?:\/\/[^\s<>"'`]+|\bwww\.[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+(?:\/[^\s<>"'`]*)?/gi;

const EMAIL_REGEX =
  /(?:mailto:)?[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+/gi;

const BARE_DOMAIN_URL_REGEX =
  /(?<![@.\w/])(?:[a-zA-Z0-9-]+\.)+(?:com|org|net|io|co|ai|app|dev|edu|gov|info|me|us|uk|ca|de|fr|in|au|ly|gg|xyz|tech|design|studio|agency|shop|store|site|online)(?:\.[a-zA-Z]{2})?(?:\/[^\s<>"'`]*)?(?![\w@])/gi;

const PHONE_CANDIDATE_REGEX =
  /(?<![\w$€£₹¥])(?:\+\d{1,3}[ \t.-]?)?(?:\(\d{2,4}\)[ \t.-]?|\d{2,5}[ \t.-])\d{2,5}(?:[ \t.-]\d{2,5}){0,3}(?![\w])|(?<![\w$€£₹¥]|\d[.,])\d{10,12}(?![\w]|[.,]\d)/g;

const TRAILING_URL_PUNCTUATION = /[.,;:!?'")\]>}]+$/;
const DATE_PATTERN = /^(?:\d{4}[-.]\d{2}[-.]\d{2}|\d{2}[-.]\d{2}[-.]\d{4})$/;
const IPV4_PATTERN = /^\d{1,3}(?:\.\d{1,3}){3}$/;
const ROUND_RANGE_PATTERN = /^\d*00[ \t-]+\d*00$/;

function maskUrlWithTrailingPunctuation(match: string): string {
  const trailingMatch = match.match(TRAILING_URL_PUNCTUATION);
  const trailing = trailingMatch ? trailingMatch[0] : "";
  return `[URL]${trailing}`;
}

function isLikelyPhoneNumber(candidate: string): boolean {
  if (DATE_PATTERN.test(candidate) || IPV4_PATTERN.test(candidate)) {
    return false;
  }

  const hasIntlPrefix = candidate.startsWith("+");
  const hasAreaParens = /\(\d{2,4}\)/.test(candidate);

  if (!hasIntlPrefix && !hasAreaParens && ROUND_RANGE_PATTERN.test(candidate)) {
    return false;
  }

  const digitsOnly = candidate.replace(/\D/g, "");
  const minDigits = hasIntlPrefix || hasAreaParens ? 7 : 10;

  return digitsOnly.length >= minDigits && digitsOnly.length <= 15;
}

/**
 * Deterministically masks emails (`[EMAIL]`), phone numbers (`[PHONE]`),
 * and URLs (`[URL]`) in client text before optional server/LLM processing.
 */
export function maskClientPii(text: string): string {
  if (!text) {
    return text;
  }

  let masked = text.replace(EXPLICIT_URL_REGEX, maskUrlWithTrailingPunctuation);
  masked = masked.replace(EMAIL_REGEX, "[EMAIL]");
  masked = masked.replace(BARE_DOMAIN_URL_REGEX, maskUrlWithTrailingPunctuation);
  masked = masked.replace(PHONE_CANDIDATE_REGEX, (match) =>
    isLikelyPhoneNumber(match) ? "[PHONE]" : match
  );

  return masked;
}
