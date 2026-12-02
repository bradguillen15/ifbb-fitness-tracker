import { catalog } from "@/data/catalog";

// Static data today; it becomes the admin-editable catalog served from the database later.
export function GET() {
  return Response.json(catalog);
}
