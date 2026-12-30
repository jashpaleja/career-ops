"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowDown, ArrowUp, ChevronsUpDown, Download } from "lucide-react";
import { CompanyLogo } from "@/components/company-logo";
import { CopyText } from "@/components/copy-text";
import { useT } from "@/components/i18n-provider";
import { GmailButton, ProfileLink } from "@/components/pipeline/network-panel";
import { filterContacts, sortContacts, type ContactColumn, type ContactRow } from "@/lib/contacts.mjs";

const cell = "px-4 py-2.5 align-middle";

/** Every contact found for any job, with filters and sortable columns. The download has all of them, whatever is filtered. */
export function ContactsTable({ rows, yourEmail }: { rows: ContactRow[]; yourEmail: string }) {
  const t = useT();
  const [filters, setFilters] = useState({ name: "", position: "", company: "", email: "", domain: "", location: "" });
  const [sort, setSort] = useState<{ column: ContactColumn; dir: 1 | -1 }>({ column: "company", dir: 1 });
  const shown = sortContacts(filterContacts(rows, filters), sort.column, sort.dir);
  const fields: [keyof typeof filters, string][] = [
    ["name", t("Name")],
    ["position", t("Position")],
    ["company", t("Company")],
    ["email", t("Email")],
    ["domain", t("Company domain")],
    ["location", t("Location")],
  ];
  const columns: [ContactColumn, string][] = [...fields, ["jobs", t("Found for")]];
  return (
    <>
      <div className="flex flex-wrap items-end gap-3">
        <div>
          <h1 className="font-display text-2xl tracking-tight text-landing">{t("Contacts")}</h1>
          <p className="mt-1 text-sm text-muted">{t("Everyone the Network searches found, once per company.")}</p>
        </div>
        {rows.length > 0 && (
          <a
            href="/api/contacts"
            download
            title={t("Download all contacts as an Excel file")}
            className="ml-auto inline-flex items-center justify-center gap-1.5 rounded-full border border-brand/40 px-4 py-1.5 text-sm font-medium text-brand-text transition-colors hover:bg-brand-soft max-sm:min-h-[44px]"
          >
            <Download className="size-4" /> {t("Download")}
          </a>
        )}
      </div>
      {rows.length === 0 ? (
        <p className="mt-10 text-center text-sm text-muted">{t("No contacts yet. Open a job in the pipeline and press Network to find people at that company.")}</p>
      ) : (
        <>
          <div className="mt-6 grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {fields.map(([key, label]) => (
              <label key={key} className="text-xs text-muted">
                {label}
                <input
                  type="search"
                  value={filters[key]}
                  onChange={(e) => setFilters({ ...filters, [key]: e.target.value })}
                  className="mt-1 h-9 w-full rounded-md border border-border bg-transparent px-3 text-sm text-foreground outline-none focus-visible:border-brand"
                />
              </label>
            ))}
          </div>
          <p role="status" className="mt-4 text-xs tabular-nums text-faint">
            {shown.length === rows.length ? t.n(rows.length, "{n} contact", "{n} contacts") : t("{shown} of {total} contacts", { shown: shown.length, total: rows.length })}
          </p>
          <div className="mt-2 overflow-x-auto rounded-2xl border border-border">
            <table className="w-full min-w-[60rem] text-left text-sm">
              <thead className="border-b border-border text-xs text-faint">
                <tr>
                  {columns.map(([column, label]) => {
                    const active = sort.column === column;
                    const Icon = !active ? ChevronsUpDown : sort.dir === 1 ? ArrowUp : ArrowDown;
                    return (
                      <th key={column} scope="col" aria-sort={active ? (sort.dir === 1 ? "ascending" : "descending") : "none"} className="p-0 font-medium">
                        <button
                          type="button"
                          onClick={() => setSort({ column, dir: active && sort.dir === 1 ? -1 : 1 })}
                          className={`flex w-full cursor-pointer select-none items-center gap-1 whitespace-nowrap px-4 py-2.5 text-left hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand ${active ? "text-foreground" : ""}`}
                        >
                          {label} <Icon className="size-3 shrink-0" aria-hidden="true" />
                        </button>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {shown.map((r) => (
                  <tr key={`${r.company}|${r.name}|${r.linkedin}`} className="hover:bg-surface-hover">
                    <td className={cell}>
                      <span className="inline-flex items-center gap-1 font-medium text-foreground">{r.name} <ProfileLink person={r} company={r.company} /></span>
                    </td>
                    <td className={`${cell} text-muted`}>{r.title}</td>
                    <td className={cell}><span className="inline-flex items-center gap-2 text-foreground"><CompanyLogo name={r.company} size={20} /> {r.company}</span></td>
                    <td className={cell}>
                      {r.email ? (
                        <span className="inline-flex items-center gap-1"><CopyText text={r.email} /> <GmailButton email={r.email} authuser={yourEmail} label={t("Write to {email} in Gmail and copy the address", { email: r.email })} /></span>
                      ) : r.possible.length > 0 ? (
                        <GmailButton guessed email={r.possible.join(", ")} authuser={yourEmail} label={t.n(r.possible.length, "Write to {n} possible email for {name} in Gmail, in BCC, and copy it (guess)", "Write to {n} possible emails for {name} in Gmail, in BCC, and copy them (guesses)", { name: r.name })} />
                      ) : null}
                    </td>
                    <td className={cell}>{r.domain && <CopyText text={`@${r.domain}`} className="whitespace-nowrap" />}</td>
                    <td className={`${cell} text-muted`}>{r.location}</td>
                    <td className={`${cell} text-muted`}>
                      {r.jobs.map((j) => <Link key={j.href} href={j.href} className="block hover:text-brand-text hover:underline">{j.role || r.company}</Link>)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {shown.length === 0 && <p className="px-4 py-6 text-center text-sm text-muted">{t("No contact matches these filters.")}</p>}
          </div>
        </>
      )}
    </>
  );
}
