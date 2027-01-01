import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { ChatDrafts } from "@/components/ChatDrafts";
import { AppNavigation } from "@/components/AppLink";
import AppShell from "@/components/AppShell";
import { API_ROUTES } from "@/lib/api";
import { fetchFromBackend } from "@/lib/serverFetch";
import type { ApiResponse, Workspace } from "@/lib/types";

/**
 * Fetches the sidebar's workspace list here rather than inside `Sidebar`.
 *
 * `Sidebar` is a client component — it needs `usePathname` and the mobile drawer state — so it
 * cannot read the httpOnly access-token cookie. Fetching in this Server Component and passing the
 * list down avoids both a BFF round trip and a Redux slice, and the list arrives in the first HTML
 * rather than appearing after hydration.
 *
 * The cost is one small query on every page under `(app)`, which the sidebar renders on anyway.
 */
export default async function AppLayout({ children }: { children: ReactNode }) {
  const [session, response] = await Promise.all([
    fetchFromBackend<ApiResponse<{user: { role: string }}>>(API_ROUTES.auth.me),
    fetchFromBackend<ApiResponse<Workspace[]>>(API_ROUTES.workspaces.base),
  ]);
  if (!session?.data?.user) redirect("/login");
  if (session.data.user.role === "super_admin") redirect("/admin");

  return (
    <ChatDrafts>
      <AppNavigation>
        <AppShell workspaces={response?.data ?? []}>{children}</AppShell>
      </AppNavigation>
    </ChatDrafts>
  );
}
