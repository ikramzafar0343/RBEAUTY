import { redirect } from "next/navigation";

/** The products index lives at /admin/inventory; this keeps /admin/products from 404ing. */
export default function AdminProductsIndexRedirect() {
  redirect("/admin/inventory");
}
