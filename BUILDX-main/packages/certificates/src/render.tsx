import { Document, Image, Page, renderToBuffer, StyleSheet, Text, View } from "@react-pdf/renderer";
import type { CertificateField } from "./index";

export type CertificateTemplateInput = {
  width: number;
  height: number;
  backgroundUrl?: string | null;
  fields: CertificateField[];
};

export type CertificateData = {
  code: string;
  recipientName: string;
  title: string;
  issuedOn: string;
  verifyUrl: string;
  qrDataUrl: string;
};

const NAVY = "#16234a";

const styles = StyleSheet.create({
  page: { position: "relative", backgroundColor: "#ffffff", fontFamily: "Helvetica" },
  frame: {
    position: "absolute",
    top: 18,
    left: 18,
    right: 18,
    bottom: 18,
    borderWidth: 2,
    borderColor: NAVY,
    borderStyle: "solid",
  },
  heading: {
    position: "absolute",
    top: 90,
    left: 0,
    right: 0,
    textAlign: "center",
    fontSize: 13,
    letterSpacing: 4,
    color: "#6b7280",
  },
  brand: {
    position: "absolute",
    top: 50,
    left: 0,
    right: 0,
    textAlign: "center",
    fontSize: 22,
    color: NAVY,
    fontFamily: "Helvetica-Bold",
  },
  footer: {
    position: "absolute",
    bottom: 40,
    left: 0,
    right: 0,
    textAlign: "center",
    fontSize: 9,
    color: "#6b7280",
  },
});

function valueFor(key: string, d: CertificateData) {
  switch (key) {
    case "recipient_name":
      return d.recipientName;
    case "title":
      return d.title;
    case "issued_on":
      return `Issued on ${d.issuedOn}`;
    case "code":
      return `Certificate ID ${d.code} · verify at ${d.verifyUrl}`;
    default:
      return "";
  }
}

function CertificateDocument({
  template,
  data,
}: {
  template: CertificateTemplateInput;
  data: CertificateData;
}) {
  return (
    <Document title={`${data.title} — ${data.recipientName}`} author="BuildX" subject={data.code}>
      <Page size={[template.width, template.height]} style={styles.page}>
        {template.backgroundUrl ? (
          // react-pdf <Image> has no alt prop (PDF output, not HTML).
          <Image
            src={template.backgroundUrl}
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              width: template.width,
              height: template.height,
            }}
          />
        ) : (
          <>
            <View style={styles.frame} />
            <Text style={styles.brand}>BuildX</Text>
            <Text style={styles.heading}>CERTIFICATE</Text>
            <Text style={styles.footer}>Powered by GDG on Campus SVCE · Backed by CSM, SVCE</Text>
          </>
        )}
        {template.fields.map((f) => {
          const width = template.width - 160;
          const left = f.align === "center" ? 80 : f.x;
          return (
            <Text
              key={f.key}
              style={{
                position: "absolute",
                top: f.y - f.fontSize,
                left,
                width: f.align === "center" ? width : undefined,
                textAlign: f.align,
                fontSize: f.fontSize,
                color: f.key === "recipient_name" ? NAVY : "#1f2937",
                fontFamily: f.key === "recipient_name" ? "Helvetica-Bold" : "Helvetica",
              }}
            >
              {valueFor(f.key, data)}
            </Text>
          );
        })}

        <Image
          src={data.qrDataUrl}
          style={{ position: "absolute", right: 60, bottom: 60, width: 72, height: 72 }}
        />
      </Page>
    </Document>
  );
}

/** Render a certificate PDF (Node runtime). Store the result in the private R2 bucket. */
export async function renderCertificatePdf(
  template: CertificateTemplateInput,
  data: CertificateData,
) {
  return renderToBuffer(<CertificateDocument template={template} data={data} />);
}
