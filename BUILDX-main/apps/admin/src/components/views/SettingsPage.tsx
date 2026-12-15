'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import {
  Bell,
  KeyRound,
  Mail,
  Plug,
  Settings2,
  ShieldCheck,
  Ticket,
  UserCheck,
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
import { Switch } from '@/components/ui/controls';
import { Input, Label } from '@/components/ui/input-primitives';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { PageHeroBanner } from '@/components/common/UiPrimitives';
import { AccountSessionCard } from '@/components/settings/AccountSessionCard';
import { useBuildX } from '@/context/BuildXContext';
import type { PlatformSettings } from '@/types/buildx';

type SettingsTab = 'general' | 'security' | 'notifications' | 'access' | 'integrations';

function GeneralSettingsCard({
  initialGeneral,
  onSave,
}: {
  initialGeneral: PlatformSettings['general'];
  onSave: (data: PlatformSettings['general']) => Promise<boolean>;
}) {
  const [general, setGeneral] = useState(initialGeneral);
  const [saving, setSaving] = useState(false);

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
      <Card className="lg:col-span-8">
        <CardHeader>
          <CardTitle className="font-display text-base font-bold text-slate-900">
            Institutional Identity
          </CardTitle>
          <CardDescription className="text-xs">
            Platform display name, primary contact address, and academic cycle settings.
          </CardDescription>
        </CardHeader>

        <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="set-plat" className="text-xs">
              Platform Name
            </Label>
            <Input
              id="set-plat"
              type="text"
              value={general.platformName}
              onChange={(e) => setGeneral((g) => ({ ...g, platformName: e.target.value }))}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="set-sup" className="text-xs">
              Contact / Support Email
            </Label>
            <Input
              id="set-sup"
              type="email"
              value={general.supportEmail}
              onChange={(e) => setGeneral((g) => ({ ...g, supportEmail: e.target.value }))}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="set-year" className="text-xs">
              Academic Year
            </Label>
            <Select
              value={general.academicYear}
              onValueChange={(v) => v && setGeneral((g) => ({ ...g, academicYear: v }))}
            >
              <SelectTrigger id="set-year" className="w-full">
                <SelectValue>{general.academicYear}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="2025-26">2025-26</SelectItem>
                <SelectItem value="2026-27">2026-27</SelectItem>
                <SelectItem value="2027-28">2027-28</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="set-tz" className="text-xs">
              Timezone
            </Label>
            <Select
              value={general.timezone}
              onValueChange={(v) => v && setGeneral((g) => ({ ...g, timezone: v }))}
            >
              <SelectTrigger id="set-tz" className="w-full">
                <SelectValue>{general.timezone}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="Asia/Kolkata">Asia/Kolkata</SelectItem>
                <SelectItem value="UTC">UTC</SelectItem>
                <SelectItem value="America/New_York">America/New_York</SelectItem>
                <SelectItem value="Europe/London">Europe/London</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="set-addr" className="text-xs">
              Institution Name / Campus Address
            </Label>
            <Input
              id="set-addr"
              type="text"
              value={general.institutionAddress}
              onChange={(e) =>
                setGeneral((g) => ({ ...g, institutionAddress: e.target.value }))
              }
            />
          </div>
        </CardContent>

        <CardFooter className="justify-end border-t border-slate-100 pt-4">
          <Button
            type="button"
            disabled={saving}
            onClick={async () => {
              setSaving(true);
              try {
                await onSave(general);
              } finally {
                setSaving(false);
              }
            }}
            className="text-xs"
          >
            {saving ? 'Saving…' : 'Save Changes'}
          </Button>
        </CardFooter>
      </Card>

      <div className="space-y-5 lg:col-span-4">
        <Card>
          <CardHeader>
            <CardTitle className="font-display text-sm font-bold text-slate-900">
              Platform Logo
            </CardTitle>
            <CardDescription className="text-xs">
              Displayed across the global Build-X shell
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex flex-col items-center justify-center rounded-xl border border-blue-200/70 bg-[#f6f9ff] px-5 py-6 text-center">
              <div className="flex items-center gap-2.5">
                <Image
                  src="/assets/brand_buildx_x_mark.png"
                  alt="Build-X Brand Logo"
                  width={44}
                  height={44}
                  className="h-11 w-11 object-contain"
                />
                <span className="font-display text-xl font-extrabold tracking-tight text-slate-900">
                  {general.platformName === 'BuildX' ? 'Build-X' : general.platformName}
                </span>
              </div>
              <p className="mt-3 text-[11px] text-slate-500">
                Active light-blue institutional palette
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function NotificationsSettingsCard({
  initialNotifications,
  onSave,
}: {
  initialNotifications: PlatformSettings['notifications'];
  onSave: (data: PlatformSettings['notifications']) => Promise<boolean>;
}) {
  const [notifications, setNotifications] = useState(initialNotifications);
  const [saving, setSaving] = useState(false);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="font-display text-base font-bold text-slate-900">
          Notification Routing
        </CardTitle>
        <CardDescription className="text-xs">
          Choose which events trigger institutional email and in-app notifications.
        </CardDescription>
      </CardHeader>

      <CardContent className="divide-y divide-slate-100">
        {[
          {
            key: 'newSubmissions' as const,
            title: 'New project submissions',
            desc: 'Notify reviewers when a student submits a project.',
          },
          {
            key: 'approvalDecisions' as const,
            title: 'Approval decisions',
            desc: 'Notify students when their project is approved, revised, or rejected.',
          },
          {
            key: 'newRegistrations' as const,
            title: 'New registrations',
            desc: 'Daily digest of new student accounts to admins.',
          },
        ].map((item) => (
          <div
            key={item.key}
            className="flex items-center justify-between gap-4 py-3.5 first:pt-0 last:pb-0"
          >
            <div>
              <p className="text-xs font-semibold text-slate-900">{item.title}</p>
              <p className="mt-0.5 text-xs text-slate-500">{item.desc}</p>
            </div>
            <Switch
              checked={notifications[item.key]}
              onCheckedChange={(next) =>
                setNotifications((n) => ({ ...n, [item.key]: next }))
              }
              aria-label={item.title}
            />
          </div>
        ))}
      </CardContent>

      <CardFooter className="justify-end border-t border-slate-100 pt-4">
        <Button
          type="button"
          disabled={saving}
          onClick={async () => {
            setSaving(true);
            try {
              await onSave(notifications);
            } finally {
              setSaving(false);
            }
          }}
          className="text-xs"
        >
          {saving ? 'Saving…' : 'Save Preferences'}
        </Button>
      </CardFooter>
    </Card>
  );
}

function SecuritySettingsCard({
  initialSecurity,
  onSave,
}: {
  initialSecurity: PlatformSettings['security'];
  onSave: (data: PlatformSettings['security']) => Promise<boolean>;
}) {
  const [security, setSecurity] = useState(initialSecurity);
  const [saving, setSaving] = useState(false);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="font-display text-base font-bold text-slate-900">
          Security Policies
        </CardTitle>
        <CardDescription className="text-xs">
          Password complexity, session timeout, and authentication protection rules.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="sec-len" className="text-xs">
              Minimum Password Length
            </Label>
            <Select
              value={String(security.minPasswordLength)}
              onValueChange={(v) =>
                v && setSecurity((s) => ({ ...s, minPasswordLength: Number(v) }))
              }
            >
              <SelectTrigger id="sec-len" className="w-full">
                <SelectValue>{`${security.minPasswordLength} characters`}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="8">8 characters</SelectItem>
                <SelectItem value="10">10 characters</SelectItem>
                <SelectItem value="12">12 characters</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="sec-to" className="text-xs">
              Session Timeout
            </Label>
            <Select
              value={String(security.sessionTimeoutMinutes)}
              onValueChange={(v) =>
                v && setSecurity((s) => ({ ...s, sessionTimeoutMinutes: Number(v) }))
              }
            >
              <SelectTrigger id="sec-to" className="w-full">
                <SelectValue>{`${security.sessionTimeoutMinutes} minutes`}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="15">15 minutes</SelectItem>
                <SelectItem value="30">30 minutes</SelectItem>
                <SelectItem value="60">60 minutes</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="divide-y divide-slate-100">
          {[
            {
              key: 'requireTwoFactor' as const,
              title: 'Require two-factor authentication',
              desc: 'Enforce 2FA policy for Super Admin, Admin, and Principal roles.',
            },
            {
              key: 'requireSpecialChars' as const,
              title: 'Require special characters',
              desc: 'Passwords must include at least one symbol and one number.',
            },
            {
              key: 'lockAfterFailedAttempts' as const,
              title: 'Lock after failed attempts',
              desc: 'Temporarily lock accounts after repeated failed sign-in attempts.',
            },
          ].map((item) => (
            <div
              key={item.key}
              className="flex items-center justify-between gap-4 py-3.5 first:pt-0 last:pb-0"
            >
              <div>
                <p className="text-xs font-semibold text-slate-900">{item.title}</p>
                <p className="mt-0.5 text-xs text-slate-500">{item.desc}</p>
              </div>
              <Switch
                checked={security[item.key]}
                onCheckedChange={(next) =>
                  setSecurity((s) => ({ ...s, [item.key]: next }))
                }
                aria-label={item.title}
              />
            </div>
          ))}
        </div>
      </CardContent>

      <CardFooter className="justify-end border-t border-slate-100 pt-4">
        <Button
          type="button"
          disabled={saving}
          onClick={async () => {
            setSaving(true);
            try {
              await onSave(security);
            } finally {
              setSaving(false);
            }
          }}
          className="text-xs"
        >
          {saving ? 'Saving…' : 'Save Security Settings'}
        </Button>
      </CardFooter>
    </Card>
  );
}

