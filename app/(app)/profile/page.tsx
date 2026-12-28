import type { Metadata } from "next";
import { ProfileEditor } from "@/components/profile/profile-editor";
import { Page, PageHeader } from "@/components/ui/page";
import { requireSession } from "@/lib/data/auth";
import { getProfile } from "@/lib/data/profile";

export const metadata: Metadata = { title: "Profile" };

export default function ProfilePage() {
  return (
    <Page>
      <ProfileContent />
    </Page>
  );
}

async function ProfileContent() {
  const { user } = await requireSession();
  const profile = await getProfile();
  return (
    <>
      <PageHeader eyebrow={user.email} title="Your profile" />
      <ProfileEditor key={user.id} profile={profile} />
    </>
  );
}
