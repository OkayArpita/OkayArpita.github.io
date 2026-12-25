export function serviceUrl(item: { id: string; href?: string }) {
  return item.href ?? '/volunteering/' + item.id;
}

export function modelUrl(input?: string) {
  if (!input?.trim()) return undefined;
  const url = new URL(input.trim());
  if (
    url.protocol !== 'https:' ||
    !/(^|\.)(autodesk\.com|autodesk360\.com|a360\.co)$/i.test(url.hostname) ||
    url.username ||
    url.password
  )
    throw new Error('Use the HTTPS iframe source provided by Autodesk Fusion');
  return url.href;
}