function EmailIntegrationCard({
  initialEmail,
  onSave,
}: {
  initialEmail: PlatformSettings['email'];
  onSave: (data: PlatformSettings['email']) => Promise<boolean>;
}) {
  const [emailCfg, setEmailCfg] = useState(initialEmail);
  const [saving, setSaving] = useState(false);

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
      <Card className="lg:col-span-7">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 font-display text-base font-bold text-slate-900">
            <Mail className="h-4 w-4 text-[#1a73e8]" />
            SMTP &amp; Sender Integration
          </CardTitle>
          <CardDescription className="text-xs">
            Configure outbound mail transport for notifications, project decisions, and ticket alerts.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="smtp-host" className="text-xs">
              SMTP Host
            </Label>
            <Input
              id="smtp-host"
              value={emailCfg.smtpHost}
              onChange={(e) => setEmailCfg((c) => ({ ...c, smtpHost: e.target.value }))}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="smtp-port" className="text-xs">
              SMTP Port
            </Label>
            <Input
              id="smtp-port"
              type="number"
              value={emailCfg.port}
              onChange={(e) =>
                setEmailCfg((c) => ({ ...c, port: Number(e.target.value) || 587 }))
              }
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="smtp-name" className="text-xs">
              Sender Display Name
            </Label>
            <Input
              id="smtp-name"
              value={emailCfg.senderName}
              onChange={(e) => setEmailCfg((c) => ({ ...c, senderName: e.target.value }))}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="smtp-email" className="text-xs">
              Sender Email Address
            </Label>
            <Input
              id="smtp-email"
              type="email"
              value={emailCfg.senderEmail}
              onChange={(e) => setEmailCfg((c) => ({ ...c, senderEmail: e.target.value }))}
            />
          </div>
        </CardContent>
        <CardFooter className="justify-end border-t border-slate-100 pt-4">
          <Button
            type="button"
            disabled={saving}
            onClick={async () => {
              setSaving(true);
              try {
                await onSave(emailCfg);
              } finally {
                setSaving(false);
              }
            }}
            className="text-xs"
          >
            {saving ? 'Saving…' : 'Save Integration'}
          </Button>
        </CardFooter>
      </Card>

      <Card className="lg:col-span-5">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 font-display text-base font-bold text-slate-900">
            <Ticket className="h-4 w-4 text-[#1a73e8]" />
            Connected Platform Services
          </CardTitle>
          <CardDescription className="text-xs">
            Built-in institutional module integrations
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3 text-xs">
          <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/70 p-3.5">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-slate-900">
                Project Approvals ↔ Ticket Engine
              </span>
              <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                Active
              </span>
            </div>
            <p className="mt-1 text-slate-600">
              Automatically links new project submissions to one BX-TKT Project Review ticket without duplicates.
            </p>
          </div>
          <div className="rounded-xl border border-blue-200/80 bg-[#eef5ff] p-3.5">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-slate-900">
                Supabase PostgreSQL &amp; Storage
              </span>
              <span className="rounded-full bg-blue-100 px-2 py-0.5 text-[10px] font-bold text-[#1d4ed8]">
                Connected
              </span>
            </div>
            <p className="mt-1 text-slate-600">
              Persists institutional records, tickets, messages, private attachments, and audit trails in Supabase.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export function SettingsPage({
  initialTab = 'general',
}: {
  initialTab?: SettingsTab;
} = {}) {
  const { state, updateSettings } = useBuildX();
  const [activeTab, setActiveTab] = useState<SettingsTab>(initialTab);

  return (
    <div className="space-y-5">
      <PageHeroBanner
        title="Platform Settings"
        description="Configure and manage institution identity, security policies, notification preferences, access roles, and SMTP integrations."
        illustrationSrc="/assets/icon_settings_gear.png"
        illustrationAlt="Platform Settings"
      />

      <Card className="overflow-hidden py-0">
        <Tabs
          value={activeTab}
          onValueChange={(v) => setActiveTab(v as SettingsTab)}
        >
          <div className="px-5 pt-2">
            <TabsList>
              <TabsTrigger value="general">
                <Settings2 className="h-3.5 w-3.5" />
                General
              </TabsTrigger>
              <TabsTrigger value="security">
                <ShieldCheck className="h-3.5 w-3.5" />
                Security
              </TabsTrigger>
              <TabsTrigger value="notifications">
                <Bell className="h-3.5 w-3.5" />
                Notifications
              </TabsTrigger>
              <TabsTrigger value="access">
                <KeyRound className="h-3.5 w-3.5" />
                Access &amp; Policies
              </TabsTrigger>
              <TabsTrigger value="integrations">
                <Plug className="h-3.5 w-3.5" />
                Integrations
              </TabsTrigger>
            </TabsList>
          </div>

          <div className="p-5">
            <TabsContent value="general" className="mt-0">
              <GeneralSettingsCard
                key={JSON.stringify(state.settings.general)}
                initialGeneral={state.settings.general}
                onSave={(data) => updateSettings('general', data, 'General Settings')}
              />
            </TabsContent>

            <TabsContent value="security" className="mt-0 space-y-5">
              <SecuritySettingsCard
                key={JSON.stringify(state.settings.security)}
                initialSecurity={state.settings.security}
                onSave={(data) => updateSettings('security', data, 'Security Settings')}
              />
              <AccountSessionCard
                minPasswordLength={state.settings.security.minPasswordLength}
                requireSpecialChars={state.settings.security.requireSpecialChars}
              />
            </TabsContent>

            <TabsContent value="notifications" className="mt-0">
              <NotificationsSettingsCard
                key={JSON.stringify(state.settings.notifications)}
                initialNotifications={state.settings.notifications}
                onSave={(data) =>
                  updateSettings('notifications', data, 'Notification Preferences')
                }
              />
            </TabsContent>

            <TabsContent value="access" className="mt-0 space-y-4">
              <div>
                <h2 className="font-display text-base font-bold text-slate-900">
                  Institutional Roles &amp; Permissions
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Role-based access scopes enforced server-side across all APIs and views.
                </p>
              </div>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {state.roles.map((role) => (
                  <Card key={role.id} className="bg-[#f8faff]/70">
                    <CardHeader className="pb-2">
                      <div className="flex items-center justify-between gap-2">
                        <CardTitle className="flex items-center gap-2 font-display text-sm font-bold text-slate-900">
                          <UserCheck className="h-4 w-4 text-[#1a73e8]" />
                          {role.name}
                        </CardTitle>
                        <span className="rounded-full border border-blue-200/80 bg-[#e6f0ff] px-2.5 py-0.5 text-[11px] font-semibold text-[#1d4ed8] tabular-nums">
                          {role.userCount} user(s)
                        </span>
                      </div>
                      <CardDescription className="text-xs">{role.description}</CardDescription>
                    </CardHeader>
                    <CardContent>
                      <div className="flex flex-wrap gap-1.5">
                        {role.permissions.map((perm) => (
                          <span
                            key={perm}
                            className="rounded-md border border-slate-200 bg-white px-2 py-0.5 font-mono text-[10px] font-medium text-slate-700"
                          >
                            {perm}
                          </span>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </TabsContent>

            <TabsContent value="integrations" className="mt-0">
              <EmailIntegrationCard
                key={JSON.stringify(state.settings.email)}
                initialEmail={state.settings.email}
                onSave={(data) => updateSettings('email', data, 'SMTP Integration Settings')}
              />
            </TabsContent>
          </div>
        </Tabs>
      </Card>
    </div>
  );
}
