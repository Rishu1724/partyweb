import { MessageCircle } from "lucide-react";

export default function WhatsAppButton({
  phone,
  message = "Hi! I have a question about party rentals.",
}) {
  if (!phone) return null;
  const href = `https://wa.me/${phone.replace(/\D/g, "")}?text=${encodeURIComponent(message)}`;
  return (
    <a
      className="whatsapp-float"
      href={href}
      target="_blank"
      rel="noreferrer"
      aria-label="Chat with us on WhatsApp"
    >
      <MessageCircle size={23} />
      <span>Chat with us</span>
    </a>
  );
}
