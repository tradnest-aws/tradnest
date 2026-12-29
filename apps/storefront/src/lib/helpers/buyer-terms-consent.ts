export const isPlaceOrderEnabled = (
  previousStepsReady: boolean,
  termsAccepted: boolean
) => previousStepsReady && termsAccepted

export const isRegisterEnabled = (
  passwordValid: boolean,
  termsAccepted: boolean
) => passwordValid && termsAccepted

export type TermsCheckboxIntent = "open" | "accept" | "clear"

export const termsCheckboxIntent = (
  accepted: boolean,
  hasOpenedTerms: boolean
): TermsCheckboxIntent => {
  if (accepted) {
    return "clear"
  }
  if (!hasOpenedTerms) {
    return "open"
  }
  return "accept"
}
