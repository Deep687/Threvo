"use client"
import { useCallback, useRef, useState, useSyncExternalStore } from "react";
import SegmentedChoice from "@/components/ui/SegmentedChoice";
import { useDismiss } from "@/lib/useDismiss";
import Icon from "@/components/ui/Icon";
import {
    PALETTES,
    getAppearanceSnapshot,
    getServerAppearanceSnapshot,
    selectPalette,
    selectTheme,
    subscribeToAppearance,
    type BrandPalette,
    type ThemePreference,
} from "@/lib/theme";

/* Literal map so Tailwind's scanner sees each class. */
const SWATCH: Record<BrandPalette, string> = {
    indigo: "bg-swatch-indigo",
    azure: "bg-swatch-azure",
    violet: "bg-swatch-violet",
    slate: "bg-swatch-slate",
};

function useAppearance(): { theme: ThemePreference; palette: BrandPalette } {
    const snapshot = useSyncExternalStore(subscribeToAppearance, getAppearanceSnapshot, getServerAppearanceSnapshot);
    const [theme, palette] = snapshot.split(":");
    return { theme: theme as ThemePreference, palette: palette as BrandPalette };
}

export function PaletteSettings() {
    const { palette } = useAppearance();
    return (
        <fieldset className="mt-1.5">
            <legend className="mb-3 text-lg font-semibold tracking-tight">Color palette</legend>
            <ul className="grid gap-1 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
                {PALETTES.map((p) => {
                    const active = palette === p.id;
                    return (
                        <li key={p.id}>
                            <label className="group flex cursor-pointer items-center gap-2 rounded-control px-2 py-3 has-checked:bg-brand/10 motion-safe:transition hover:bg-surface-muted has-focus-visible:outline-2 has-focus-visible:outline-ring">
                                <input
                                    type="radio"
                                    name="palette-menu"
                                    value={p.id}
                                    checked={active}
                                    onChange={(e) => {
                                        const box = e.currentTarget.getBoundingClientRect();
                                        selectPalette(p.id, { x: box.left, y: box.top });
                                    }}
                                    className="sr-only"
                                />
                                <span aria-hidden="true" className={`size-4 rounded-full ${SWATCH[p.id]}`} />
                                <span className={`flex-1 text-sm ${active ? "font-semibold text-ink" : "text-muted group-hover:text-ink"}`}>{p.label}</span>
                                {active && <Icon name="check" className="size-4 text-brand-ink" />}
                            </label>
                        </li>
                    );
                })}
            </ul>
        </fieldset>
    );
}

export default function AppearanceMenu() {
    const [open, setOpen] = useState(false);
    const { theme } = useAppearance();

    const root = useRef<HTMLDivElement>(null);
    const close = useCallback(() => setOpen(false), []);
    useDismiss(root, open, close);

    return (
        <div ref={root} className="relative">
            <button
                type="button"
                onClick={() => setOpen((o) => !o)}
                aria-label="Appearance"
                aria-expanded={open}
                className="inline-flex size-10 items-center justify-center gap-2 rounded-control px-2.5 text-muted motion-safe:transition hover:bg-surface-muted hover:text-ink"
            >
                <Icon name="appearance" />
            </button>

            {open && (
                <div className="fixed end-3 top-15 z-50 w-72 max-w-[calc(100vw-1.5rem)] sm:absolute sm:end-0 sm:top-full sm:mt-2 origin-top-right rounded-card border border-hairline bg-surface p-4 shadow-pop motion-safe:animate-sheet">
                        <p className="eyebrow">Theme</p>
                        <div className="mt-2">
                            <SegmentedChoice
                                name="theme"
                                legend="Theme"
                                value={theme}
                                onChange={selectTheme}
                                optionClassName="flex h-10 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-[0.25rem] px-2 text-xs font-medium text-muted peer-checked:bg-ink peer-checked:text-canvas peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring motion-safe:transition hover:text-ink peer-checked:hover:text-canvas"
                                options={[
                                    { value: "light", label: "Light", content: <span aria-hidden="true">Light</span> },
                                    { value: "dark", label: "Dark", content: <span aria-hidden="true">Dark</span> },
                                    { value: "system", label: "Match system", content: <span aria-hidden="true">Auto</span> },
                                ]}
                            />
                        </div>
                </div>
            )}
        </div>
    );
}
