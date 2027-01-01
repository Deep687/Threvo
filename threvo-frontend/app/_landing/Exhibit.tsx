import { useState } from "react";
import { BrandMark } from "@/components/AppLogo";
import Icon from "@/components/ui/Icon";

const examples = [
    {
        topic: "Time off",
        question: "How many days of annual leave do I get?",
        answer: <>You get <strong>20 days of paid annual leave</strong> per calendar year. Up to 5 unused days can roll over into the next year.</>,
        source: "Employee Handbook.pdf · p. 12",
        quote: "Employees receive 20 paid days of annual leave each calendar year and may carry forward a maximum of five unused days.",
    },
    {
        topic: "IT security",
        question: "When do I need to use the VPN?",
        answer: <>Connect to the <strong>company VPN</strong> before accessing internal systems from outside the office.</>,
        source: "IT Security Policy.pdf · p. 4",
        quote: "All off-site access to internal systems requires an active connection to the corporate VPN.",
    },
    {
        topic: "Expenses",
        question: "Can I expense a standing desk?",
        answer: <>I couldn’t find a standing desk allowance in this workspace’s documents. Check with HR before making a purchase.</>,
    },
];

export default function Exhibit() {
    const [index, setIndex] = useState(0);
    const example = examples[index];
    return (
        <figure className="mx-auto flex w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-hairline bg-surface text-[0.9375rem] shadow-sheet">
            <figcaption className="flex items-center justify-between gap-2 border-b border-hairline px-4 py-4 sm:px-6">
                <span className="flex items-center gap-2 font-semibold">
                    <BrandMark className="size-5 text-brand-ink" /> Ask Threvo
                </span>
                <span className="text-xs text-muted">Interactive example</span>
            </figcaption>
            <div role="group" aria-label="Example questions" className="flex items-center gap-1 border-b border-hairline p-3 sm:order-last sm:gap-2 sm:border-t sm:border-b-0 sm:px-5">
                {examples.map(({topic}, i) => (
                    <button key={topic} type="button" aria-pressed={index === i} onClick={() => setIndex(i)}
                        className="min-h-10 flex-1 rounded-lg text-xs font-medium text-muted hover:bg-surface-muted aria-pressed:bg-brand/10 aria-pressed:text-brand-ink sm:text-sm">
                        {topic}
                    </button>
                ))}
            </div>
            <div aria-live="polite" aria-atomic="true" className="p-4 sm:min-h-80 sm:p-6">
                <p className="ms-auto w-fit max-w-[94%] rounded-xl rounded-br-sm bg-brand/10 px-4 py-3">
                    {example.question}
                </p>
                <div className="mt-6 flex items-start gap-3">
                    <Icon name="sparkle" className="mt-0.5 size-5 text-brand-ink" />
                    <div>
                        <p className="leading-relaxed text-ink [&_strong]:font-semibold">
                            {example.answer}
                        </p>
                        {example.source && (
                            <details key={index} open className="group mt-4 rounded-lg border border-hairline bg-surface-muted">
                                <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-3 text-[0.8125rem] font-medium text-brand-ink hover:underline [&::-webkit-details-marker]:hidden">
                                    <Icon name="document" className="size-4" />{example.source}
                                    <Icon name="chevron" className="ms-auto size-4 group-open:rotate-180" />
                                </summary>
                                <blockquote className="px-3 pb-4 text-sm leading-relaxed text-muted">“{example.quote}”</blockquote>
                            </details>
                        )}
                    </div>
                </div>
            </div>
        </figure>
    );
}
