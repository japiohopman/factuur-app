import { Shift, Expense, VatRate } from '../types';

export const calculateDuration = (startTime: string, endTime: string, breakMinutes: number): number => {
  const start = new Date(`1970-01-01T${startTime}:00`);
  const end = new Date(`1970-01-01T${endTime}:00`);

  if (end < start) {
    end.setDate(end.getDate() + 1);
  }

  const diffMs = end.getTime() - start.getTime();
  const diffHours = diffMs / (1000 * 60 * 60);
  const breakHours = breakMinutes / 60;
  
  return Math.max(0, diffHours - breakHours);
};

export const calculateShiftTotals = (shift: Shift): { hours: number; subtotal: number; vatAmount: number; total: number } => {
  const hours = calculateDuration(shift.startTime, shift.endTime, shift.breakMinutes);
  const subtotal = hours * shift.hourlyRate;
  const vatAmount = subtotal * (shift.vatRate / 100);
  const total = subtotal + vatAmount;
  return { hours, subtotal, vatAmount, total };
};

export const calculateExpenseTotals = (expense: Expense): { subtotal: number; vatAmount: number; total: number } => {
  const subtotal = expense.amount;
  const vatAmount = subtotal * (expense.vatRate / 100);
  const total = subtotal + vatAmount;
  return { subtotal, vatAmount, total };
};

export const formatCurrency = (amount: number): string => {
  return new Intl.NumberFormat('nl-NL', {
    style: 'currency',
    currency: 'EUR',
  }).format(amount);
};

export const formatDate = (dateString: string): string => {
  const date = new Date(dateString);
  return new Intl.DateTimeFormat('nl-NL', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(date);
};

export const getNextInvoiceNumber = (invoices: { invoiceNumber: string }[]): string => {
  const currentYear = new Date().getFullYear();
  const yearInvoices = invoices.filter(inv => inv.invoiceNumber.startsWith(String(currentYear)));

  if (yearInvoices.length === 0) {
    return `${currentYear}-001`;
  }

  const lastInvoiceNum = Math.max(
    ...yearInvoices.map(inv => parseInt(inv.invoiceNumber.split('-')[1], 10))
  );

  const nextNum = lastInvoiceNum + 1;
  return `${currentYear}-${String(nextNum).padStart(3, '0')}`;
};