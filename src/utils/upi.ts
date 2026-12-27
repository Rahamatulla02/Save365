import type { UpiAppId } from '../types';

export interface UpiAppOption {
  id: UpiAppId;
  name: string;
  subtitle: string;
  launchUrl: string;
}

export const UPI_APPS: UpiAppOption[] = [
  {
    id: 'gpay',
    name: 'Google Pay',
    subtitle: 'Open app',
    launchUrl: 'tez://',
  },
  {
    id: 'phonepe',
    name: 'PhonePe',
    subtitle: 'Open app',
    launchUrl: 'phonepe://',
  },
  {
    id: 'paytm',
    name: 'Paytm',
    subtitle: 'Open app',
    launchUrl: 'paytmmp://',
  },
  {
    id: 'other',
    name: 'Other UPI App',
    subtitle: 'Use your device’s UPI handler',
    launchUrl: 'upi://pay',
  },
];
