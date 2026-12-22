import { initializePaddle, type Environments, type Paddle } from "@paddle/paddle-js";

let paddlePromise: Promise<Paddle | undefined> | null = null;
let onCheckoutCompleted: (() => void) | null = null;

export function getPaddle(): Promise<Paddle | undefined> {
  if (typeof window === "undefined") {
    return Promise.resolve(undefined);
  }
  const token = process.env.NEXT_PUBLIC_PADDLE_CLIENT_TOKEN;
  if (!token) {
    return Promise.resolve(undefined);
  }
  if (!paddlePromise) {
    const environment: Environments =
      process.env.NEXT_PUBLIC_PADDLE_ENV === "production"
        ? "production"
        : "sandbox";
    paddlePromise = initializePaddle({
      environment,
      token,
      eventCallback(data) {
        if (data.name === "checkout.loaded") {
          window.dispatchEvent(new CustomEvent("paddle:checkout-loaded"));
        } else if (data.name === "checkout.completed") {
          window.dispatchEvent(new CustomEvent("paddle:checkout-completed"));
          if (onCheckoutCompleted) {
            const cb = onCheckoutCompleted;
            onCheckoutCompleted = null;
            cb();
          }
        } else if (data.name === "checkout.closed") {
          onCheckoutCompleted = null;
          window.dispatchEvent(new CustomEvent("paddle:checkout-closed"));
        } else if (data.name === "checkout.error") {
          onCheckoutCompleted = null;
          window.dispatchEvent(
            new CustomEvent("paddle:checkout-error", { detail: data.data })
          );
        }
      },
    }).catch(() => {
      paddlePromise = null;
      return undefined;
    });
  }
  return paddlePromise;
}

/**
 * Opens Paddle Checkout overlay directly using the `_ptxn` transaction ID
 * from `checkoutUrl` when `NEXT_PUBLIC_PADDLE_CLIENT_TOKEN` is configured;
 * otherwise falls back to redirecting to `checkoutUrl`.
 */
export async function openCheckout(
  checkoutUrl: string,
  onCompleted?: () => void
): Promise<void> {
  const transactionId = new URL(checkoutUrl, window.location.origin).searchParams.get(
    "_ptxn"
  );
  if (transactionId) {
    const paddle = await getPaddle();
    if (paddle) {
      onCheckoutCompleted = onCompleted ?? null;
      paddle.Checkout.open({
        transactionId,
        settings: {
          displayMode: "overlay",
          variant: "one-page",
          theme: "light",
        },
      });
      return;
    }
  }
  window.location.href = checkoutUrl;
}
