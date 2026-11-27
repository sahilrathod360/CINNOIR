import { redirect } from "next/navigation";

export default function FriendsRedirectPage() {
  redirect("/profile?tab=friends");
}
