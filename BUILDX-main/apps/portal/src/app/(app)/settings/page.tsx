import { PageHeader } from "@buildx/ui/blocks/page-header";
import { Button } from "@buildx/ui/components/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@buildx/ui/components/card";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Settings" };

export default function SettingsPage() {
  return (
    <div className="max-w-3xl">
      <PageHeader title="Settings" description="Manage your profile and notification preferences." />
      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Profile</CardTitle>
            <CardDescription>Update your public name, handle and links.</CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild variant="outline">
              <Link href="/settings/profile">Edit profile</Link>
            </Button>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Notifications</CardTitle>
            <CardDescription>Choose how BuildX reaches you.</CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild variant="outline">
              <Link href="/notifications/preferences">Preferences</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
