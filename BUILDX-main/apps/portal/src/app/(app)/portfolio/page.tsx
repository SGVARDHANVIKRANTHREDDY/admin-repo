import { PlaceholderPage } from "@buildx/ui/blocks/placeholder-page";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Portfolio" };

export default function Page() {
  return (
    <PlaceholderPage
      title="Portfolio"
      description="Your public maker page at buildxsvce.me/u/handle."
      team="portal"
      issue="PORTAL-26"
      capabilities={[
        "Pick featured projects + order",
        "Avatar upload (presignUploadAction kind avatar)",
        "Visibility: public / campus / private",
      ]}
    />
  );
}
