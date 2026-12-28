'use client';

export default function CheckoutError({
  reset
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div
      className="container flex flex-col items-center justify-center gap-4 py-24"
      data-testid="checkout-error"
    >
      <h2 className="text-2xl-semi">לא ניתן להשלים את התשלום כרגע</h2>
      <button
        type="button"
        className="bg-action-secondary px-4 py-2 rounded-sm"
        onClick={() => reset()}
        data-testid="checkout-error-retry"
      >
        נסו שוב
      </button>
    </div>
  );
}
