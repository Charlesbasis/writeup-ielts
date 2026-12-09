import type { Metadata } from "next";
import WordChallengePage from "@/app/writing-practice/page";

export const metadata: Metadata = {
  alternates: {
    canonical: "/writing-practice",
  },
};

export default function ChallengeAliasPage() {
  return <WordChallengePage />;
}
