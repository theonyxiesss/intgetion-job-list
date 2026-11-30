/**
 * Users now lives in @intgetion/users. This file re-exports its server-only
 * root, so `@/modules/users/service` imports keep working, and registers the
 * platform ports on import (see src/modules/wiring/users.ts).
 */
import { wireUsers } from "@/modules/wiring/users";

wireUsers();

export {
  EMPTY_PROFILE,
  exportSharedProfile,
  mergeSharedFacts,
  noteSharedProfile,
  readSharedProfile,
  updateSharedProfile,
  writeSharedFacts,
  applySharedPatch,
  patchSharedProfile,
  WALLET_ERRORS,
  WALLET_STATEMENT,
  disconnectAccountWallet,
  issueAccountWalletNonce,
  readAccountWallet,
  verifyAccountWalletSignature,
  walletChangeImpact,
  SHARED_LANGUAGE_LEVELS,
  sharedProfileInput,
} from "@intgetion/users";
export type {
  AccountWallet,
  WalletImpact,
  SharedProfileInput,
  NoteMode,
  SharedFacts,
  SharedLanguage,
  SharedProfile,
  SharedPatch,
} from "@intgetion/users";
