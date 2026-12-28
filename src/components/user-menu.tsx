import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { UserIcon } from "./icons";

const ICON_BTN =
  "flex h-11 items-center justify-center gap-2 rounded-xl border border-line bg-panel/80 px-3 text-sm font-semibold text-soft transition hover:border-gold/60 hover:text-gold";

/** Account icon, plus an Admin link for admins only (the admin pages check the role again). */
export async function UserMenu() {
  const user = await getCurrentUser();
  if (!user) {
    return (
      <Link href="/login" className={ICON_BTN} aria-label="Sign in">
        <UserIcon />
        <span className="hidden xl:inline">Sign in</span>
      </Link>
    );
  }
  return (
    <div className="flex items-center gap-2">
      {user.isAdmin && (
        <Link href="/admin" className="hidden h-11 items-center rounded-xl border border-cyan/40 bg-cyan/10 px-3 text-sm font-semibold text-[#9cc2ff] transition hover:border-cyan sm:flex">
          Admin
        </Link>
      )}
      <Link href="/account" className={ICON_BTN} aria-label={`My account (${user.name})`}>
        <UserIcon />
        <span className="hidden max-w-28 truncate xl:inline">{user.name}</span>
      </Link>
    </div>
  );
}

export async function MobileNavSlot({ children }: { children: (isAdmin: boolean) => React.ReactNode }) {
  const user = await getCurrentUser();
  return <>{children(Boolean(user?.isAdmin))}</>;
}
