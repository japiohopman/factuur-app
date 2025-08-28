
import React from 'react';
import { Invoice, Client, UserSettings, Shift, Expense } from '../types';
import { formatDate, formatCurrency, calculateShiftTotals, calculateExpenseTotals } from '../lib/helpers';

interface InvoiceTemplateProps {
  invoice: Invoice;
  client: Client;
  userSettings: UserSettings;
  shifts: Shift[];
  expenses: Expense[];
  invoiceId: string;
}

const InvoiceTemplate: React.FC<InvoiceTemplateProps> = ({ invoice, client, userSettings, shifts, expenses, invoiceId }) => {
  const shiftTotals = shifts.reduce(
    (acc, shift) => {
      const { subtotal, vatAmount } = calculateShiftTotals(shift);
      acc.subtotal += subtotal;
      acc.vatAmount += vatAmount;
      return acc;
    },
    { subtotal: 0, vatAmount: 0 }
  );

  const expenseTotals = expenses.reduce(
    (acc, expense) => {
      const { subtotal, vatAmount } = calculateExpenseTotals(expense);
      acc.subtotal += subtotal;
      acc.vatAmount += vatAmount;
      return acc;
    },
    { subtotal: 0, vatAmount: 0 }
  );

  const totals = {
    subtotal: shiftTotals.subtotal + expenseTotals.subtotal,
    vatAmount: shiftTotals.vatAmount + expenseTotals.vatAmount,
    total: shiftTotals.subtotal + expenseTotals.subtotal + shiftTotals.vatAmount + expenseTotals.vatAmount,
  };

  const vatBreakdown = [...shifts, ...expenses].reduce((acc, item) => {
    const { subtotal, vatAmount } = 'startTime' in item ? calculateShiftTotals(item) : calculateExpenseTotals(item);
    if (!acc[item.vatRate]) {
      acc[item.vatRate] = { subtotal: 0, vatAmount: 0 };
    }
    acc[item.vatRate].subtotal += subtotal;
    acc[item.vatRate].vatAmount += vatAmount;
    return acc;
  }, {} as Record<number, { subtotal: number; vatAmount: number }>);


  return (
    <div id={invoiceId} className="bg-white p-12 font-sans text-sm text-gray-800">
      <div className="grid grid-cols-2 gap-12">
        <div>
          {userSettings.logo && <img src={userSettings.logo} alt="Bedrijfslogo" className="max-h-24 mb-6" />}
          <h2 className="font-bold text-lg mb-2">{userSettings.companyName || userSettings.name}</h2>
          <p>{userSettings.address}</p>
          <p>{userSettings.zipCode} {userSettings.city}</p>
          <p>Email: {userSettings.email}</p>
          <p>Telefoon: {userSettings.phone}</p>
          <p>KvK: {userSettings.kvkNumber}</p>
          <p>BTW: {userSettings.vatNumber}</p>
          <p>IBAN: {userSettings.iban}</p>
        </div>
        <div className="text-right">
          <h1 className="text-4xl font-bold text-gray-800 mb-6">FACTUUR</h1>
          <div className="mb-2">
            <span className="font-bold">Factuurnummer: </span>
            <span>{invoice.invoiceNumber}</span>
          </div>
          <div className="mb-2">
            <span className="font-bold">Factuurdatum: </span>
            <span>{formatDate(invoice.invoiceDate)}</span>
          </div>
          <div>
            <span className="font-bold">Vervaldatum: </span>
            <span>{formatDate(invoice.dueDate)}</span>
          </div>
        </div>
      </div>

      <div className="mt-12">
        <h3 className="font-bold mb-2">Factuur aan:</h3>
        <p>{client.name}</p>
        <p>{client.address}</p>
        <p>{client.zipCode} {client.city}</p>
      </div>

      <div className="mt-10">
        <table className="w-full">
          <thead className="border-b-2 border-gray-800">
            <tr className="text-left font-bold">
              <th className="py-2">Datum</th>
              <th className="py-2">Omschrijving</th>
              <th className="py-2 text-right">Uren</th>
              <th className="py-2 text-right">Tarief</th>
              <th className="py-2 text-right">Bedrag</th>
            </tr>
          </thead>
          <tbody>
            {shifts.map(shift => {
              const { hours, subtotal } = calculateShiftTotals(shift);
              return (
                <tr key={shift.id} className="border-b border-gray-200">
                  <td className="py-2">{formatDate(shift.date)}</td>
                  <td className="py-2">{shift.description}</td>
                  <td className="py-2 text-right">{hours.toFixed(2)}</td>
                  <td className="py-2 text-right">{formatCurrency(shift.hourlyRate)}</td>
                  <td className="py-2 text-right">{formatCurrency(subtotal)}</td>
                </tr>
              );
            })}
          </tbody>
          {expenses.length > 0 && (
            <tbody className="border-t-2 border-gray-300">
                 <tr className="text-left font-bold">
                    <td className="py-2 pt-4" colSpan={4}>Onkosten</td>
                 </tr>
                {expenses.map(expense => {
                    const { subtotal } = calculateExpenseTotals(expense);
                    return (
                        <tr key={expense.id} className="border-b border-gray-200">
                            <td className="py-2">{formatDate(expense.date)}</td>
                            <td className="py-2">{expense.description}</td>
                            <td className="py-2 text-right">-</td>
                            <td className="py-2 text-right">-</td>
                            <td className="py-2 text-right">{formatCurrency(subtotal)}</td>
                        </tr>
                    );
                })}
            </tbody>
           )}
        </table>
      </div>

      <div className="mt-8 flex justify-end">
        <div className="w-1/2">
          <table className="w-full">
            <tbody>
              <tr>
                <td className="font-bold py-1">Subtotaal</td>
                <td className="text-right py-1">{formatCurrency(totals.subtotal)}</td>
              </tr>
              {Object.entries(vatBreakdown).map(([rate, amounts]) => (
                <tr key={rate}>
                  <td className="font-bold py-1">BTW {rate}%</td>
                  <td className="text-right py-1">{formatCurrency((amounts as { vatAmount: number }).vatAmount)}</td>
                </tr>
              ))}
              <tr className="border-t-2 border-gray-800">
                <td className="font-bold text-lg py-2">Totaal</td>
                <td className="text-right font-bold text-lg py-2">{formatCurrency(totals.total)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div className="mt-12 text-xs text-gray-600">
        <p>
          Wij verzoeken u vriendelijk om het totaalbedrag van {formatCurrency(totals.total)} binnen 30 dagen over te maken op IBAN {userSettings.iban} ten name van {userSettings.companyName || userSettings.name}, onder vermelding van het factuurnummer {invoice.invoiceNumber}.
        </p>
      </div>
    </div>
  );
};

export default InvoiceTemplate;