'use client';

import React, { useMemo, useState } from 'react';
import {
  Check,
  ChevronRight,
  FilePlus2,
  FileText,
  LayoutTemplate,
  Mail,
  Search,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input, Label, Textarea } from '@/components/ui/input-primitives';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useBuildX } from '@/context/BuildXContext';
import {
  EMAIL_TEMPLATE_CATEGORIES,
  filterEmailTemplates,
  formatFormalEmailForRecipient,
  validateEmailTemplateInput,
} from '@/lib/analytics';
import type { EmailTemplate, EmailTemplateCategory } from '@/types/buildx';

export type TemplateDispatchTarget = 'single' | 'bulk' | 'external-bulk';

type TemplateSectionView = 'existing' | 'create';

export function EmailTemplatesPanel({
  senderName,
  senderEmail,
  onUseTemplate,
}: {
  senderName: string;
  senderEmail: string;
  onUseTemplate: (template: EmailTemplate, target: TemplateDispatchTarget) => void;
}) {
  const { state, createEmailTemplate, deleteEmailTemplate } = useBuildX();
  const templates = useMemo(() => state.emailTemplates ?? [], [state.emailTemplates]);
  const platformName = state.settings.general.platformName;

  const [sectionView, setSectionView] = useState<TemplateSectionView>('existing');
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  // Create template form state
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<EmailTemplateCategory>('Academic Notice');
  const [description, setDescription] = useState('');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  // Dispatch mode chooser modal
  const [templateToUse, setTemplateToUse] = useState<EmailTemplate | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const filteredTemplates = useMemo(
    () => filterEmailTemplates(templates, searchQuery, categoryFilter),
    [templates, searchQuery, categoryFilter],
  );

  const activeTemplate = useMemo(() => {
    if (selectedId) {
      const explicit = filteredTemplates.find((t) => t.id === selectedId);
      if (explicit) return explicit;
    }
    return filteredTemplates[0] ?? null;
  }, [filteredTemplates, selectedId]);

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateEmailTemplateInput({
      title,
      category,
      subject,
      body,
    });
    if (!validation.valid) {
      setErrors(validation.errors);
      return;
    }

    setSaving(true);
    const res = await createEmailTemplate({
      title,
      category,
      description,
      subject,
      body,
    });
    setSaving(false);

    if (!res.ok) {
      if (res.errors) setErrors(res.errors);
      return;
    }

    setTitle('');
    setCategory('Academic Notice');
    setDescription('');
    setSubject('');
    setBody('');
    setErrors({});
    setSearchQuery('');
    setCategoryFilter('All');
    if (res.template) {
      setSelectedId(res.template.id);
    }
    setSectionView('existing');
  };

  const handleDeleteTemplate = async (tpl: EmailTemplate) => {
    setDeletingId(tpl.id);
    const ok = await deleteEmailTemplate(tpl.id);
    setDeletingId(null);
    if (ok && selectedId === tpl.id) {
      setSelectedId(null);
    }
  };

  const dispatchChoices: {
    target: TemplateDispatchTarget;
    label: string;
    description: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    {
      target: 'single',
      label: 'Targeted Recipients',
      description: 'Pick individual students, HODs, or principals from the institutional directory.',
      icon: Mail,
    },
    {
      target: 'bulk',
      label: 'Bulk Mail',
      description: 'Broadcast to role, department, account status, or project groups with role formatting.',
      icon: Users,
    },
    {
      target: 'external-bulk',
      label: 'External Bulk Mail',
      description: 'Upload any document to extract external email addresses and send solely to them.',
      icon: Upload,
    },
  ];

  return (
    <>
      <Card id="email-templates" className="shadow-none">
        <CardHeader className="border-b border-slate-100 pb-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle className="flex items-center gap-2 text-base font-semibold text-slate-900">
                <LayoutTemplate className="h-4 w-4 text-[var(--bx-accent)]" />
                Email Templates
              </CardTitle>
              <CardDescription className="text-xs">
                Browse reusable institutional templates or create new ones, then apply any template
                to Targeted Recipients, Bulk Mail, or External Bulk Mail.
              </CardDescription>
            </div>

            <div
              role="tablist"
              aria-label="Template workspace views"
              className="inline-flex w-full shrink-0 items-center gap-1 rounded-xl border border-[var(--bx-accent-border)] bg-slate-50/70 p-1 sm:w-auto"
            >
              <button
                type="button"
                role="tab"
                aria-selected={sectionView === 'existing'}
                onClick={() => setSectionView('existing')}
                className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium whitespace-nowrap transition-colors sm:flex-initial cursor-pointer ${
                  sectionView === 'existing'
                    ? 'bg-white text-[var(--bx-accent-soft-text)] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <FileText className="h-3.5 w-3.5" />
                <span>Existing Templates</span>
                <span className="ml-0.5 font-mono text-[11px] tabular-nums text-slate-500">
                  ({templates.length})
                </span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={sectionView === 'create'}
                onClick={() => setSectionView('create')}
                className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium whitespace-nowrap transition-colors sm:flex-initial cursor-pointer ${
                  sectionView === 'create'
                    ? 'bg-white text-[var(--bx-accent-soft-text)] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <FilePlus2 className="h-3.5 w-3.5" />
                <span>Create Template</span>
              </button>
            </div>
          </div>
        </CardHeader>

        {sectionView === 'existing' ? (
          <CardContent className="space-y-4 pt-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-1 flex-col gap-2.5 sm:flex-row sm:items-center">
                <div className="relative flex-1 sm:max-w-xs">
                  <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <Input
                    type="search"
                    aria-label="Search email templates"
                    placeholder="Search templates by name, subject, or keyword..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-8 text-xs"
                  />
                </div>

                <div className="w-full sm:w-52">
                  <Select
                    value={categoryFilter}
                    onValueChange={(v) => v && setCategoryFilter(v)}
                  >
                    <SelectTrigger aria-label="Filter by template category" className="w-full text-xs">
                      <SelectValue>
                        {categoryFilter === 'All' ? 'All categories' : categoryFilter}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="All">All categories</SelectItem>
                      {EMAIL_TEMPLATE_CATEGORIES.map((cat) => (
                        <SelectItem key={cat} value={cat}>
                          {cat}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <Button
                type="button"
                onClick={() => setSectionView('create')}
                className="bx-accent-btn gap-1.5 whitespace-nowrap shrink-0 text-xs"
              >
                <FilePlus2 className="h-3.5 w-3.5" />
                New template
              </Button>
            </div>

            {filteredTemplates.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/50 px-6 py-10 text-center">
                <LayoutTemplate className="mx-auto h-7 w-7 text-slate-400" />
                <p className="mt-3 text-sm font-semibold text-slate-900">
                  {templates.length === 0
                    ? 'No email templates created yet'
                    : 'No matching templates found'}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {templates.length === 0
                    ? 'Create your first reusable email template to speed up targeted and bulk outreach.'
                    : 'Try clearing your search query or switching to All categories.'}
                </p>
                <div className="mt-4 flex justify-center gap-2">
                  {templates.length > 0 && (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => {
                        setSearchQuery('');
                        setCategoryFilter('All');
                      }}
                      className="text-xs"
                    >
                      Reset filters
                    </Button>
                  )}
                  <Button
                    type="button"
                    onClick={() => setSectionView('create')}
                    className="bx-accent-btn gap-1.5 text-xs"
                  >
                    <FilePlus2 className="h-3.5 w-3.5" />
                    Create template
                  </Button>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                {/* Template Directory List */}
                <div className="space-y-2 lg:col-span-5">
                  {filteredTemplates.map((tpl) => {
                    const isSelected = activeTemplate?.id === tpl.id;
                    return (
                      <div
                        key={tpl.id}
                        className={`rounded-xl border p-3.5 transition-colors ${
                          isSelected
                            ? 'border-[var(--bx-accent-border)] bg-[var(--bx-surface-tint)]'
                            : 'border-slate-200 bg-white hover:border-slate-300'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => setSelectedId(tpl.id)}
                          className="w-full text-left cursor-pointer"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-sm font-semibold leading-snug text-slate-900">
                              {tpl.title}
                            </p>
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                            <span className="font-medium text-[var(--bx-accent-soft-text)]">
                              {tpl.category}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">{tpl.updatedAt}</span>
                          </div>
                          <p className="mt-2 truncate text-xs text-slate-600">{tpl.subject}</p>
                        </button>

                        <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
                          <span className="text-[11px] text-slate-500">
                            By {tpl.createdBy}
                          </span>
                          <Button
                            type="button"
                            size="sm"
                            variant={isSelected ? 'default' : 'outline'}
                            onClick={() => {
                              setSelectedId(tpl.id);
                              setTemplateToUse(tpl);
                            }}
                            className={
                              isSelected
                                ? 'bx-accent-btn h-7 gap-1 px-2.5 text-[11px] whitespace-nowrap'
                                : 'bx-accent-outline-btn h-7 gap-1 px-2.5 text-[11px] whitespace-nowrap'
                            }
                          >
                            <Check className="h-3 w-3" />
                            Use this template
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Selected Template Preview & Primary Action */}
                {activeTemplate && (
                  <div className="lg:col-span-7">
                    <div className="flex h-full flex-col justify-between rounded-xl border border-slate-200 bg-white p-5">
                      <div className="space-y-4">
                        <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-start sm:justify-between">
                          <div className="min-w-0">
                            <h2 className="font-display text-lg font-bold tracking-tight text-slate-900">
                              {activeTemplate.title}
                            </h2>
                            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                              <span className="font-medium text-[var(--bx-accent-soft-text)]">
                                {activeTemplate.category}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span>Created by {activeTemplate.createdBy}</span>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono tabular-nums">
                                {activeTemplate.createdAt}
                              </span>
                            </div>
                            {activeTemplate.description && (
                              <p className="mt-2 text-xs leading-relaxed text-slate-600">
                                {activeTemplate.description}
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="space-y-3">
                          <div>
                            <p className="text-xs font-medium text-slate-500">Email subject</p>
                            <p className="mt-1 rounded-lg border border-slate-200 bg-slate-50/70 px-3.5 py-2 text-xs font-semibold text-slate-900">
                              {activeTemplate.subject}
                            </p>
                          </div>

                          <div>
                            <p className="text-xs font-medium text-slate-500">Message body</p>
                            <pre className="mt-1 max-h-64 overflow-y-auto whitespace-pre-wrap rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 font-sans text-xs leading-relaxed text-slate-800">
                              {activeTemplate.body}
                            </pre>
                          </div>
                        </div>
                      </div>

                      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                        <Button
                          type="button"
                          variant="outline"
                          disabled={deletingId === activeTemplate.id}
                          onClick={() => void handleDeleteTemplate(activeTemplate)}
                          className="gap-1.5 border-rose-200 bg-white text-xs text-rose-700 hover:bg-rose-50 hover:text-rose-800 whitespace-nowrap"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          {deletingId === activeTemplate.id ? 'Removing…' : 'Delete template'}
                        </Button>

                        <Button
                          type="button"
                          onClick={() => setTemplateToUse(activeTemplate)}
                          className="bx-accent-btn gap-1.5 text-xs whitespace-nowrap"
                        >
                          <Check className="h-3.5 w-3.5" />
                          Use this template
                        </Button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </CardContent>
        ) : (
          <form onSubmit={handleCreateSubmit} noValidate>
            <CardContent className="grid grid-cols-1 gap-6 pt-5 lg:grid-cols-12">
              <div className="space-y-4 lg:col-span-7">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="tpl-title" className="text-xs">
                      Template name
                    </Label>
                    <Input
                      id="tpl-title"
                      type="text"
                      placeholder="e.g. Semester Lab Clearance Notice"
                      value={title}
                      onChange={(e) => {
                        setTitle(e.target.value);
                        if (errors.title) setErrors((prev) => ({ ...prev, title: '' }));
                      }}
                      aria-invalid={Boolean(errors.title)}
                    />
                    {errors.title && (
                      <p className="text-xs font-medium text-rose-600">{errors.title}</p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="tpl-category" className="text-xs">
                      Category
                    </Label>
                    <Select
                      value={category}
                      onValueChange={(v) => {
                        if (v) {
                          setCategory(v as EmailTemplateCategory);
                          if (errors.category) setErrors((prev) => ({ ...prev, category: '' }));
                        }
                      }}
                    >
                      <SelectTrigger id="tpl-category" className="w-full text-xs">
                        <SelectValue>{category}</SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        {EMAIL_TEMPLATE_CATEGORIES.map((cat) => (
                          <SelectItem key={cat} value={cat}>
                            {cat}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {errors.category && (
                      <p className="text-xs font-medium text-rose-600">{errors.category}</p>
                    )}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="tpl-description" className="text-xs">
                    Short description (optional)
                  </Label>
                  <Input
                    id="tpl-description"
                    type="text"
                    placeholder="When should admins use this template?"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="tpl-subject" className="text-xs">
                    Email subject
                  </Label>
                  <Input
                    id="tpl-subject"
                    type="text"
                    placeholder="Enter reusable email subject line"
                    value={subject}
                    onChange={(e) => {
                      setSubject(e.target.value);
                      if (errors.subject) setErrors((prev) => ({ ...prev, subject: '' }));
                    }}
                    aria-invalid={Boolean(errors.subject)}
                  />
                  {errors.subject && (
                    <p className="text-xs font-medium text-rose-600">{errors.subject}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="tpl-body" className="text-xs">
                    Message body
                  </Label>
                  <Textarea
                    id="tpl-body"
                    rows={7}
                    placeholder="Write the reusable email content. BuildX adds formal greetings automatically when sent."
                    value={body}
                    onChange={(e) => {
                      setBody(e.target.value);
                      if (errors.body) setErrors((prev) => ({ ...prev, body: '' }));
                    }}
                    aria-invalid={Boolean(errors.body)}
                  />
                  {errors.body && (
                    <p className="text-xs font-medium text-rose-600">{errors.body}</p>
                  )}
                </div>
              </div>

              <div className="lg:col-span-5">
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                  <p className="text-xs font-semibold text-slate-900">Template Live Preview</p>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    Previewed from <span className="font-medium text-slate-700">{senderName}</span>{' '}
                    &lt;<span className="font-mono">{senderEmail}</span>&gt;
                  </p>
                  <pre className="mt-3 max-h-80 overflow-y-auto whitespace-pre-wrap rounded-lg border border-slate-200 bg-white p-3.5 font-sans text-xs leading-relaxed text-slate-800">
                    {formatFormalEmailForRecipient(
                      {
                        name: 'Recipient Name',
                        email: 'recipient@buildx.edu',
                        role: 'Student',
                        departmentCode: 'CSE',
                        institution: platformName,
                      },
                      {
                        subject,
                        body,
                        senderName,
                        platformName,
                      },
                    )}
                  </pre>
                </div>
              </div>
            </CardContent>

            <CardFooter className="flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
              <p className="text-[11px] text-slate-500">
                Saved templates are immediately added to Existing Templates for reuse.
              </p>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setErrors({});
                    setSectionView('existing');
                  }}
                  className="bg-white text-xs"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={saving}
                  className="bx-accent-btn gap-1.5 text-xs whitespace-nowrap"
                >
                  <FilePlus2 className="h-3.5 w-3.5" />
                  {saving ? 'Saving template…' : 'Save template'}
                </Button>
              </div>
            </CardFooter>
          </form>
        )}
      </Card>

      {/* Ask where to apply the chosen template */}
      <Dialog
        open={Boolean(templateToUse)}
        onOpenChange={(open) => !open && setTemplateToUse(null)}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Choose how to send this template</DialogTitle>
            <DialogDescription>
              Select whether to load{' '}
              <strong className="text-slate-900">
                &ldquo;{templateToUse?.title}&rdquo;
              </strong>{' '}
              into Targeted Recipients, Bulk Mail, or External Bulk Mail.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-2.5">
            {dispatchChoices.map((choice) => {
              const Icon = choice.icon;
              return (
                <button
                  key={choice.target}
                  type="button"
                  onClick={() => {
                    if (!templateToUse) return;
                    const chosen = templateToUse;
                    setTemplateToUse(null);
                    onUseTemplate(chosen, choice.target);
                  }}
                  className="group flex w-full items-center gap-3.5 rounded-xl border border-slate-200 bg-white p-3.5 text-left transition-colors hover:border-[var(--bx-accent-border)] hover:bg-[var(--bx-surface-tint)] cursor-pointer"
                >
                  <span className="bx-accent-icon flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border">
                    <Icon className="h-4 w-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-xs font-semibold text-slate-900 group-hover:text-[var(--bx-accent-soft-text)]">
                      {choice.label}
                    </span>
                    <span className="mt-0.5 block text-[11px] leading-snug text-slate-500">
                      {choice.description}
                    </span>
                  </span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-[var(--bx-accent)]" />
                </button>
              );
            })}
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setTemplateToUse(null)}>
              Cancel
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
