'use client';

import Script from 'next/script';

// Nuitee's Payment SDK. It loads Stripe itself and draws the card form into `targetElement`.
const PAYMENT_SDK_URL = 'https://payment-wrapper.liteapi.travel/dist/liteAPIPayment.js?v=a1';

type LiteApiPaymentConfig = {
  publicKey: 'sandbox' | 'live';
  secretKey: string;
  returnUrl: string;
  targetElement: string;
  appearance: { theme: 'flat' };
  options: { business: { name: string } };
};

declare global {
  // oxlint-disable-next-line typescript/consistent-type-definitions
  interface Window {
    LiteAPIPayment?: new (config: LiteApiPaymentConfig) => { handlePayment: () => void };
  }
}

// One leg's card form, drawn by Nuitee's Payment SDK. After paying, the SDK sends the traveler to `returnPath` on
// this site. Card details go straight to Stripe; nothing about the card reaches SpinTrip.
export const PaymentForm = (props: {
  formId: string;
  publicKey: 'sandbox' | 'live';
  secretKey: string;
  returnPath: string;
}) => (
  <div className="pay-form rounded border border-rule bg-paper p-4 text-board">
    <div id={props.formId} />
    <Script
      id="liteapi-payment"
      src={PAYMENT_SDK_URL}
      onReady={() => {
        if (!window.LiteAPIPayment) {
          return;
        }

        new window.LiteAPIPayment({
          publicKey: props.publicKey,
          secretKey: props.secretKey,
          returnUrl: `${window.location.origin}${props.returnPath}`,
          targetElement: `#${props.formId}`,
          appearance: { theme: 'flat' },
          options: { business: { name: 'SpinTrip' } },
        }).handlePayment();
      }}
    />
  </div>
);
