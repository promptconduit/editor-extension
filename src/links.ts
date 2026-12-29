/**
 * True only for an absolute http(s) URL. Gates out `javascript:`, `data:`, and
 * other non-navigational schemes before a link from a webview is opened.
 */
export function isSafeHttpUrl(href: string): boolean {
  return /^https?:\/\//i.test(href);
}
