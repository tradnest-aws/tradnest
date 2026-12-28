export const isPlaceOrderEnabled = (
  previousStepsReady: boolean,
  termsAccepted: boolean
) => previousStepsReady && termsAccepted
