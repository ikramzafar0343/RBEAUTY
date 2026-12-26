import { adminAlertsApi } from "@/lib/api/admin-alerts";
import { errorResponse, jsonResponse } from "@/lib/http/route-response";

/** Admin shell polling: menu badges and the delivery notice. The API checks the staff session. */
export async function GET(): Promise<Response> {
  try {
    return jsonResponse(await adminAlertsApi.get());
  } catch (error) {
    return errorResponse(error, "admin.alerts");
  }
}
