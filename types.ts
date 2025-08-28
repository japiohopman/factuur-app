export interface UserSettings {
  companyName: string;
  name: string;
  address: string;
  zipCode: string;
  city: string;
  phone: string;
  email: string;
  kvkNumber: string;
  vatNumber: string;
  iban: string;
  defaultHourlyRate: number;
  logo: string | null; // Base64 encoded image
}

export interface Client {
  id: string;
  name: string;
  address: string;
  zipCode: string;
  city: string;
  kvkNumber?: string;
  vatNumber?: string;
  email?: string;
}

export enum VatRate {
  NINE = 9,
  TWENTY_ONE = 21,
  ZERO = 0,
}

export interface Shift {
  id: string;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  breakMinutes: number;
  hourlyRate: number;
  vatRate: VatRate;
  description: string;
  clientId?: string;
}

export interface Expense {
  id: string;
  date: string; // YYYY-MM-DD
  description: string;
  amount: number; // Pre-tax amount
  vatRate: VatRate;
  clientId?: string;
  receiptImage?: string; // Base64 encoded image
  categoryId?: string;
}

export interface Invoice {
  id: string;
  invoiceNumber: string;
  clientId: string;
  invoiceDate: string; // YYYY-MM-DD
  dueDate: string; // YYYY-MM-DD
  shiftIds: string[];
  expenseIds: string[];
  status: 'open' | 'betaald';
  paymentDate?: string; // YYYY-MM-DD
}

export interface ShiftTemplate {
  id: string;
  templateName: string;
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  breakMinutes: number;
  hourlyRate: number;
  vatRate: VatRate;
  description: string;
}

export interface ExpenseTemplate {
  id: string;
  templateName: string;
  description: string;
  amount: number; // Pre-tax amount
  vatRate: VatRate;
}

export interface ExpenseCategory {
  id: string;
  name: string;
}
