import {
  Body,
  Button,
  Container,
  Head,
  Heading,
  Hr,
  Html,
  Link,
  Preview,
  Section,
  Text,
} from "@react-email/components";
import type * as React from "react";

export const brand = {
  navy: "#16234a",
  accent: "#3b6cf6",
  text: "#1f2937",
  muted: "#6b7280",
  border: "#e5e7eb",
  bg: "#f6f7fb",
};

export type Urls = { site: string; app: string; admin: string };

/** Base URLs injected by render(); templates never read env directly. */
export const defaultUrls: Urls = {
  site: "https://buildxsvce.me",
  app: "https://app.buildxsvce.me",
  admin: "https://admin.buildxsvce.me",
};

export type BaseProps = { urls?: Urls; firstName?: string | null; unsubscribeUrl?: string | null };

/** One branded layout for every email (logo, footer with org details, unsubscribe for marketing). */
export function Layout({
  preview,
  urls = defaultUrls,
  unsubscribeUrl,
  children,
}: {
  preview: string;
  urls?: Urls;
  unsubscribeUrl?: string | null;
  children: React.ReactNode;
}) {
  return (
    <Html lang="en">
      <Head />
      <Preview>{preview}</Preview>
      <Body
        style={{
          backgroundColor: brand.bg,
          fontFamily: "Inter, Segoe UI, Helvetica, Arial, sans-serif",
          margin: 0,
          padding: "24px 0",
        }}
      >
        <Container
          style={{
            maxWidth: 560,
            margin: "0 auto",
            backgroundColor: "#ffffff",
            borderRadius: 12,
            border: `1px solid ${brand.border}`,
            overflow: "hidden",
          }}
        >
          <Section style={{ backgroundColor: brand.navy, padding: "20px 32px" }}>
            <Text
              style={{
                color: "#ffffff",
                fontSize: 20,
                fontWeight: 700,
                letterSpacing: "-0.02em",
                margin: 0,
              }}
            >
              Build<span style={{ color: "#8fb0ff" }}>X</span>
            </Text>
          </Section>
          <Section style={{ padding: "28px 32px 8px" }}>{children}</Section>
          <Hr style={{ borderColor: brand.border, margin: "16px 32px" }} />
          <Section style={{ padding: "0 32px 24px" }}>
            <Text style={{ color: brand.muted, fontSize: 12, lineHeight: "18px", margin: 0 }}>
              BuildX · Sri Venkateswara College of Engineering, Sriperumbudur, Tamil Nadu
              <br />
              Powered by GDG on Campus SVCE · Backed by CSM, SVCE
              <br />
              <Link href={urls.site} style={{ color: brand.muted }}>
                buildxsvce.me
              </Link>
              {" · "}
              <Link href={`${urls.app}/settings/notifications`} style={{ color: brand.muted }}>
                Notification settings
              </Link>
              {unsubscribeUrl ? (
                <>
                  {" · "}
                  <Link href={unsubscribeUrl} style={{ color: brand.muted }}>
                    Unsubscribe
                  </Link>
                </>
              ) : null}
            </Text>
          </Section>
        </Container>
      </Body>
    </Html>
  );
}

export function H1({ children }: { children: React.ReactNode }) {
  return (
    <Heading
      as="h1"
      style={{
        color: brand.text,
        fontSize: 22,
        lineHeight: "30px",
        margin: "0 0 12px",
        letterSpacing: "-0.01em",
      }}
    >
      {children}
    </Heading>
  );
}

export function P({ children }: { children: React.ReactNode }) {
  return (
    <Text style={{ color: brand.text, fontSize: 15, lineHeight: "24px", margin: "0 0 14px" }}>
      {children}
    </Text>
  );
}

export function Muted({ children }: { children: React.ReactNode }) {
  return (
    <Text style={{ color: brand.muted, fontSize: 13, lineHeight: "20px", margin: "0 0 12px" }}>
      {children}
    </Text>
  );
}

export function Cta({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Section style={{ margin: "8px 0 20px" }}>
      <Button
        href={href}
        style={{
          backgroundColor: brand.navy,
          color: "#ffffff",
          borderRadius: 8,
          padding: "12px 20px",
          fontSize: 14,
          fontWeight: 600,
          textDecoration: "none",
        }}
      >
        {children}
      </Button>
    </Section>
  );
}

export function Hello({ firstName }: { firstName?: string | null }) {
  return <P>{firstName ? `Hi ${firstName},` : "Hi there,"}</P>;
}
