/**
 * Companies now lives in @intgetion/companies. This file re-exports its
 * server-only root, so `@/modules/companies/service` imports keep working,
 * and registers the platform ports on import (see
 * src/modules/wiring/companies.ts).
 */
import { wireCompanies } from "@/modules/wiring/companies";

wireCompanies();

export {
  addCompanyMember,
  listCompanyMembers,
  assertCompanyEditable,
  changeCompanyStatus,
  assertCanEditCompany,
  createCompany,
  isEmployer,
  editCompany,
  findMemberRole,
  listMemberUserIds,
  getCompaniesForUser,
  resolveEmployerCompany,
  getPublicCompany,
  recordCompanyStatusChange,
  removeCompanyMember,
  setCompanyLogo,
  setOwnCompanyAgentBriefs,
  convertLogo,
  LOGO_MAX_BYTES,
  MemoryLogoStorage,
  storeLogo,
  PortLogoStorage,
  // The logo route still names the old Supabase class; the ports carry it now.
  PortLogoStorage as SupabaseLogoStorage,
  isPossibleDuplicate,
  approveCompanyVerification,
  notifyVerificationDecided,
  confirmVerification,
  getVerificationState,
  refreshTrustedFlags,
  requestVerification,
  submitIfReady,
  isMissingEngagementTable,
  limitEngagementBrief,
  listEngagementBriefs,
  saveEngagementBrief,
  parseEngagementBrief,
  normalizeReply,
  belongsToDomain,
  deservesTrusted,
  requisitesComplete,
  txtHasToken,
  verificationTarget,
} from "@intgetion/companies";
export type {
  CompanyRow,
  CompanySummary,
  LogoStorage,
  TxtResolver,
  VerificationMailer,
  VerificationStateDto,
  EngagementBriefRow,
  EngagementBrief,
  EngagementBriefInput,
} from "@intgetion/companies";
