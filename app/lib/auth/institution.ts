import "server-only";

import { getInstitutionForLogin, findUser } from "@/db/mongo";

import { validateEmail } from "@/lib/auth/validateEmail";
import { getSession } from "@/lib/auth/session";

export async function getEligibleInstitution(input: unknown) {
  const email = validateEmail(input);

  if (!email) {
    return null;
  }

  const domain = email.split("@")[1].toLowerCase();

  return getInstitutionForLogin(domain);
}

export async function getInstitutionAccess() {
  const session = await getSession();

  if (!session) {
    return {
      ok: false as const,
      status: 401,
    };
  }

  const institution = await getEligibleInstitution(session.email);

  if (!institution) {
    return {
      ok: false as const,
      status: 403,
    };
  }

  const user = await findUser(session.email);

  if (
    !user ||
    !user.locationId ||
    String(user.locationId) !== String(institution._id)
  ) {
    return {
      ok: false as const,
      status: 403,
    };
  }

  return {
    ok: true as const,
    session,
    user,
    institution,
  };
}
