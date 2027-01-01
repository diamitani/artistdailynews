import { redirect } from "next/navigation";

// The archive showed sample editions that were never sent. Back when a real send exists.
export default function NewslettersPage() {
  redirect("/");
}
