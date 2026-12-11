/** true si la página se sirve desde tu red (localhost, IP privada o nombre .local). */
export function isHomeNetwork(): boolean {
  if (typeof location === 'undefined') return true;
  const h = location.hostname;
  return (
    h === 'localhost' || h === '[::1]' || h.endsWith('.local') || h.endsWith('.localhost') ||
    /^127\./.test(h) || /^10\./.test(h) || /^192\.168\./.test(h) || /^172\.(1[6-9]|2\d|3[01])\./.test(h)
  );
}

export const HUB_URL_KEY = 'tvhub:home-url';
