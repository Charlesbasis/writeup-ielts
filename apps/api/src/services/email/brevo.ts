export interface BrevoEmailPayload {
  toEmail: string;
  toName?: string;
  subject: string;
  htmlContent: string;
  tags?: string[];
}

export interface BrevoSendResult {
  messageId: string;
  demo: boolean;
}

const BREVO_ENDPOINT = "https://api.brevo.com/v3/smtp/email";

export async function sendBrevoEmail(
  payload: BrevoEmailPayload,
): Promise<BrevoSendResult> {
  const apiKey = process.env.BREVO_API_KEY?.trim();
  const senderEmail =
    process.env.BREVO_SENDER_EMAIL?.trim() || "noreply@writeup-ielts.com";
  const senderName =
    process.env.BREVO_SENDER_NAME?.trim() || "WriteUp IELTS";

  if (!apiKey) {
    const demoId = `demo-brevo-${Date.now()}`;
    console.info(
      `[Brevo Demo] Would send "${payload.subject}" to ${payload.toEmail} (id=${demoId})`,
    );
    return { messageId: demoId, demo: true };
  }

  const response = await fetch(BREVO_ENDPOINT, {
    method: "POST",
    headers: {
      accept: "application/json",
      "api-key": apiKey,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      sender: { name: senderName, email: senderEmail },
      to: [{ email: payload.toEmail, name: payload.toName || payload.toEmail }],
      subject: payload.subject,
      htmlContent: payload.htmlContent,
      tags: payload.tags,
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Brevo API error (${response.status}): ${errorText}`);
  }

  const data = (await response.json()) as { messageId?: string };
  return {
    messageId: data.messageId || `brevo-${Date.now()}`,
    demo: false,
  };
}
