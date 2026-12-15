import { initializePaddle, type Environments, type Paddle } from "@paddle/paddle-js";

let paddlePromise: Promise<Paddle | undefined> | null = null;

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
    paddlePromise = initializePaddle({ environment, token }).catch(() => {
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
export async function openCheckout(checkoutUrl: string): Promise<void> {
  const transactionId = new URL(checkoutUrl, window.location.origin).searchParams.get(
    "_ptxn"
  );
  if (transactionId) {
    const paddle = await getPaddle();
    if (paddle) {
      paddle.Checkout.open({
        transactionId,
        settings: {
          displayMode: "overlay",
          variant: "one-page",
        },
      });
      return;
    }
  }
  window.location.href = checkoutUrl;
}
