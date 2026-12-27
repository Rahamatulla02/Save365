import type { UpiAppId } from '../types';

export interface UpiAppOption {
  id: UpiAppId;
  name: string;
  shortName: string;
  subtitle: string;
  scheme: string;
  androidPackage?: string;
}

export const UPI_APPS: UpiAppOption[] = [
  {
    id: 'gpay',
    name: 'Google Pay',
    shortName: 'GPay',
    subtitle: 'Opens Google Pay directly',
    scheme: 'tez://upi/pay',
    androidPackage: 'com.google.android.apps.nbu.paisa.user',
  },
  {
    id: 'phonepe',
    name: 'PhonePe',
    shortName: 'PhonePe',
    subtitle: 'Opens PhonePe directly',
    scheme: 'phonepe://pay',
    androidPackage: 'com.phonepe.app',
  },
  {
    id: 'paytm',
    name: 'Paytm',
    shortName: 'Paytm',
    subtitle: 'Opens Paytm UPI directly',
    scheme: 'paytmmp://pay',
    androidPackage: 'net.one97.paytm',
  },
  {
    id: 'other',
    name: 'Other UPI App',
    shortName: 'Other UPI',
    subtitle: 'BHIM, CRED, Amazon Pay & more',
    scheme: 'upi://pay',
  },
];

// Validates standard Indian UPI VPA format (e.g. name@okaxis, 9876543210@ybl)
const UPI_ID_REGEX = /^[a-zA-Z0-9._-]{2,256}@[a-zA-Z0-9]{2,64}$/;

export function isValidUpiId(value: string): boolean {
  return UPI_ID_REGEX.test(value.trim());
}

const UPI_PHONE_ALIAS = /^([6-9][0-9]{9})@mapper$/;

export function phoneToUpiId(input: string): string {
  const number = input.trim().replace(/[\s()-]/g, '').replace(/^\+91/, '');
  return /^[6-9][0-9]{9}$/.test(number) ? `${number}@mapper` : '';
}

export function parseUpiRecipient(input: string): string {
  return isValidUpiId(input) ? input.trim() : phoneToUpiId(input);
}

export function upiIdToPhone(upiId: string): string {
  return UPI_PHONE_ALIAS.exec(upiId)?.[1] ?? '';
}

export function isAndroidDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /android/i.test(navigator.userAgent);
}

export function buildUpiQueryParams(
  upiId: string,
  payeeName: string,
  amount: number
): string {
  const cleanName = payeeName.trim() || 'Save365 Vault';
  const note = `Save365 Challenge - Rs ${amount}`;
  const params = new URLSearchParams({
    pa: upiId.trim(),
    pn: cleanName,
    am: amount.toFixed(2),
    cu: 'INR',
    tn: note,
  });
  // UPI apps prefer %20 over + for spaces
  return params.toString().replace(/\+/g, '%20');
}

export function buildStandardUpiUri(
  upiId: string,
  payeeName: string,
  amount: number
): string {
  return `upi://pay?${buildUpiQueryParams(upiId, payeeName, amount)}`;
}

export function buildUpiAppDeepLink(
  appId: UpiAppId,
  upiId: string,
  payeeName: string,
  amount: number
): string {
  const query = buildUpiQueryParams(upiId, payeeName, amount);
  const app = UPI_APPS.find((item) => item.id === appId);
  if (!app || app.id === 'other') {
    return `upi://pay?${query}`;
  }

  // On Android Chrome, app-specific schemes (tez://, phonepe://, paytmmp://) or
  // intent:// links hand off cleanly to the chosen installed UPI app.
  return `${app.scheme}?${query}`;
}

export function buildAndroidIntentLink(
  appId: UpiAppId,
  upiId: string,
  payeeName: string,
  amount: number
): string {
  const query = buildUpiQueryParams(upiId, payeeName, amount);
  const app = UPI_APPS.find((item) => item.id === appId);
  if (!app?.androidPackage) {
    return `upi://pay?${query}`;
  }
  return `intent://pay?${query}#Intent;scheme=upi;package=${app.androidPackage};end`;
}

export function launchUpiPayment(
  appId: UpiAppId,
  upiId: string,
  payeeName: string,
  amount: number
): { uri: string; isAndroid: boolean } {
  const android = isAndroidDevice();
  const uri =
    android && appId !== 'other'
      ? buildAndroidIntentLink(appId, upiId, payeeName, amount)
      : buildUpiAppDeepLink(appId, upiId, payeeName, amount);

  const link = document.createElement('a');
  link.href = uri;
  link.rel = 'noopener noreferrer';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  return { uri: buildStandardUpiUri(upiId, payeeName, amount), isAndroid: android };
}
