import React, { useEffect, useState, useRef, useId } from "react";
import { loadTurnstile, type Turnstile } from "./turnstile";
import {
  evaluate,
  validate,
  visibleValues,
  visibility,
  type Form,
  type Values,
  type Field,
} from "@emquix/quixforms-engine";
export function FieldInput({
  field: f,
  value,
  onChange,
  error,
  prefix = "",
}: {
  prefix?: string;
  field: Field;
  value: Values[string] | undefined;
  onChange: (v: Values[string]) => void;
  error?: string;
}) {
  const describedBy = prefix + f.id + "-help";
  const props = {
    id: prefix + f.id,
    name: f.id,
    autoComplete:
      f.type === "email"
        ? "email"
        : f.type === "name"
          ? "name"
          : f.type === "phone"
            ? "tel"
            : undefined,
    required: f.required || undefined,
    "aria-required": f.required || undefined,
    "aria-describedby": error || f.description ? describedBy : undefined,
    "aria-invalid": error ? true : undefined,
  };
  if (["section", "page"].includes(f.type)) return <h3>{f.label}</h3>;
  if (f.type === "content") return <p>{f.description || f.label}</p>;
  if (f.type === "hidden") return null;
  return (
    <div className={"qf-field qf-" + f.width}>
      <label htmlFor={prefix + f.id}>
        {f.label}
        {f.required ? " (required)" : ""}
      </label>
      {f.type === "paragraph" ? (
        <textarea
          {...props}
          placeholder={f.placeholder}
          maxLength={10000}
          value={String(value ?? "")}
          onChange={(e) => onChange(e.target.value)}
        />
      ) : f.type === "select" ? (
        <select
          {...props}
          value={String(value ?? "")}
          onChange={(e) => onChange(e.target.value)}
        >
          <option value="">Choose…</option>
          {f.options.map((o) => (
            <option key={o}>{o}</option>
          ))}
        </select>
      ) : ["radio", "checkboxes"].includes(f.type) ? (
        <fieldset {...props}>
          <legend>{f.label}</legend>
          {f.options.map((o) => (
            <label key={o}>
              <input
                type={f.type === "radio" ? "radio" : "checkbox"}
                name={prefix + f.id}
                checked={
                  f.type === "radio"
                    ? value === o
                    : Array.isArray(value) && value.includes(o)
                }
                onChange={(e) =>
                  onChange(
                    f.type === "radio"
                      ? o
                      : e.target.checked
                        ? [...(Array.isArray(value) ? value : []), o]
                        : (Array.isArray(value) ? value : []).filter(
                            (x) => x !== o,
                          ),
                  )
                }
              />
              {o}
            </label>
          ))}
        </fieldset>
      ) : f.type === "consent" ? (
        <input
          {...props}
          type="checkbox"
          checked={value === true}
          onChange={(e) => onChange(e.target.checked)}
        />
      ) : (
        <input
          {...props}
          type={
            (
              {
                email: "email",
                url: "url",
                number: "number",
                phone: "tel",
              } as Record<string, string>
            )[f.type] ?? "text"
          }
          placeholder={f.placeholder}
          maxLength={10000}
          value={String(value ?? "")}
          onChange={(e) =>
            onChange(
              f.type === "number" && e.target.value !== ""
                ? Number(e.target.value)
                : e.target.value,
            )
          }
        />
      )}
      {error || f.description ? (
        <small id={describedBy}>{error || f.description}</small>
      ) : null}
    </div>
  );
}
export function FormView({
  form,
  onSubmit,
  children,
}: {
  children?: React.ReactNode;
  form: Form;
  onSubmit?: (values: Values) => Promise<string>;
}) {
  const prefix = useId();
  const submitting = useRef(false);
  const statusRef = useRef<HTMLParagraphElement>(null);
  const pendingFocus = useRef<string | null>(null);
  const [values, setValues] = useState<Values>({}),
    [page, setPage] = useState(0),
    [errors, setErrors] = useState<Record<string, string>>({}),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false),
    [complete, setComplete] = useState(false);
  const { values: normalized, visible } = visibility(form, values);
  const pages: Field[][] = [[]];
  for (const f of form.fields) {
    if (f.type === "page") {
      if (visible.has(f.id)) pages.push([]);
    } else if (visible.has(f.id)) pages[pages.length - 1].push(f);
  }
  for (let i = pages.length - 1; i >= 0; i--)
    if (pages.length > 1 && !pages[i].length) pages.splice(i, 1);
  const active = Math.min(page, pages.length - 1);
  useEffect(() => {
    const target = pendingFocus.current;
    if (!target) return;
    pendingFocus.current = null;
    if (target === "status") {
      statusRef.current?.focus();
      return;
    }
    const node = document.getElementById(prefix + target);
    const control =
      node instanceof HTMLElement &&
      !node.matches("input, textarea, select, button")
        ? node.querySelector("input, textarea, select")
        : node;
    if (control instanceof HTMLElement) control.focus();
  });
  return (
    <form
      className={"quixforms qf-preset-" + form.appearance}
      onSubmit={async (e) => {
        e.preventDefault();
        if (submitting.current || complete) return;
        const checked = validate(form, values);
        const relevant =
          active === pages.length - 1
            ? checked.errors
            : Object.fromEntries(
                Object.entries(checked.errors).filter(([id]) =>
                  pages[active].some((f) => f.id === id),
                ),
              );
        setErrors(relevant);
        if (Object.keys(relevant).length) {
          const firstField = Object.keys(relevant).find((id) => id !== "_form");
          if (relevant._form && !firstField) setMessage(relevant._form);
          pendingFocus.current = firstField ?? "status";
          return;
        }
        setMessage("");
        if (active < pages.length - 1) {
          setPage(active + 1);
          return;
        }
        if (!onSubmit) return;
        submitting.current = true;
        setBusy(true);
        try {
          setMessage(await onSubmit(checked.values));
          setComplete(true);
          pendingFocus.current = "status";
        } catch (error) {
          const fieldErrors =
            error instanceof Error &&
            "fieldErrors" in error &&
            error.fieldErrors &&
            typeof error.fieldErrors === "object"
              ? (error.fieldErrors as Record<string, string>)
              : null;
          if (fieldErrors && Object.keys(fieldErrors).length) {
            setErrors(fieldErrors);
            const firstField = Object.keys(fieldErrors).find((id) => id !== "_form");
            if (fieldErrors._form) setMessage(fieldErrors._form);
            pendingFocus.current = firstField ?? "status";
          } else {
            setMessage(
              error instanceof Error
                ? error.message
                : "Unable to submit. Please try again.",
            );
            pendingFocus.current = "status";
          }
        } finally {
          submitting.current = false;
          setBusy(false);
        }
      }}
      noValidate
    >
      <h2>{form.title}</h2>
      {pages.length > 1 && (
        <p>
          Step {active + 1} of {pages.length}
        </p>
      )}
      <div className="qf-grid">
        {pages[active].map((f) => (
          <FieldInput
            key={f.id}
            prefix={prefix}
            field={f}
            value={values[f.id]}
            error={errors[f.id]}
            onChange={(v) => {
              const next = { ...values, [f.id]: v };
              setValues(next);
              const checked = validate(form, next);
              setErrors((current) => {
                const copy = { ...current };
                if (checked.errors[f.id]) copy[f.id] = checked.errors[f.id];
                else delete copy[f.id];
                return copy;
              });
            }}
          />
        ))}
      </div>
      {active > 0 && (
        <button type="button" onClick={() => setPage(active - 1)}>
          Back
        </button>
      )}
      {children}
      <button
        type="submit"
        aria-disabled={busy || complete || undefined}
        aria-busy={busy || undefined}
      >
        {complete
          ? "Submitted"
          : busy
            ? "Sending…"
            : active < pages.length - 1
              ? "Next"
              : "Submit"}
      </button>
      <p ref={statusRef} role="status" tabIndex={-1}>
        {message}
      </p>
    </form>
  );
}
export function QuixForm({
  id,
  pluginId = "quixforms",
  siteKey: providedSiteKey,
}: {
  id: string;
  pluginId?: string;
  siteKey?: string;
}) {
  const [form, setForm] = useState<Form>(),
    [siteKey, setSiteKey] = useState(providedSiteKey ?? ""),
    [error, setError] = useState("");
  const container = useRef<HTMLDivElement>(null),
    widget = useRef<{ api: Turnstile; id: string } | undefined>(undefined),
    token = useRef(""),
    attempt = useRef<{ key: string; body: string } | undefined>(undefined);
  useEffect(() => {
    const abort = new AbortController();
    setForm(undefined);
    setError("");
    attempt.current = undefined;
    fetch(
      "/_emdash/api/plugins/" + encodeURIComponent(pluginId) + "/definition?id=" + encodeURIComponent(id),
      { signal: abort.signal },
    )
      .then((r) => r.json())
      .then((r) => {
        if (!r.data?.ok) throw new Error();
        setForm({ ...r.data.form, notifications: [] });
        setSiteKey(
          r.data.captchaRequired === false
            ? ""
            : (providedSiteKey ?? r.data.siteKey ?? ""),
        );
      })
      .catch(() => {
        if (!abort.signal.aborted) setError("Form unavailable");
      });
    return () => abort.abort();
  }, [id, providedSiteKey, pluginId]);
  useEffect(() => {
    if (!form || !siteKey || !container.current) return;
    let disposed = false;
    let current: { api: Turnstile; id: string } | undefined;
    loadTurnstile()
      .then((api) => {
        if (disposed || !container.current) return;
        current = {
          api,
          id: api.render(container.current, {
            sitekey: siteKey,
            action: "quixforms",
            callback: (value) => {
              token.current = value;
              setError("");
            },
            "expired-callback": () => {
              token.current = "";
            },
            "error-callback": () => {
              token.current = "";
              setError("Bot check failed. Please retry.");
            },
          }),
        };
        widget.current = current;
      })
      .catch((e) => {
        if (!disposed) setError(e.message);
      });
    return () => {
      disposed = true;
      token.current = "";
      if (current) current.api.remove(current.id);
      widget.current = undefined;
    };
  }, [form, siteKey]);
  if (!form) {
    if (typeof window === "undefined") return null;
    return <p role="status">{error || "Loading form…"}</p>;
  }
  return (
    <FormView
      key={pluginId + ":" + id}
      form={form}
      onSubmit={async (values) => {
        if (siteKey && !token.current)
          throw new Error("Please complete the bot check.");
        const body = JSON.stringify(values);
        if (!attempt.current || attempt.current.body !== body)
          attempt.current = { body, key: crypto.randomUUID() };
        try {
          const response = await fetch(
            "/_emdash/api/plugins/" + encodeURIComponent(pluginId) + "/submit",
            {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                "X-EmDash-Request": "1",
              },
              body: JSON.stringify({
                id,
                values,
                key: attempt.current.key,
                token: token.current,
                website: "",
              }),
            },
          );
          const result = await response.json();
          if (!response.ok || !result.data?.ok) {
            const code = result.data?.error;
            if (code === "VALIDATION" && result.data?.errors) {
              const failure = new Error("Please check your answers.");
              (failure as Error & { fieldErrors?: Record<string, string> }).fieldErrors =
                result.data.errors;
              throw failure;
            }
            throw new Error(
              code === "RATE_LIMIT"
                ? "Too many attempts. Please wait a minute."
                : code === "VALIDATION"
                  ? "Please check your answers. The form may have changed."
                  : code === "BOT_CHECK"
                    ? "Please complete a new bot check."
                    : "Unable to submit. Please try again.",
            );
          }
          return result.data.message;
        } finally {
          token.current = "";
          if (widget.current) widget.current.api.reset(widget.current.id);
        }
      }}
    >
      <div ref={container} />
      <p role="status">{error}</p>
    </FormView>
  );
}
