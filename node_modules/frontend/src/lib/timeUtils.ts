/**
 * Converts total minutes to HH:MM string format
 */
export const minutesToHHMM = (totalMinutes: number): string => {
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`;
};

/**
 * Converts HH:MM string format to total minutes
 */
export const hhmmToMinutes = (hhmm: string): number => {
  const [hours, minutes] = hhmm.split(':').map(Number);
  return (hours * 60) + (minutes || 0);
};

/**
 * Validates HH:MM format
 */
export const isValidHHMM = (hhmm: string): boolean => {
  const regex = /^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/;
  return regex.test(hhmm);
};
