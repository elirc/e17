import Image from "next/image";

import { initials } from "@/lib/utils";

export function Avatar({
  name,
  imageUrl,
  size = "md",
}: {
  name: string;
  imageUrl?: string | null;
  size?: "sm" | "md" | "lg";
}) {
  const classes = {
    sm: "h-8 w-8 text-xs",
    md: "h-10 w-10 text-sm",
    lg: "h-14 w-14 text-base",
  };

  if (imageUrl) {
    return (
      <Image
        src={imageUrl}
        alt={name}
        width={56}
        height={56}
        unoptimized
        className={`${classes[size]} rounded-2xl object-cover ring-1 ring-black/10`}
      />
    );
  }

  return (
    <div
      className={`${classes[size]} flex items-center justify-center rounded-2xl bg-emerald-900 font-semibold text-white ring-1 ring-black/10`}
    >
      {initials(name)}
    </div>
  );
}
