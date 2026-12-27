import type { UpiAppId } from '../types';

export interface UpiAppOption {
  id: UpiAppId;
  name: string;
  subtitle: string;
  androidPackage?: string;
  iosScheme: string;
}

export const UPI_APPS: UpiAppOption[] = [
  {
    id: 'gpay',
    name: 'Google Pay',
    subtitle: 'Open Google Pay',
    androidPackage: 'com.google.android.apps.nbu.paisa.user',
    iosScheme: 'tez://upi/pay',
  },
  {
    id: 'phonepe',
    name: 'PhonePe',
    subtitle: 'Open PhonePe',
    androidPackage: 'com.phonepe.app',
    iosScheme: 'phonepe://pay',
  },
  {
    id: 'paytm',
    name: 'Paytm',
    subtitle: 'Open Paytm',
    androidPackage: 'net.one97.paytm',
    iosScheme: 'paytmmp://pay',
  },
  {
    id: 'other',
    name: 'Other UPI App',
    subtitle: 'Choose installed UPI app',
    iosScheme: 'upi://pay',
  },
];

export function getUpiAppLaunchUrl(app: UpiAppOption): string {
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  const isAndroid = /android/i.test(ua);

  if (isAndroid && app.androidPackage) {
    // Chrome on Android only allows ACTION_VIEW + BROWSABLE intents from web pages.
    // Every Indian UPI app registers scheme="upi" host="pay" as BROWSABLE.
    // Using package= targets that exact app, and omitting S.browser_fallback_url
    // prevents redirecting to the Google Play Store.
    return `intent://pay#Intent;scheme=upi;package=${app.androidPackage};action=android.intent.action.VIEW;category=android.intent.category.BROWSABLE;end;`;
  }

  return app.iosScheme;
}

export function isMobileDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /android|iphone|ipad|ipod/i.test(navigator.userAgent);
}

export function openUpiApp(app: UpiAppOption): void {
  const url = getUpiAppLaunchUrl(app);
  window.location.href = url;
}
