export const DEFAULT_SERVICEABLE_POSTAL_CODES = ["560078"];

export function isServiceablePostalCode(
  postalCode,
  serviceablePostalCodes = DEFAULT_SERVICEABLE_POSTAL_CODES,
) {
  return (
    typeof postalCode === "string" &&
    Array.isArray(serviceablePostalCodes) &&
    serviceablePostalCodes.includes(postalCode.trim())
  );
}
