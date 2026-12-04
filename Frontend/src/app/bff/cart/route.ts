import { buildMiniCartSnapshot } from "@/features/cart/mini-cart-snapshot";
import { errorResponse, jsonResponse } from "@/lib/http/route-response";

/** Mini-cart read for the header drawer. Personalised: private, never cached, never rewrites cookies. */
export async function GET(): Promise<Response> {
  try {
    return jsonResponse(await buildMiniCartSnapshot());
  } catch (error) {
    return errorResponse(error, "cart.miniCart");
  }
}
