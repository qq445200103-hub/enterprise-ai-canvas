export function getAppUrl() {
  return process.env.APP_URL || "http://localhost:3000";
}

export function getKieBaseUrl() {
  return process.env.KIE_API_BASE_URL || "https://api.kie.ai";
}

export function getKieTextToImageModel() {
  return process.env.KIE_TEXT_TO_IMAGE_MODEL || "gpt-image-2-text-to-image";
}

export function getKieImageToImageModel() {
  return process.env.KIE_IMAGE_TO_IMAGE_MODEL || "gpt-image-2-image-to-image";
}

export function getKieCallbackUrl() {
  const callbackUrl =
    process.env.KIE_CALLBACK_URL || `${getAppUrl()}/api/kie/callback`;
  const secret = process.env.KIE_CALLBACK_SECRET;

  if (!secret) {
    return callbackUrl;
  }

  const url = new URL(callbackUrl);
  url.searchParams.set("secret", secret);
  return url.toString();
}

export function hasKieApiKey() {
  return Boolean(process.env.KIE_API_KEY);
}
