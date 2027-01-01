import AppLogo from "@/components/AppLogo";
import AppearanceMenu from "@/components/AppearanceControls";
import SetupForm from "./SetupForm";

export const metadata = {
    title: "Super admin setup",
    robots: { index: false, follow: false },
    referrer: "no-referrer" as const,
};

export default function SetupPage() {
    return (
        <div className="flex min-h-dvh flex-col bg-surface-muted/50 text-ink">
            <header className="flex items-center justify-between border-b border-hairline bg-surface px-5 py-4 sm:px-10">
                <AppLogo />
                <AppearanceMenu />
            </header>
            <main id="main-content" className="flex grow px-4 py-8">
                <SetupForm />
            </main>
        </div>
    );
}
