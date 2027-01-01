"use client"
import { useId, useState, type ChangeEvent, type InvalidEvent, type ReactNode } from "react";

type TextFieldProps = {
    /** Also the key its Laravel validation error arrives under. */
    name: string;
    label: string;
    value: string;
    onChange: (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => void;
    type?: "text" | "email" | "password";
    /** Renders a textarea with this many rows. */
    rows?: number;
    error?: string;
    hint?: string;
    placeholder?: string;
    autoComplete?: string;
    required?: boolean;
    readOnly?: boolean;
    autoFocus?: boolean;
    maxLength?: number;
    /** Sits at the end of the label row — a "Forgot password?" link, say. A sibling of the label, so they don't share a click target. */
    labelAction?: ReactNode;
    /** Appended to the label in muted text, e.g. "(optional)". */
    labelNote?: string;
};

/**
 * Labelled input with hint and error wired through `aria-describedby`, so a screen reader
 * announces the requirement and the failure with the field. Passwords get a reveal control that
 * starts hidden every time.
 */
export default function TextField({
    name,
    label,
    value,
    onChange,
    type = "text",
    rows,
    error: serverError,
    hint,
    placeholder,
    autoComplete,
    required = false,
    readOnly = false,
    autoFocus = false,
    maxLength,
    labelAction,
    labelNote,
}: TextFieldProps) {
    const id = useId();
    const hintId = `${id}-hint`;
    const errorId = `${id}-error`;
    const [validationError, setValidationError] = useState("");
    const error = validationError || serverError;

    // Keep the browser's constraint checks, but present errors beside the field.
    function handleInvalid(event: InvalidEvent<HTMLInputElement | HTMLTextAreaElement>) {
        event.preventDefault();
        const field = event.currentTarget;
        setValidationError(field.validity.valueMissing
            ? `${label} is required.`
            : field.validity.typeMismatch && type === "email"
                ? "Enter a valid email address, such as name@company.com."
                : field.validationMessage);
        if (field === field.form?.querySelector(":invalid")) field.focus();
    }

    function handleChange(event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) {
        setValidationError("");
        onChange(event);
    }

    const describedBy = [hint ? hintId : null, error ? errorId : null].filter(Boolean).join(" ") || undefined;

    const [revealed, setRevealed] = useState(false);
    const revealable = type === "password";

    const control = `field-frame min-h-12 w-full rounded-control py-3 ps-3.5 text-base leading-6 text-ink placeholder:text-muted ${revealable ? "pe-12" : "pe-3.5"}`;

    return (
        <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-3">
                <label htmlFor={id} className="text-sm font-medium text-ink">
                    {label}
                    {labelNote && <span className="ms-1 font-normal text-muted">{labelNote}</span>}
                </label>
                {labelAction}
            </div>

            <div className="relative flex">
                {rows ? (
                    <textarea
                        id={id}
                        name={name}
                        value={value}
                        onChange={handleChange}
                        onInvalid={handleInvalid}
                        rows={rows}
                        placeholder={placeholder}
                        required={required}
                        readOnly={readOnly}
                        maxLength={maxLength}
                        aria-invalid={error ? true : undefined}
                        aria-describedby={describedBy}
                        className={`${control} resize-y`}
                    />
                ) : (
                    <input
                        id={id}
                        name={name}
                        inputMode={autoComplete === "one-time-code" ? "numeric" : undefined}
                        type={revealable && revealed ? "text" : type}
                        value={value}
                        onChange={handleChange}
                        onInvalid={handleInvalid}
                        placeholder={placeholder}
                        autoComplete={autoComplete}
                        required={required}
                        readOnly={readOnly}
                        autoFocus={autoFocus}
                        maxLength={maxLength}
                        aria-invalid={error ? true : undefined}
                        aria-describedby={describedBy}
                        className={control}
                    />
                )}

                {revealable && (
                    <button
                        type="button"
                        onClick={() => setRevealed((shown) => !shown)}
                        aria-label={`${revealed ? "Hide" : "Show"} ${label}`}
                        aria-controls={id}
                        className="absolute inset-y-0 end-0 flex items-center px-3 text-muted motion-safe:transition hover:text-ink"
                    >
                        <svg viewBox="0 0 20 20" aria-hidden="true" className="size-5 stroke-current" fill="none" strokeWidth="1.5">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M1.5 10S4.9 4.5 10 4.5 18.5 10 18.5 10 15.1 15.5 10 15.5 1.5 10 1.5 10Z" />
                            <circle cx="10" cy="10" r="2.6" />
                            {revealed && <path strokeLinecap="round" d="M3.6 3.6 16.4 16.4" />}
                        </svg>
                    </button>
                )}
            </div>

            {hint && <p id={hintId} className="text-[0.8125rem] leading-5 text-muted">{hint}</p>}
            {error && <p role="alert" id={errorId} className="text-xs font-medium text-danger-ink">{error}</p>}
        </div>
    );
}
