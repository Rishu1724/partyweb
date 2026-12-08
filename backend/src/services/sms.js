export async function sendMobileOtp(phone, otp) {
  const authKey = process.env.MSG91_AUTH_KEY;
  const templateId = process.env.MSG91_TEMPLATE_ID;
  if (!authKey || !templateId) {
    const error = new Error("Mobile verification delivery is not configured.");
    error.status = 503;
    throw error;
  }

  const query = new URLSearchParams({
    template_id: templateId,
    mobile: phone.replace(/\D/g, ""),
    otp,
    otp_length: "6",
    otp_expiry: "5",
    realTimeResponse: "1",
  });
  const response = await fetch(`https://control.msg91.com/api/v5/otp?${query}`, {
    method: "POST",
    headers: {
      authkey: authKey,
      accept: "application/json",
      "content-type": "application/json",
    },
    body: JSON.stringify({ Param1: otp }),
    signal: AbortSignal.timeout(10_000),
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || result?.type === "error") {
    const error = new Error("SMS provider could not deliver the verification code.");
    error.status = 502;
    throw error;
  }
}
