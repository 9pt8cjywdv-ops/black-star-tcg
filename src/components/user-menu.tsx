import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";

export async function UserMenu() {
  const user = await getCurrentUser();
  if (!user) {
    return (
      <Link href="/login" className="text-sm font-semibold text-soft hover:text-gold">
        Sign in
      </Link>
    );
  }
  return (
    <div className="flex items-center gap-4 text-sm font-semibold">
      {user.isAdmin && (
        <Link href="/admin" className="text-cyan hover:underline">
          Admin
        </Link>
      )}
      <Link href="/account" className="text-soft hover:text-gold">
        {user.name}
      </Link>
    </div>
  );
}
