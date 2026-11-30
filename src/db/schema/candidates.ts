// Candidate tables live in @intgetion/candidates; contacts in @intgetion/contacts.
// Platform enums (./enums) stay here; jobs, companies and moderation use them.
export {
  candidateProfiles,
  candidateSkills,
  candidateExperience,
  candidatePreferences,
} from "@intgetion/candidates/db";

// candidate_languages: dropped by 0066; languages live in user_profiles (D509).

export { candidateContacts } from "@intgetion/contacts/db";
