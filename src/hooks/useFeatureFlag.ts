/**
 * Returns whether a feature flag is enabled in localStorage.
 * Flags are enabled only when their value is the string "true".
 */
export const useFeatureFlag = (flag: string): boolean => {
  try {
    return window.localStorage.getItem(flag) === "true";
  } catch {
    return false;
  }
};
