import { API_ORIGIN } from "../services/api";

interface AvatarProps {
  name: string;
  src?: string | null;
  size?: "sm" | "md" | "lg" | "xl";
}

/** Shared employee/user avatar with initials fallback. */
export function Avatar({ name, src, size = "md" }: AvatarProps) {
  const sizeClasses = {
    sm: "h-9 w-9 text-xs rounded-xl",
    md: "h-11 w-11 text-sm rounded-2xl",
    lg: "h-16 w-16 text-lg rounded-2xl",
    xl: "h-24 w-24 text-2xl rounded-3xl",
  }[size];

  const imageUrl = src ? `${API_ORIGIN}${src}` : null;

  if (imageUrl) {
    return (
      <img
        src={imageUrl}
        alt={name}
        className={`${sizeClasses} shrink-0 object-cover ring-2 ring-white shadow-sm`}
      />
    );
  }

  const initials = name
    .split(" ")
    .filter(Boolean)
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <div
      aria-label={name}
      className={`${sizeClasses} grid shrink-0 place-items-center bg-gradient-to-br from-violet-500 via-indigo-500 to-cyan-500 font-black text-white shadow-sm ring-2 ring-white`}
    >
      {initials || "PH"}
    </div>
  );
}
