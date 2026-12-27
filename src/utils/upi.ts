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
    subtitle: 'Open payment page',
    androidPackage: 'com.google.android.apps.nbu.paisa.user',
    iosScheme: 'tez://upi/pay',
  },
  {
    id: 'phonepe',
    name: 'PhonePe',
    subtitle: 'Open payment page',
    androidPackage: 'com.phonepe.app',
    iosScheme: 'phonepe://pay',
  },
  {
    id: 'paytm',
    name: 'Paytm',
    subtitle: 'Open payment page',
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

// Validates standard Indian UPI VPA format (e.g. name@okaxis, 9876543210@ybl)
const UPI_ID_REGEX = /^[a-zA-Z0-9._-]{2,256}@[a-zA-Z]{2,64}$/;

export function isValidUpiId(value: string): boolean {
  return UPI_ID_REGEX.test(value.trim());
}

export function buildUpiQueryParams(
  upiId: string,
  payeeName: string,
  amount: number
): string {
  const cleanName = payeeName.trim() || 'Save365 Vault';
  const note = `Save365 Day ${amount}`;
  const params = new URLSearchParams({
    pa: upiId.trim(),
    pn: cleanName,
    am: amount.toFixed(2),
    cu: 'INR',
    tn: note,
  });
  return params.toString().replace(/\+/g, '%20');
}

export function buildStandardUpiUri(
  upiId: string,
  payeeName: string,
  amount: number
): string {
  return `upi://pay?${buildUpiQueryParams(upiId, payeeName, amount)}`;
}

export function getUpiAppLaunchUrl(
  app: UpiAppOption,
  upiId: string,
  payeeName: string,
  amount: number
): string {
  const query = buildUpiQueryParams(upiId, payeeName, amount);
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  const isAndroid = /android/i.test(ua);

  if (isAndroid && app.androidPackage) {
    // Opens the selected app's payment page directly via NPCI-compliant upi://pay intent
    // with full pa, pn, am, cu, and tn parameters (no Play Store fallback URL).
    return `intent://pay?${query}#Intent;scheme=upi;package=${app.androidPackage};action=android.intent.action.VIEW;category=android.intent.category.BROWSABLE;end;`;
  }

  return `${app.iosScheme}?${query}`;
}

export function isMobileDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /android|iphone|ipad|ipod/i.test(navigator.userAgent);
}
