"use client";

import { startTransition, useActionState, useEffect, useState, type ReactNode } from "react";
import { toast } from "sonner";
import type { ServerSetting } from "@/app/lib/admin-client";
import { Badge, buttonClass, CAPTION_CLASS, CHECKBOX_CLASS, cx, INPUT_CLASS, LABEL_CLASS } from "@/app/components/ui";
import { saveSettingsAction, type SaveState } from "./actions";
import { choiceLabel, copyFor, FLAG_VALUE } from "./copy";

type Changes = Record<string, string | null>;

/** What a field holds before saving: its text, and for a secret or hidden value whether to remove it. */
interface Draft {
  text: string;
  remove: boolean;
}

/** A switch or choice as the form compares it: the server takes `0`, `No` or `TLS` as well. */
function normalize(setting: ServerSetting, text: string): string {
  const trimmed = text.trim();
  if (setting.kind === "flag") return FLAG_VALUE[trimmed.toLowerCase()] ?? trimmed;
  if (setting.kind === "choice") return trimmed.toLowerCase();
  return trimmed;
}

function initialDraft(setting: ServerSetting): Draft {
  const text = setting.kind === "secret" || setting.source === "env" ? "" : normalize(setting, setting.value ?? "");
  return { text, remove: false };
}

/** The changes to send, key to value, `null` removing the saved value. Unchanged fields are left out. */
export function changesOf(settings: ServerSetting[], drafts: Record<string, Draft>): Changes {
  const changes: Changes = {};
  for (const setting of settings) {
    const draft = drafts[setting.key];
    if (!draft) continue;
    if (setting.source === "env") {
      if (setting.shadowed && draft.remove) changes[setting.key] = null;
      continue;
    }
    if (setting.kind === "secret") {
      if (draft.text !== "") changes[setting.key] = draft.text;
      else if (draft.remove && setting.set) changes[setting.key] = null;
      continue;
    }
    const next = normalize(setting, draft.text);
    if (next !== normalize(setting, setting.value ?? "")) changes[setting.key] = next === "" ? null : next;
  }
  return changes;
}

/**
 * One group's form. The save state lives here; the fields below are rebuilt from what the server
 * reports only after this form saved, so an error keeps the admin's edits and the other group's
 * form keeps its own.
 */
export function SettingsForm({
  settings,
  secretsAvailable,
  note,
  sections,
}: {
  settings: ServerSetting[];
  secretsAvailable: boolean;
  /** Shown beside the save button, e.g. that a test email goes out first. */
  note?: ReactNode;
  /** Splits the fields under small headings, in this order; a key in none goes first. */
  sections?: { title: string; keys: string[] }[];
}) {
  const [state, save, pending] = useActionState<SaveState, Changes>(saveSettingsAction, {
    error: null,
    errorKey: null,
    savedAt: null,
  });
  useEffect(() => {
    if (state.savedAt) toast.success("Settings saved");
  }, [state.savedAt]);

  return (
    <SettingsFields
      key={state.savedAt ?? 0}
      settings={settings}
      secretsAvailable={secretsAvailable}
      note={note}
      sections={sections}
      pending={pending}
      error={state.error}
      errorKey={state.errorKey}
      onSave={(changes) => startTransition(() => save(changes))}
    />
  );
}

function SettingsFields({
  settings,
  secretsAvailable,
  note,
  sections,
  pending,
  error,
  errorKey,
  onSave,
}: {
  settings: ServerSetting[];
  secretsAvailable: boolean;
  note?: ReactNode;
  sections?: { title: string; keys: string[] }[];
  pending: boolean;
  error: string | null;
  errorKey: string | null;
  onSave: (changes: Changes) => void;
}) {
  const [drafts, setDrafts] = useState<Record<string, Draft>>(() =>
    Object.fromEntries(settings.map((s) => [s.key, initialDraft(s)])),
  );
  const changes = changesOf(settings, drafts);
  const changed = Object.keys(changes).length;
  const update = (key: string, patch: Partial<Draft>) => setDrafts((d) => ({ ...d, [key]: { ...d[key], ...patch } }));

  const field = (setting: ServerSetting) => (
    <SettingField
      key={setting.key}
      setting={setting}
      draft={drafts[setting.key]}
      secretsAvailable={secretsAvailable}
      invalid={errorKey === setting.key}
      onChange={(patch) => update(setting.key, patch)}
    />
  );
  const inSection = (key: string) => sections?.some((section) => section.keys.includes(key)) ?? false;
  const loose = settings.filter((s) => !inSection(s.key));

  return (
    <form
      className="space-y-6"
      onSubmit={(e) => {
        e.preventDefault();
        if (changed > 0) onSave(changes);
      }}
    >
      <fieldset disabled={pending} className="space-y-6">
        {loose.length > 0 && <div className="space-y-5">{loose.map(field)}</div>}
        {sections?.map((section) => {
          const fields = settings.filter((s) => section.keys.includes(s.key));
          return fields.length === 0 ? null : (
            <fieldset key={section.title} className="space-y-5 border-t border-line pt-5">
              <legend className={cx(CAPTION_CLASS, "pr-3")}>{section.title}</legend>
              {fields.map(field)}
            </fieldset>
          );
        })}
      </fieldset>
      {error && (
        <p role="alert" className="text-sm text-red-300">
          {error}
        </p>
      )}
      <div className="flex flex-col sm:flex-row sm:items-center gap-3 border-t border-line pt-5">
        <button type="submit" disabled={pending || changed === 0} className={buttonClass("primary", "md")}>
          {pending ? "Saving…" : changed > 1 ? `Save ${changed} changes` : "Save"}
        </button>
        {note && <p className="text-xs text-zinc-500">{note}</p>}
      </div>
    </form>
  );
}

