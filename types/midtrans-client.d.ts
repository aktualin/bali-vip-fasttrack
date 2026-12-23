// Minimal typings for midtrans-client (the package ships none).
// Only the surface used by lib/payments/midtrans.ts is declared.
declare module "midtrans-client" {
  export interface SnapOptions {
    isProduction?: boolean;
    serverKey?: string;
    clientKey?: string;
  }

  export interface SnapTransactionResponse {
    token: string;
    redirect_url: string;
  }

  export class Snap {
    constructor(options?: SnapOptions);
    createTransaction(
      parameter: Record<string, unknown>,
    ): Promise<SnapTransactionResponse>;
    createTransactionToken(
      parameter: Record<string, unknown>,
    ): Promise<string>;
    createTransactionRedirectUrl(
      parameter: Record<string, unknown>,
    ): Promise<string>;
  }

  export class MidtransError extends Error {
    ApiErrorResponse?: unknown;
  }
}
