export interface BookingService {
  id: string;
  name: string;
}

export interface Professional {
  id: number;
  name: string;
  email: string;
  businessHours: BusinessHour[];
}

export interface BusinessHour {
  dayOfWeek: number;
  openTime: string;
  closeTime: string;
}

export interface AvailableTimeSlot {
  date: string; // formato ISO (yyyy-MM-dd)
  time: string; // formato HH:mm
  startInstant: string;
  localDate: string;
  localTime: string;
}

export type PaymentMethod = 'PIX' | 'CREDIT_CARD';

export interface PaymentDetails {
  name: string;
  email: string;
  method: PaymentMethod;
}

export interface AvailablePaymentMethodsResponse {
  paymentMethods: string[];
}

export interface PaymentConfirmation {
  paid: boolean;
  paymentStatus: string;
  confirmationStatus: 'CONFIRMED' | 'CONFIRMATION_PENDING';
  hasAppointment: boolean;
  service: string | null;
  professional: string | null;
  date: string | null;
  time: string | null;
  phoneNumberChannel: string;
  startInstant: string | null;
  timeZone: string;
}
