function configuredTemplate(name) {
  const token = process.env.WHATSAPP_ACCESS_TOKEN;
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  if (!token || !phoneNumberId || !name) return null;
  return { token, phoneNumberId, name };
}

export async function sendWhatsAppTemplate(booking, templateName, values) {
  if (!booking.whatsappOptIn) return;
  const config = configuredTemplate(templateName);
  if (!config) return;
  const recipientDigits = String(
    booking.customer.whatsAppNumber || booking.customer.phone || "",
  ).replace(/\D/g, "");
  const recipient =
    recipientDigits.length === 12 && recipientDigits.startsWith("91")
      ? recipientDigits
      : `91${recipientDigits.slice(-10)}`;
  const version = process.env.WHATSAPP_API_VERSION || "v21.0";
  try {
    const response = await fetch(
      `https://graph.facebook.com/${version}/${config.phoneNumberId}/messages`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${config.token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          recipient_type: "individual",
          to: recipient,
          type: "template",
          template: {
            name: config.name,
            language: { code: "en" },
            components: [
              {
                type: "body",
                parameters: values.map((value) => ({ type: "text", text: String(value) })),
              },
            ],
          },
        }),
      },
    );
    if (!response.ok) {
      const body = await response.text();
      console.error(
        `WhatsApp template "${config.name}" failed for ${booking.bookingNumber}: ${response.status} ${body}`,
      );
      return;
    }
    console.info(`WhatsApp template "${config.name}" sent for ${booking.bookingNumber}`);
  } catch (error) {
    console.error(
      `WhatsApp template "${config.name}" could not be sent for ${booking.bookingNumber}:`,
      error,
    );
  }
}
