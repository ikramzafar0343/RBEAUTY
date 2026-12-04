import { redirect } from "next/navigation";

/** Old address of the storefront editor, kept for bookmarks. */
export default function AdminCustomerSideRedirect() {
  redirect("/admin/online-store");
}