function SettingField({
  setting,
  draft,
  secretsAvailable,
  invalid,
  onChange,
}: {
  setting: ServerSetting;
  draft: Draft;
  secretsAvailable: boolean;
  invalid: boolean;
  onChange: (patch: Partial<Draft>) => void;
}) {
  const copy = copyFor(setting.key);
  const id = `setting-${setting.key}`;
  const fromEnv = setting.source === "env";
  const secret = setting.kind === "secret";
  const locked = fromEnv || (secret && !secretsAvailable);
  const fallback = `Default: ${copy.fallback}`;

  const hints: { id: string; text: ReactNode; className?: string }[] = [];
  if (copy.description) hints.push({ id: `${id}-about`, text: copy.description });
  if (fromEnv) {
    hints.push({
      id: `${id}-env`,
      className: "text-zinc-500",
      text: (
        <>
          Set as <span className="font-mono">{setting.key}</span> in the server&apos;s environment, which always wins.
          Remove it there to manage it here.
        </>
      ),
    });
  } else if (secret && setting.set) {
    hints.push({ id: `${id}-saved`, className: "text-zinc-500", text: "One is saved. It is never shown again." });
  }
  if (secret && !secretsAvailable && !fromEnv) {
    hints.push({
      id: `${id}-key`,
      className: "text-amber-200/80",
      text: "The server needs TOTP_ENC_KEY in its environment before it can store this.",
    });
  }
  const common = {
    id,
    disabled: locked,
    "aria-invalid": invalid || undefined,
    "aria-describedby": hints.map((h) => h.id).join(" ") || undefined,
  };

  let control: ReactNode;
  if (setting.kind === "flag" || setting.kind === "choice") {
    const options = setting.kind === "flag" ? ["true", "false"] : (setting.options ?? []);
    const label = (o: string) =>
      setting.kind === "flag" ? (FLAG_VALUE[o.trim().toLowerCase()] === "false" ? "Off" : "On") : choiceLabel(o);
    control = (
      <select
        {...common}
        value={fromEnv ? "" : draft.text}
        onChange={(e) => onChange({ text: e.target.value })}
        className={cx(INPUT_CLASS, "sm:w-64")}
      >
        <option value="">{fromEnv ? label(setting.value ?? "") : fallback}</option>
        {!fromEnv &&
          options.map((o) => (
            <option key={o} value={o}>
              {label(o)}
            </option>
          ))}
      </select>
    );
  } else {
    let placeholder = copy.placeholder ?? fallback;
    if (secret) {
      if (fromEnv) placeholder = "Set in the environment";
      else if (!setting.set) placeholder = "Not set";
      else placeholder = locked ? "Saved" : "Saved. Type a new one to replace it";
    }
    control = (
      <input
        {...common}
        type={secret ? "password" : "text"}
        inputMode={setting.kind === "number" ? "numeric" : undefined}
        autoComplete={secret ? "new-password" : "off"}
        data-1p-ignore={secret || undefined}
        data-lpignore={secret ? "true" : undefined}
        value={fromEnv && !secret ? (setting.value ?? "") : draft.text}
        placeholder={placeholder}
        onChange={(e) => onChange({ text: e.target.value, remove: false })}
        className={cx(INPUT_CLASS, setting.kind === "number" ? "sm:w-40" : "sm:max-w-md", "font-mono")}
      />
    );
  }

  return (
    <div>
      <div className="flex items-center gap-2 mb-1.5">
        <label htmlFor={id} className={cx(LABEL_CLASS, "mb-0")}>
          {copy.label}
        </label>
        <SourceBadge setting={setting} />
      </div>
      {control}
      {hints.map((hint) => (
        <p key={hint.id} id={hint.id} className={cx("text-xs text-zinc-600 mt-1.5", hint.className)}>
          {hint.text}
        </p>
      ))}
      {((fromEnv && setting.shadowed) || (secret && setting.source === "database")) && (
        <label className="flex items-center gap-2 text-xs text-zinc-400 mt-2">
          <input
            type="checkbox"
            className={CHECKBOX_CLASS}
            checked={draft.remove}
            onChange={(e) => onChange({ remove: e.target.checked, text: "" })}
          />
          {fromEnv ? "Remove the value saved here, which the environment hides" : "Remove the saved value"}
        </label>
      )}
    </div>
  );
}

function SourceBadge({ setting }: { setting: ServerSetting }) {
  if (setting.source === "env") return <Badge tone="amber">environment</Badge>;
  if (setting.source === "database") return <Badge tone="cyan">saved here</Badge>;
  return null;
}
