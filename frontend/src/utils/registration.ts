import type { Investor } from '../types';

export const isRegistrationIncomplete = (inv: Investor | null | undefined): boolean => {
  if (!inv) return false;
  // incomplete if any core profile field missing
  const missingPersonal = !inv.first_name || !inv.last_name || !inv.date_of_birth;
  const missingPhone = !inv.phone;
  // address is also expected to be filled before considered complete
  // keep identity optional (skip allowed)
  return missingPersonal || missingPhone;
};

export const getIncompleteStep = (inv: Investor | null | undefined): number => {
  if (!inv) return 0;
  if (!inv.first_name || !inv.last_name || !inv.date_of_birth) return 0;
  if (!inv.phone) return 1;
  // identity step is skippable, so never auto-resume there; go to address if address missing
  if (!inv.address) return 3;
  return 0;
};
