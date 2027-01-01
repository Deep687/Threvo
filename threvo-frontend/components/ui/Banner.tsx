"use client"
import { trackPointer } from "@/lib/trackPointer";

type BannerProps = {
    className?: string;
    initial?: string;
    /** False inside a `.spot-card`: the card sets `--spot-x/y` and the cover inherits them, so both lights move together. */
    track?: boolean;
};

export default function Banner({ className = "h-24", initial, track = true }: BannerProps) {
    return (
        <div aria-hidden="true" onPointerMove={track ? trackPointer : undefined} className={`ruled ruled-live overflow-hidden border-b border-hairline ${className}`}>
            {initial && (
                <span className="ruled-initial absolute -end-2 -bottom-10 text-[9rem] leading-none font-semibold select-none">
                    {initial.charAt(0).toUpperCase()}
                </span>
            )}
        </div>
    );
}
