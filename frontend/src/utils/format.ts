export const formatCurrency = (amount: number): string => {
  return new Intl.NumberFormat('en-KE', {
    style: 'currency',
    currency: 'KES',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(Math.round(amount));
};

export const formatDate = (date: string): string => {
  return new Date(date).toLocaleDateString('en-KE', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
};

export const formatDateTime = (date: string): string => {
  return new Date(date).toLocaleString('en-KE', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

export const formatRate = (rate: number): string => {
  return `${(rate * 100).toFixed(2)}%`;
};

/**
 * Get the fallback interest rate for a given investment amount.
 * Used when investment packages haven't loaded from the API.
 */
export const getFallbackRate = (amount: number): number => {
  if (amount >= 500000) return 0.25;
  if (amount >= 150000) return 0.2308;
  if (amount >= 50000) return 0.175;
  return 0;
};
