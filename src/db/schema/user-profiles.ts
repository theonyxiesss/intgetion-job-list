/**
 * The user_profiles table now lives in @intgetion/users. The SQL foreign key
 * to users stays in migration 0064.
 */
export { userProfiles, type SharedLanguage } from "@intgetion/users/db";
