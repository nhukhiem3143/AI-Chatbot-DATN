import { Bot, UserRound } from "lucide-react";

// Khi có ảnh: thả file vào src/assets/icons/bot.png (hoặc .svg) — tự động dùng
const botIcons = import.meta.glob<{ default: string }>(
  "../../assets/icons/bot.{svg,png,jpg,jpeg,webp,gif}",
  { eager: true },
);
const botIconUrl = Object.values(botIcons)[0]?.default;

interface Props {
  size?: number;
  variant?: "bot" | "advisor";
}

export default function BotAvatar({ size = 18, variant = "bot" }: Props) {
  if (variant === "advisor") return <UserRound size={size} />;
  if (botIconUrl) return <img src={botIconUrl} alt="" draggable={false} />;
  return <Bot size={size} />;
}
