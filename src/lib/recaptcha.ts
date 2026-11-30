const VERIFY_URL = 'https://www.google.com/recaptcha/api/siteverify';

/** Comma-separated hostnames the token must have been issued on (unset = skip check). */
function allowedHostnames(): string[] {
  return (process.env.RECAPTCHA_ALLOWED_HOSTNAMES ?? '')
    .split(',')
    .map((host) => host.trim().toLowerCase())
    .filter(Boolean);
}

export async function verifyRecaptcha(token: string): Promise<boolean> {
  const secretKey = process.env.RECAPTCHA_SECRET_KEY;
  if (!secretKey) {
    console.error('RECAPTCHA_SECRET_KEY is not set — blocking submission');
    return false;
  }

  try {
    // URLSearchParams encodes the token, so it can't inject extra parameters
    // (e.g. a second `secret`) into the verification request.
    const response = await fetch(VERIFY_URL, {
      method: 'POST',
      body: new URLSearchParams({ secret: secretKey, response: token }),
    });

    const data: { success?: boolean; hostname?: string } = await response.json();
    if (data.success !== true) return false;

    const hosts = allowedHostnames();
    if (hosts.length > 0 && !hosts.includes((data.hostname ?? '').toLowerCase())) {
      console.error(`reCAPTCHA token issued for unexpected hostname: ${data.hostname}`);
      return false;
    }
    return true;
  } catch (error) {
    console.error('reCAPTCHA verification failed', error);
    return false;
  }
}
