import { getDb } from "@/db/client";
import { notFound, readJson, toErrorResponse } from "@/lib/http";
import { requireUser } from "@/lib/auth-guards";
import { hasCandidateProfile } from "@/modules/candidates/service";
import {
  getOwnCandidate,
  scoreStoredProfile,
  storeCompleteness,
} from "@/modules/candidates/service";
import {
  contactsInput,
  getOwnContacts,
  saveContacts,
} from "@/modules/contacts/service";

export async function GET() {
  try {
    const user = await requireUser();
    if (!(await hasCandidateProfile(user.id))) throw notFound();
    const contacts = await getOwnContacts(user.id);
    if (!contacts) throw notFound();
    return Response.json(contacts);
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function PUT(request: Request) {
  try {
    const user = await requireUser();
    const input = await readJson(request, contactsInput);
    const profile = await getOwnCandidate(user.id);
    if (!profile) throw notFound();
    const { score } = scoreStoredProfile(profile, input.email);
    const saved = await getDb().transaction(async (tx) => {
      // Same postgres.js client; the packages type their conn as the kit drizzle db.
      const conn = tx as unknown as Parameters<typeof saveContacts>[2];
      const row = await saveContacts(user.id, input, conn);
      await storeCompleteness(
        user.id,
        score,
        tx as unknown as Parameters<typeof storeCompleteness>[2],
      );
      return row;
    });
    return Response.json(saved);
  } catch (error) {
    return toErrorResponse(error);
  }
}
