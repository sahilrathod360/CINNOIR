import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import ProfileClient from "./ProfileClient";
import { Loader2 } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function ProfilePage({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  const { username } = await params;

  let isOwnProfile = false;
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (user) {
      const { data: targetProfile } = await supabase
        .from("profiles")
        .select("id")
        .ilike("username", username)
        .maybeSingle();

      isOwnProfile = Boolean(targetProfile && targetProfile.id === user.id);
    }
  } catch {
    isOwnProfile = false;
  }

  return (
    <Suspense
      fallback={
        <div className="w-full min-h-screen flex items-center justify-center">
          <Loader2 className="w-8 h-8 animate-spin text-[#C5A46D]" />
        </div>
      }
    >
      <ProfileClient username={username} isOwnProfile={isOwnProfile} />
    </Suspense>
  );
}
