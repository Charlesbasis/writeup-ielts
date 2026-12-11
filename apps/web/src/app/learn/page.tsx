import { AppShell } from "@/components/AppShell";
import { LearningPath } from "@/components/LearningPath";

const jsonLd = {
  "@context": "https://schema.org",
  "@type": ["EducationalApplication", "SoftwareApplication"],
  name: "WriteUp IELTS",
  applicationCategory: "EducationalApplication",
  operatingSystem: "Web",
  description:
    "Interactive IELTS Writing learning app for developing ideas naturally, practicing expert Task 1 (160–190) and Task 2 (270–290) word targets, and receiving AI coaching.",
  offers: {
    "@type": "Offer",
    price: "0",
    priceCurrency: "USD",
  },
};

export default function LearnPage() {
  return (
    <AppShell>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <LearningPath />
    </AppShell>
  );
}
