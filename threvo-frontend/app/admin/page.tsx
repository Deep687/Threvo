import { redirect } from "next/navigation";
import { API_ROUTES } from "@/lib/api";
import { fetchFromBackend } from "@/lib/serverFetch";
import type { ApiResponse } from "@/lib/types";
import type { User } from "@/lib/features/userSlice";
import AdminDashboard, { type Overview } from "./AdminDashboard";

export const metadata = { title: "Platform administration", robots: { index: false } };

export default async function AdminPage() {
    const session = await fetchFromBackend<ApiResponse<{ user: User }>>(API_ROUTES.auth.me);
    if (!session?.data?.user) redirect("/login");
    if (session.data.user.role !== "super_admin") redirect("/dashboard");
    const overview = await fetchFromBackend<Overview>(API_ROUTES.admin);
    if (!overview) throw new Error("Platform overview unavailable");
    return <AdminDashboard initial={overview} email={session.data.user.email} />;
}
