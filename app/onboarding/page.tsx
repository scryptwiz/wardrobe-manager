import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { OnboardingFlow } from "@/components/profile/onboarding-flow";
import { Page, PageHeader } from "@/components/ui/page";
import { SignOutButton } from "@/components/ui/sign-out-button";
import { requireSession } from "@/lib/data/auth";
import { getProfileRow } from "@/lib/data/profile";

export const metadata: Metadata = { title: "Set up your profile" };

export default function OnboardingPage() {
  return (
    <Page>
      <Onboarding />
    </Page>
  );
}

async function Onboarding() {
  const { user } = await requireSession();
  if (await getProfileRow()) redirect("/wardrobe");
  return (
    <>
      <PageHeader eyebrow="A few photos, then your closet" title="Set up your profile" action={<SignOutButton compact />} />
      <OnboardingFlow key={user.id} />
    </>
  );
}
