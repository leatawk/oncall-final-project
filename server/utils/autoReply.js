// The automatic reply a business sends when a customer starts a conversation.
// "[Business Name]" in the text is replaced by the business's name.
export const DEFAULT_AUTO_REPLY = 'Thank you for contacting [Business Name]. We received your message and will respond shortly.';

export function autoReplyText(customText, businessName) {
  const text = customText?.trim() || DEFAULT_AUTO_REPLY;
  return text.replaceAll('[Business Name]', businessName);
}
