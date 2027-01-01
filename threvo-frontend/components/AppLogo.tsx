import Link from "@/components/AppLink";

export function BrandMark({ className = "size-8" }: { className?: string }) {
    return (
        <svg aria-hidden="true" viewBox="0 0 36 36" fill="currentColor" className={className}>
            <path d="M1 5h34l-4 7H18L7 31H0L11 12H1zM21 15h8l-9 16h-8z" />
        </svg>
    );
}

export default function AppLogo({ href = "/" }: { href?: string }) {
    return (
        <Link href={href} className="inline-flex items-center gap-2 rounded-control">
            <BrandMark className="size-7 text-brand sm:size-8" />
            <span className="text-2xl leading-none font-bold tracking-[-0.05em]">Threvo</span>
        </Link>
    );
}
