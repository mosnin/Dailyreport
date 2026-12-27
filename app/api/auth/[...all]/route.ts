import { accountRoute } from "@/lib/private/identity";
import { hostedRecords, authServer } from "@/lib/auth-server";

function handle(request: Request) {
  if (hostedRecords) return accountRoute(request);
  if (!authServer)
    return Response.json({ message: "Account service is not configured." }, { status: 503 });
  return request.method === "POST"
    ? authServer.handler.POST(request)
    : authServer.handler.GET(request);
}
export { handle as GET, handle as POST };
