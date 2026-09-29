import Link from "next/link";

export function TagPill({
  slug,
  name,
  color,
}: {
  slug: string;
  name: string;
  color?: string | null;
}) {
  return (
    <Link
      href={`/tags/${slug}`}
      className="inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold text-white"
      style={{ backgroundColor: color || "#0f766e" }}
    >
      #{name}
    </Link>
  );
}
