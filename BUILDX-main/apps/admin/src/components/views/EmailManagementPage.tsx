'use client';

import React, { useState, useSyncExternalStore } from 'react';
import {
  Inbox,
  LayoutTemplate,
  Mail,
  PenSquare,
  Send,
  Upload,
  Users,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@/components/ui/tabs';
import { BulkEmailPanel } from '@/components/settings/BulkEmailPanel';
import {
  EmailTemplatesPanel,
  type TemplateDispatchTarget,
} from '@/components/settings/EmailTemplatesPanel';
import { ExternalBulkEmailPanel } from '@/components/settings/ExternalBulkEmailPanel';
import { MailboxClientPanel } from '@/components/settings/MailboxClientPanel';
import { SingleEmailPanel } from '@/components/settings/SingleEmailPanel';
import { useBuildX } from '@/context/BuildXContext';
import {
  countMailboxFolders,
  getAllDirectoryRecipients,
} from '@/lib/analytics';
import {
  PageHeroBanner,
  SummaryStatCard,
} from '@/components/common/UiPrimitives';
import type { EmailTemplate } from '@/types/buildx';

type EmailTab = 'mailbox' | 'templates' | 'single' | 'bulk' | 'external-bulk';

interface EmailDraftState {
  subject: string;
  body: string;
  templateTitle: string | null;
}

const EMPTY_DRAFT: EmailDraftState = {
  subject: '',
  body: '',
  templateTitle: null,
};

function subscribeHash(cb: () => void) {
  window.addEventListener('hashchange', cb);
  return () => window.removeEventListener('hashchange', cb);
}

function getHashSnapshot(): EmailTab | null {
  const hash = window.location.hash;
  if (hash === '#external-bulk-mail') return 'external-bulk';
  if (hash === '#bulk-email') return 'bulk';
  if (hash === '#single-email') return 'single';
  if (hash === '#templates' || hash === '#email-templates') return 'templates';
  if (hash === '#mailbox') return 'mailbox';
  return null;
}

function getServerHashSnapshot(): EmailTab | null {
  return null;
}

export function EmailManagementPage({
  initialTab,
}: {
  initialTab?: EmailTab;
} = {}) {
  const { state, showToast } = useBuildX();

  const hashTab = useSyncExternalStore(
    subscribeHash,
    getHashSnapshot,
    getServerHashSnapshot,
  );

  const [tabOverride, setTabOverride] = useState<EmailTab | null>(null);
  const [composeTriggerSeq, setComposeTriggerSeq] = useState(0);

  const [singleDraft, setSingleDraft] = useState<EmailDraftState>(EMPTY_DRAFT);
  const [bulkDraft, setBulkDraft] = useState<EmailDraftState>(EMPTY_DRAFT);
  const [externalDraft, setExternalDraft] = useState<EmailDraftState>(EMPTY_DRAFT);

  const activeTab: EmailTab = tabOverride ?? hashTab ?? initialTab ?? 'mailbox';

  const emailSettings = state.settings.email;
  const directoryCount = getAllDirectoryRecipients(state).length;
  const mailboxCounts = countMailboxFolders(state.mailbox ?? []);
  const templateCount = state.emailTemplates?.length ?? 0;

  const handleUseTemplate = (
    template: EmailTemplate,
    target: TemplateDispatchTarget,
  ) => {
    const nextDraft: EmailDraftState = {
      subject: template.subject,
      body: template.body,
      templateTitle: template.title,
    };

    if (target === 'single') {
      setSingleDraft(nextDraft);
      setTabOverride('single');
      showToast(`Loaded "${template.title}" into Targeted Recipients.`);
    } else if (target === 'bulk') {
      setBulkDraft(nextDraft);
      setTabOverride('bulk');
      showToast(`Loaded "${template.title}" into Bulk Mail.`);
    } else {
      setExternalDraft(nextDraft);
      setTabOverride('external-bulk');
      showToast(`Loaded "${template.title}" into External Bulk Mail.`);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeroBanner
        title="Email Management"
        description="Communicate with students, HODs, and principals through institutional inbox threads, reusable templates, targeted emails, and bulk campaigns."
        illustrationSrc="/assets/icon_email_envelope.png"
        illustrationAlt="Email Management"
        actions={
          <>
            <Button
              type="button"
              variant="outline"
              onClick={() => setTabOverride('templates')}
              className="gap-1.5 bg-white text-xs"
            >
              <LayoutTemplate className="h-3.5 w-3.5" />
              Templates
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => setTabOverride('bulk')}
              className="gap-1.5 bg-white text-xs"
            >
              <Users className="h-3.5 w-3.5" />
              Bulk Email
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => setTabOverride('external-bulk')}
              className="gap-1.5 bg-white text-xs"
            >
              <Upload className="h-3.5 w-3.5" />
              External Bulk
            </Button>
            <Button
              type="button"
              onClick={() => {
                setTabOverride('mailbox');
                setComposeTriggerSeq((n) => n + 1);
              }}
              className="gap-1.5 text-xs font-semibold"
            >
              <PenSquare className="h-3.5 w-3.5" />
              Compose Email
            </Button>
          </>
        }
      />

      <section
        aria-label="Communication overview"
        className="grid grid-cols-2 gap-3.5 xl:grid-cols-4"
      >
        <SummaryStatCard
          label="Inbox Unread"
          value={mailboxCounts.inboxUnread}
          sublabel={`${mailboxCounts.inboxTotal} inbox · ${mailboxCounts.draftsTotal} drafts`}
          icon={Inbox}
          tone="blue"
          active={activeTab === 'mailbox'}
          onClick={() => setTabOverride('mailbox')}
        />
        <SummaryStatCard
          label="Directory Reach"
          value={directoryCount}
          sublabel="Students, HODs & Principals"
          icon={Users}
          tone="indigo"
          active={activeTab === 'bulk'}
          onClick={() => setTabOverride('bulk')}
        />
        <SummaryStatCard
          label="Reusable Templates"
          value={templateCount}
          sublabel="Quick dispatch layouts"
          icon={LayoutTemplate}
          tone="amber"
          active={activeTab === 'templates'}
          onClick={() => setTabOverride('templates')}
        />
        <SummaryStatCard
          label="Sent Campaigns"
          value={state.emailLogs.length}
          sublabel={emailSettings.senderEmail}
          icon={Send}
          tone="emerald"
        />
      </section>

      <Card className="overflow-hidden py-0">
        <Tabs
          value={activeTab}
          onValueChange={(v) => setTabOverride(v as EmailTab)}
        >
          <div className="px-5 pt-2">
            <TabsList>
              <TabsTrigger value="mailbox">
                <Inbox className="h-3.5 w-3.5" />
                Mailbox &amp; Sent
              </TabsTrigger>
              <TabsTrigger value="templates">
                <LayoutTemplate className="h-3.5 w-3.5" />
                Email Templates
                <span className="rounded-full bg-[#e6f0ff] px-2 py-0.5 text-[11px] font-semibold text-[#1d4ed8] tabular-nums">
                  {templateCount}
                </span>
              </TabsTrigger>
              <TabsTrigger value="single">
                <Mail className="h-3.5 w-3.5" />
                Targeted Recipients
              </TabsTrigger>
              <TabsTrigger value="bulk">
                <Users className="h-3.5 w-3.5" />
                Bulk Email
              </TabsTrigger>
              <TabsTrigger value="external-bulk">
                <Upload className="h-3.5 w-3.5" />
                External Bulk Mail
              </TabsTrigger>
            </TabsList>
          </div>

          <div className="p-5">
            <TabsContent value="mailbox" className="mt-0">
              <MailboxClientPanel
                senderName={emailSettings.senderName}
                senderEmail={emailSettings.senderEmail}
                composeTriggerSeq={composeTriggerSeq}
              />
            </TabsContent>

            <TabsContent value="templates" className="mt-0">
              <EmailTemplatesPanel
                senderName={emailSettings.senderName}
                senderEmail={emailSettings.senderEmail}
                onUseTemplate={handleUseTemplate}
              />
            </TabsContent>

            <TabsContent value="single" className="mt-0">
              <SingleEmailPanel
                senderName={emailSettings.senderName}
                senderEmail={emailSettings.senderEmail}
                smtpHost={emailSettings.smtpHost}
                subject={singleDraft.subject}
                body={singleDraft.body}
                onSubjectChange={(value) =>
                  setSingleDraft((prev) => ({ ...prev, subject: value }))
                }
                onBodyChange={(value) =>
                  setSingleDraft((prev) => ({ ...prev, body: value }))
                }
                appliedTemplateTitle={singleDraft.templateTitle}
                onDismissTemplate={() =>
                  setSingleDraft((prev) => ({ ...prev, templateTitle: null }))
                }
              />
            </TabsContent>

            <TabsContent value="bulk" className="mt-0">
              <BulkEmailPanel
                senderName={emailSettings.senderName}
                senderEmail={emailSettings.senderEmail}
                smtpHost={emailSettings.smtpHost}
                subject={bulkDraft.subject}
                body={bulkDraft.body}
                onSubjectChange={(value) =>
                  setBulkDraft((prev) => ({ ...prev, subject: value }))
                }
                onBodyChange={(value) =>
                  setBulkDraft((prev) => ({ ...prev, body: value }))
                }
                appliedTemplateTitle={bulkDraft.templateTitle}
                onDismissTemplate={() =>
                  setBulkDraft((prev) => ({ ...prev, templateTitle: null }))
                }
              />
            </TabsContent>

            <TabsContent value="external-bulk" className="mt-0">
              <ExternalBulkEmailPanel
                senderName={emailSettings.senderName}
                senderEmail={emailSettings.senderEmail}
                smtpHost={emailSettings.smtpHost}
                subject={externalDraft.subject}
                body={externalDraft.body}
                onSubjectChange={(value) =>
                  setExternalDraft((prev) => ({ ...prev, subject: value }))
                }
                onBodyChange={(value) =>
                  setExternalDraft((prev) => ({ ...prev, body: value }))
                }
                appliedTemplateTitle={externalDraft.templateTitle}
                onDismissTemplate={() =>
                  setExternalDraft((prev) => ({ ...prev, templateTitle: null }))
                }
              />
            </TabsContent>
          </div>
        </Tabs>
      </Card>
    </div>
  );
}
