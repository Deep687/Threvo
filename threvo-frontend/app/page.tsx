"use client";

import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { ButtonLink } from "@/components/ui/Button";
import Icon from "@/components/ui/Icon";
import { useAppSelector } from "@/lib/hooks";
import Exhibit from "./_landing/Exhibit";

const steps = [
    ["Upload your policies", "The workspace owner adds your handbook, IT guidelines and other company policies."],
    ["Ask a question", "Ask in your own words. Threvo searches the documents you can access in this workspace."],
    ["Check the source", "Open a citation to read the policy passage and see the page number when available."],
];

const questions = [
    ["What if the policy doesn’t cover my question?", "Threvo tells you when it can’t find an answer in your documents. Check with the policy owner for guidance."],
    ["Who can add documents?", "Only workspace owners can upload documents. Members can ask questions about documents shared with them."],
    ["Can I belong to more than one workspace?", "Yes. Choose a workspace before asking a question. Each answer draws only on the documents in that workspace."],
    ["How do I join my company’s workspace?", "Ask a workspace owner for an invitation. Open the link and use the email address the invitation was sent to."],
];

export default function Home() {
    const user = useAppSelector((state) => state.user.data);
    const start = (
        <ButtonLink href={user ? "/dashboard" : "/signup"} size="lg">
            {user ? "Open Threvo" : "Get started"} <Icon name="arrow" />
        </ButtonLink>
    );

    return (
        <>
            <Navbar />
            <main id="main-content">
                <section aria-labelledby="hero-heading" className="product-stage relative isolate overflow-hidden">
                    <svg aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 -z-10 h-[60%] w-full text-brand-ink lg:h-full" viewBox="0 0 1440 650" preserveAspectRatio="none" fill="none">
                        {Array.from({ length: 48 }, (_, i) => (
                            <path key={i} stroke="currentColor" strokeOpacity={0.04 + i * 0.003} strokeWidth=".8"
                                d={`M${i * 9} 720 C680 ${610 - i * 6} 740 ${140 + i * 12} 1100 ${310 + i * 5} S1420 ${170 - i * 6} 1520 ${50 + i * 6}`} />
                        ))}
                    </svg>
                    <div className="mx-auto grid max-w-7xl items-center gap-12 px-5 py-14 sm:px-6 sm:py-20 lg:grid-cols-[1fr_1.05fr] lg:gap-14 lg:py-28 xl:py-32">
                        <div className="max-lg:mx-auto max-lg:text-center">
                            <h1 id="hero-heading" className="text-[clamp(2.15rem,4.65vw,4.4rem)] leading-[1.04] font-semibold tracking-[-0.065em]">
                                Company policies.<br />
                                <span className="text-brand-ink">Clear answers.</span>
                            </h1>
                            <p className="mt-6 max-w-[29rem] text-base leading-relaxed text-pretty text-muted max-lg:mx-auto sm:text-lg">
                                Ask about leave, benefits or IT rules. Threvo finds the answer in your company’s documents and shows you the source.
                            </p>
                            <div className="mt-8 flex flex-wrap items-center gap-6 max-lg:justify-center">
                                {start}
                                <a href="#how" className="inline-flex min-h-12 items-center gap-2 text-sm font-medium hover:underline">
                                    How it works <Icon name="arrow" className="size-4 rotate-90" />
                                </a>
                            </div>
                        </div>
                        <Exhibit />
                    </div>
                </section>

                <div className="mx-auto max-w-7xl px-5 sm:px-6">
                    <section id="how" className="scroll-mt-16 py-14 sm:py-20">
                        <h2 className="text-3xl font-semibold tracking-[-0.045em] sm:text-4xl">How it works</h2>
                        <ol className="mt-8 grid gap-7 md:grid-cols-3 md:gap-10">
                            {steps.map(([title, body], i) => (
                                <li key={title} className="pt-1">
                                    <h3 className="flex items-center gap-3 text-lg font-medium">
                                        <Icon name={i === 0 ? "upload" : i === 1 ? "ask" : "document"} className="size-6 text-brand-ink" />
                                        {title}
                                    </h3>
                                    <p className="mt-2 leading-relaxed text-pretty text-muted">{body}</p>
                                </li>
                            ))}
                        </ol>
                    </section>

                    <section id="privacy" className="grid scroll-mt-20 gap-6 border-y border-hairline py-12 md:grid-cols-2 sm:py-16">
                        <h2 className="text-3xl font-semibold tracking-[-0.045em] sm:text-4xl">Private to your workspace.</h2>
                        <div className="space-y-4 leading-relaxed text-muted">
                            <p>You choose a workspace before asking a question. Threvo searches only that workspace, even if you belong to several.</p>
                            <p>Only invited people can join. Each invitation expires and can be used once.</p>
                        </div>
                    </section>

                    <section id="faq" className="grid scroll-mt-16 gap-6 py-14 sm:py-20 md:grid-cols-[1fr_2fr]">
                        <h2 className="text-3xl font-semibold tracking-[-0.045em] sm:text-4xl">FAQ</h2>
                        <div>
                            {questions.map(([question, answer]) => (
                                <details key={question} className="group border-b border-hairline">
                                    <summary className="flex cursor-pointer list-none items-center justify-between gap-3 py-5 font-medium hover:text-brand-ink sm:text-lg [&::-webkit-details-marker]:hidden">
                                        {question}<Icon name="plus" className="size-5 group-open:rotate-45" />
                                    </summary>
                                    <p className="max-w-prose pb-6 leading-relaxed text-muted">{answer}</p>
                                </details>
                            ))}
                        </div>
                    </section>
                    <div className="flex justify-center pb-16">{start}</div>
                </div>
            </main>
            <Footer />
        </>
    );
}
