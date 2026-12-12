/** Contact details shown in the interface, kept in one place. */
export const CONTACT_EMAIL = "liangshicheng303@126.com";
export const CONTACT_WECHAT_ID = "llqsc1122";
export const CONTACT_WECHAT_QR = "/contact/wechat-qr.png";

/** +86 is China's country code, so the number can be dialled from any country. */
export const CONTACT_PHONE_TEL = "+8613867681608";
export const CONTACT_PHONE_DISPLAY = "+86 138 6768 1608";

export function mailtoHref(subject?: string): string {
  const query = subject ? `?subject=${encodeURIComponent(subject)}` : "";
  return `mailto:${CONTACT_EMAIL}${query}`;
}
