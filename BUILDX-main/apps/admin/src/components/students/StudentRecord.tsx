'use client';

import * as React from 'react';

type Row = Record<string, unknown>;
type Payload = {
  note?: string;
  error?: string;
  profile?: Row;
  education?: Row[];
  skills?: Row[];
  interests?: Row[];
  links?: Row[];
  certifications?: Row[];
  achievements?: Row[];
  projects?: Row[];
  events?: Row[];
  certificates?: Row[];
  organizations?: Row[];
  failed?: string[];
};

const text = (v: unknown) => (v === null || v === undefined ? '' : String(v));
const line = (...parts: unknown[]) => parts.map(text).filter(Boolean).join(' · ');

/** Student-entered URLs: only http(s) ever becomes a clickable link. */
function ExternalLink({ url, label }: { url: unknown; label?: string }) {
  const raw = text(url).trim();
  if (!raw) return null;
  const href = /^https?:\/\//i.test(raw) ? raw : /^[\w-]+(\.[\w-]+)+(\/|$)/.test(raw) ? `https://${raw}` : null;
  if (!href) return <span className="break-all text-slate-600">{raw}</span>;
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="break-all font-medium text-[#1a73e8] hover:underline">
      {label || raw}
    </a>
  );
}

function Section({ title, rows, render }: { title: string; rows?: Row[]; render: (row: Row) => React.ReactNode }) {
  return (
    <section className="rounded-xl border border-slate-200 p-4">
      <h3 className="mb-2 text-sm font-bold text-slate-900">{title}</h3>
      {rows?.length ? (
        <ul className="divide-y divide-slate-100">
          {rows.map((row, i) => (
            <li key={i} className="space-y-0.5 py-2 first:pt-0 last:pb-0">{render(row)}</li>
          ))}
        </ul>
      ) : (
        <p className="text-slate-500">Not added yet</p>
      )}
    </section>
  );
}

function Chips({ title, items }: { title: string; items: string[] }) {
  return (
    <section className="rounded-xl border border-slate-200 p-4">
      <h3 className="mb-2 text-sm font-bold text-slate-900">{title}</h3>
      {items.length ? (
        <div className="flex flex-wrap gap-1.5">
          {items.map((item, i) => (
            <span key={i} className="rounded-full bg-[#e6f0ff] px-3 py-1 font-medium text-[#1d4ed8]">{item}</span>
          ))}
        </div>
      ) : (
        <p className="text-slate-500">Not added yet</p>
      )}
    </section>
  );
}

const Title = ({ children }: { children: React.ReactNode }) => <p className="font-semibold text-slate-900">{children}</p>;
const Meta = ({ children }: { children: React.ReactNode }) => <p className="text-slate-500">{children}</p>;

export function StudentRecord({ studentId }: { studentId: string }) {
  const [data, setData] = React.useState<Payload | null>(null);

  React.useEffect(() => {
    let active = true;
    fetch(`/api/students/${encodeURIComponent(studentId)}/overview`, { cache: 'no-store' })
      .then((res) => res.json() as Promise<Payload>)
      .then((body) => active && setData(body))
      .catch(() => active && setData({ error: 'Unable to load student details.' }));
    return () => {
      active = false;
    };
  }, [studentId]);

  if (!data) return <p className="text-xs text-slate-500">Loading profile…</p>;
  if (data.error || data.note) return <p className="text-xs text-slate-500">{data.error ?? data.note}</p>;
  const profile = data.profile ?? {};

  return (
    <div className="space-y-3 text-xs">
      {profile.headline ? <p className="text-sm font-medium text-slate-800">{text(profile.headline)}</p> : null}
      {data.failed?.length ? (
        <p className="text-rose-600">Could not load: {data.failed.join(', ')}</p>
      ) : null}
      <div className="flex flex-wrap gap-x-4 gap-y-1">
        <ExternalLink url={profile.linkedin_url} label="LinkedIn" />
        <ExternalLink url={profile.github_url} label="GitHub" />
        {data.links?.map((l, i) => <ExternalLink key={i} url={l.url} label={text(l.platform)} />)}
      </div>
      <section className="rounded-xl border border-slate-200 p-4">
        <h3 className="mb-1 text-sm font-bold text-slate-900">About</h3>
        <p className="whitespace-pre-wrap text-slate-700">{text(profile.bio) || 'Not added yet'}</p>
      </section>
      <Chips title="Skills" items={(data.skills ?? []).map((s) => line(s.skill_name, s.proficiency))} />
      <Section title="Education" rows={data.education} render={(e) => (
        <>
          <Title>{line(e.degree, e.program) || 'Education'}</Title>
          <Meta>{line(e.semester && `Semester ${text(e.semester)}`, [e.start_year, e.expected_graduation_year].filter(Boolean).join(' – '))}</Meta>
        </>
      )} />
      <Section title="Projects" rows={data.projects} render={(p) => (
        <>
          <Title>{text(p.title)}</Title>
          <Meta>{line(p.category, p.status)}</Meta>
          <p className="whitespace-pre-wrap text-slate-700">{text(p.description)}</p>
          <Meta>{Array.isArray(p.technologies) ? p.technologies.join(', ') : ''}</Meta>
          <div className="flex gap-3">
            <ExternalLink url={p.github_url} label="Code" />
            <ExternalLink url={p.demo_url} label="Demo" />
          </div>
        </>
      )} />
      <Section title="Licences & certifications" rows={data.certifications} render={(c) => (
        <>
          <Title>{text(c.certificate_name)}</Title>
          <Meta>{line(c.issuing_organization, c.issue_date, c.verification_status)}</Meta>
          <ExternalLink url={c.certificate_url} label="View credential" />
        </>
      )} />
      <Section title="Achievements" rows={data.achievements} render={(a) => (
        <>
          <Title>{text(a.title)}</Title>
          <Meta>{line(a.issuing_organization, a.achieved_on)}</Meta>
          <p className="text-slate-700">{text(a.description)}</p>
          <ExternalLink url={a.evidence_url} label="Evidence" />
        </>
      )} />
      <Chips title="Interests" items={(data.interests ?? []).map((x) => text(x.interest_name))} />
      <Section title="Organizations" rows={data.organizations} render={(o) => (
        <>
          <Title>{text(o.name) || 'Organization'}</Title>
          <Meta>{line(o.role, o.membership_status)}</Meta>
        </>
      )} />
      <Section title="BuildX events" rows={data.events} render={(e) => (
        <>
          <Title>{text(e.name) || 'Event'}</Title>
          <Meta>{text(e.registration_status)}</Meta>
        </>
      )} />
      <Section title="BuildX certificates" rows={data.certificates} render={(c) => (
        <>
          <Title>{text(c.certificate_title ?? c.title ?? c.certificate_number)}</Title>
          <Meta>{line(c.certificate_number, c.status, text(c.issued_at).slice(0, 10))}</Meta>
        </>
      )} />
    </div>
  );
}
