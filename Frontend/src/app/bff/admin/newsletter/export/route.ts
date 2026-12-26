import { storeDay } from "@/features/admin/model/dates";
import { newsletterService } from "@/lib/api/newsletter";
import { toCsv } from "@/lib/csv";
import { csvResponse, errorResponse, jsonResponse } from "@/lib/http/route-response";
import { searchText } from "@/schemas/common";

/** CSV of newsletter subscribers, with the list's search applied. The API checks MANAGE_CMS. */
export async function GET(request: Request): Promise<Response> {
  const search = searchText(new URL(request.url).searchParams.get("q") ?? "", 100);
  try {
    const { subscribers, truncated, limit } = await newsletterService.exportAdmin(search);
    if (truncated) {
      return jsonResponse({ error: `More than ${limit} subscribers match. Search for a part of the address and export again.` }, 422);
    }
    return csvResponse(toCsv(["Email", "Signed up"], subscribers.map((row) => [row.email, storeDay(row.createdAt)])), "newsletter.csv");
  } catch (error) {
    return errorResponse(error, "admin.newsletter.export");
  }
}
