export default function Footer() {
    return (
        <footer className="border-t border-hairline">
            <div className="mx-auto flex w-full max-w-7xl flex-wrap items-baseline justify-between gap-3 px-4 py-6 sm:px-6">
                <p className="eyebrow">© {new Date().getFullYear()} Threvo</p>
                <p className="text-sm text-muted">
                    Private workspaces for company policies.
                </p>
            </div>
        </footer>
    );
}
