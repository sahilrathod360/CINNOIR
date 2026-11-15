import { Suspense } from "react";
import ProfileClient from "./ProfileClient";
import { Loader2 } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function ProfilePage({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  const { username } = await params;
  return (
    <Suspense
      fallback={
        <div className="w-full min-h-screen flex items-center justify-center">
          <Loader2 className="w-8 h-8 animate-spin text-[#C5A46D]" />
        </div>
      }
    >
      <ProfileClient username={username} />
    </Suspense>
  );
}
