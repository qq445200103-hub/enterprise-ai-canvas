const sensitiveValues = new Set();

export function registerSensitiveValue(value) {
  const normalized = String(value || "");
  if (normalized.length >= 4) {
    sensitiveValues.add(normalized);
  }
}

export function sanitizeLogText(value) {
  let text = String(value ?? "");

  for (const secret of [...sensitiveValues].sort((a, b) => b.length - a.length)) {
    text = text.replaceAll(secret, "[REDACTED]");
  }

  return text
    .replace(/Bearer\s+[^\s,;]+/gi, "Bearer [REDACTED]")
    .replace(
      /((?:authorization|cookie|password|secret|token|api[_-]?key)\s*[:=]\s*)[^\s,;]+/gi,
      "$1[REDACTED]",
    )
    .replace(
      /([?&](?:authorization|password|secret|token|api[_-]?key)=)[^&#\s]+/gi,
      "$1[REDACTED]",
    );
}

export function safeErrorMessage(error) {
  const message = error instanceof Error ? error.message : String(error);
  return sanitizeLogText(message).slice(0, 2_000);
}
