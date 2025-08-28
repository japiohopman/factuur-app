import React, { useState, useMemo } from 'react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Legend, PieChart, Pie, Cell } from 'recharts';
import { Shift, Invoice, Expense, Client, VatRate, ExpenseCategory } from '../types';
import { calculateShiftTotals, calculateExpenseTotals, formatCurrency } from '../lib/helpers';

interface DashboardProps {
  shifts: Shift[];
  invoices: Invoice[];
  expenses: Expense[];
  clients: Client[];
  expenseCategories: ExpenseCategory[];
}

interface VatReport {
    revenue: number;
    vatReceived: { [key in VatRate]?: number };
    vatPaid: { [key in VatRate]?: number };
    totalVatReceived: number;
    totalVatPaid: number;
    vatToPay: number;
}

const getVatReminderDetails = () => {
    const today = new Date();
    const month = today.getMonth(); // 0-11
    const year = today.getFullYear();

    let quarterName = '';
    let deadline = '';
    let quarterStartDate: Date | null = null;
    let quarterEndDate: Date | null = null;

    // Check for Q4 filing period (January)
    if (month === 0) {
        quarterName = `Q4 ${year - 1} (okt-dec)`;
        deadline = `31 januari ${year}`;
        quarterStartDate = new Date(year - 1, 9, 1);
        quarterEndDate = new Date(year - 1, 11, 31);
    }
    // Check for Q1 filing period (April)
    else if (month === 3) {
        quarterName = `Q1 ${year} (jan-mrt)`;
        deadline = `30 april ${year}`;
        quarterStartDate = new Date(year, 0, 1);
        quarterEndDate = new Date(year, 2, 31);
    }
    // Check for Q2 filing period (July)
    else if (month === 6) {
        quarterName = `Q2 ${year} (apr-jun)`;
        deadline = `31 juli ${year}`;
        quarterStartDate = new Date(year, 3, 1);
        quarterEndDate = new Date(year, 5, 30);
    }
    // Check for Q3 filing period (October)
    else if (month === 9) {
        quarterName = `Q3 ${year} (jul-sep)`;
        deadline = `31 oktober ${year}`;
        quarterStartDate = new Date(year, 6, 1);
        quarterEndDate = new Date(year, 8, 30);
    }

    if (quarterName && quarterStartDate && quarterEndDate) {
        return {
            show: true,
            quarterName,
            deadline,
            startDate: quarterStartDate.toISOString().split('T')[0],
            endDate: quarterEndDate.toISOString().split('T')[0],
        };
    }

    return { show: false, quarterName: '', deadline: '', startDate: '', endDate: '' };
};


interface ExpenseByCategory {
    name: string;
    value: number;
}

const Dashboard: React.FC<DashboardProps> = ({ shifts, invoices, expenses, clients, expenseCategories }) => {
  const currentMonth = new Date().getMonth();
  const currentYear = new Date().getFullYear();

  // --- Monthly Chart Data ---
  const monthlyData = useMemo(() => {
    const data = Array.from({ length: 12 }, (_, i) => {
      const date = new Date(currentYear, i, 1);
      return {
        name: date.toLocaleString('nl-NL', { month: 'short' }),
        omzet: 0,
        uren: 0
      };
    });

    shifts.forEach(shift => {
      const shiftDate = new Date(shift.date);
      if (shiftDate.getFullYear() === currentYear) {
        const monthIndex = shiftDate.getMonth();
        const { hours } = calculateShiftTotals(shift);
        data[monthIndex].uren += hours;
      }
    });

    invoices.forEach(invoice => {
      const invoiceDate = new Date(invoice.invoiceDate);
      if(invoiceDate.getFullYear() === currentYear) {
        const monthIndex = invoiceDate.getMonth();
        const invoiceShifts = shifts.filter(s => invoice.shiftIds.includes(s.id));
        const invoiceExpenses = expenses.filter(e => invoice.expenseIds && invoice.expenseIds.includes(e.id));
        const shiftsTotal = invoiceShifts.reduce((sum, shift) => sum + calculateShiftTotals(shift).total, 0);
        const expensesTotal = invoiceExpenses.reduce((sum, expense) => sum + calculateExpenseTotals(expense).total, 0);
        data[monthIndex].omzet += shiftsTotal + expensesTotal;
      }
    });
    return data;
  }, [shifts, invoices, expenses, currentYear]);

  // --- Stat Cards Data ---
  const totalRevenue = useMemo(() => invoices.reduce((sum, inv) => {
    const invoiceShifts = shifts.filter(s => inv.shiftIds.includes(s.id));
    const invoiceExpenses = expenses.filter(e => inv.expenseIds && inv.expenseIds.includes(e.id));
    const shiftsTotal = invoiceShifts.reduce((shiftSum, shift) => shiftSum + calculateShiftTotals(shift).total, 0);
    const expensesTotal = invoiceExpenses.reduce((expSum, exp) => expSum + calculateExpenseTotals(exp).total, 0);
    return sum + shiftsTotal + expensesTotal;
  }, 0), [invoices, shifts, expenses]);

  const totalHoursThisMonth = monthlyData[currentMonth].uren;
  const revenueThisMonth = monthlyData[currentMonth].omzet;
  
  const openInvoicesAmount = useMemo(() => invoices
    .filter(inv => inv.status === 'open')
    .reduce((sum, inv) => {
     const invoiceShifts = shifts.filter(s => inv.shiftIds.includes(s.id));
     const invoiceExpenses = expenses.filter(e => inv.expenseIds && inv.expenseIds.includes(e.id));
     const shiftsTotal = invoiceShifts.reduce((shiftSum, shift) => shiftSum + calculateShiftTotals(shift).total, 0);
     const expensesTotal = invoiceExpenses.reduce((expSum, exp) => expSum + calculateExpenseTotals(exp).total, 0);
     return sum + shiftsTotal + expensesTotal;
  }, 0), [invoices, shifts, expenses]);

  // --- Client Report State & Logic ---
  const [selectedClientId, setSelectedClientId] = useState<string>('');
  const [selectedYear, setSelectedYear] = useState<number>(new Date().getFullYear());

  const availableYears = useMemo(() => {
    const years = new Set(invoices.map(inv => new Date(inv.invoiceDate).getFullYear()));
    if (!years.has(currentYear)) {
      years.add(currentYear);
    }
    return Array.from(years).sort((a: number, b: number) => b - a);
  }, [invoices, currentYear]);

  const clientReportData = useMemo(() => {
    if (!selectedClientId) return null;
    const clientInvoices = invoices.filter(inv => inv.clientId === selectedClientId && new Date(inv.invoiceDate).getFullYear() === selectedYear);
    let totalInvoiced = 0, totalPaid = 0, totalOpen = 0, totalHours = 0, totalFromShifts = 0;
    
    clientInvoices.forEach(inv => {
      const invoiceShifts = shifts.filter(s => inv.shiftIds.includes(s.id));
      const invoiceExpenses = expenses.filter(e => inv.expenseIds && inv.expenseIds.includes(e.id));
      const { hours, subtotal: shiftsSubtotal, vatAmount: shiftsVat } = invoiceShifts.reduce((acc: { hours: number; subtotal: number; vatAmount: number; }, s) => { const totals = calculateShiftTotals(s); acc.hours += totals.hours; acc.subtotal += totals.subtotal; acc.vatAmount += totals.vatAmount; return acc; }, { hours: 0, subtotal: 0, vatAmount: 0 });
      const expensesTotal = invoiceExpenses.reduce((sum, expense) => sum + calculateExpenseTotals(expense).total, 0);
      const invoiceTotal = Number(shiftsSubtotal) + Number(shiftsVat) + expensesTotal;
      
      totalFromShifts += Number(shiftsSubtotal);
      totalInvoiced += invoiceTotal;
      if (inv.status === 'betaald') totalPaid += invoiceTotal; else totalOpen += invoiceTotal;
      totalHours += hours;
    });
    
    const averageRate = totalHours > 0 ? (totalFromShifts / totalHours) : 0;
    const paymentStatusData = [
      { name: 'Betaald', value: totalPaid },
      { name: 'Openstaand', value: totalOpen },
    ].filter(d => d.value > 0);

    return { totalInvoiced, totalHours, averageRate, invoiceCount: clientInvoices.length, paymentStatusData };
  }, [selectedClientId, selectedYear, invoices, shifts, expenses]);

  // --- VAT Report State & Logic ---
  const [vatStartDate, setVatStartDate] = useState('');
  const [vatEndDate, setVatEndDate] = useState('');
  const [vatReport, setVatReport] = useState<VatReport | null>(null);
  
  // --- VAT Reminder ---
  const vatReminder = useMemo(() => getVatReminderDetails(), []);
  
  const handleVatReminderClick = () => {
      if (vatReminder.show) {
          setVatStartDate(vatReminder.startDate);
          setVatEndDate(vatReminder.endDate);
      }
  };


  const setVatDateRangeForQuarter = (quarter: 'this' | 'last') => {
    const now = new Date();
    let year = now.getFullYear();
    let currentQuarter = Math.floor(now.getMonth() / 3); // 0, 1, 2, 3
    
    if (quarter === 'last') {
        currentQuarter -= 1;
        if (currentQuarter < 0) {
            currentQuarter = 3;
            year -= 1;
        }
    }

    const start = new Date(year, currentQuarter * 3, 1);
    const end = new Date(year, start.getMonth() + 3, 0);
    
    setVatStartDate(start.toISOString().split('T')[0]);
    setVatEndDate(end.toISOString().split('T')[0]);
  };

  const handleGenerateVatReport = () => {
    if (!vatStartDate || !vatEndDate) {
        alert("Selecteer een start- en einddatum.");
        return;
    }
    const start = new Date(vatStartDate);
    const end = new Date(vatEndDate);

    const report: VatReport = {
        revenue: 0,
        vatReceived: {},
        vatPaid: {},
        totalVatReceived: 0,
        totalVatPaid: 0,
        vatToPay: 0,
    };

    // Calculate VAT from paid invoices
    const paidInvoicesInPeriod = invoices.filter(inv => {
        if (inv.status !== 'betaald' || !inv.paymentDate) return false;
        const paymentDate = new Date(inv.paymentDate);
        return paymentDate >= start && paymentDate <= end;
    });

    paidInvoicesInPeriod.forEach(inv => {
        const invoiceItems = [
            ...shifts.filter(s => inv.shiftIds.includes(s.id)),
            ...expenses.filter(e => inv.expenseIds?.includes(e.id))
        ];
        
        invoiceItems.forEach(item => {
            const { subtotal, vatAmount, vatRate } = 'startTime' in item ? { ...calculateShiftTotals(item), vatRate: item.vatRate } : { ...calculateExpenseTotals(item), vatRate: item.vatRate };
            report.revenue += Number(subtotal);
            report.vatReceived[vatRate] = (report.vatReceived[vatRate] || 0) + Number(vatAmount);
            report.totalVatReceived += Number(vatAmount);
        });
    });

    // Calculate VAT from all expenses in the period
    const expensesInPeriod = expenses.filter(exp => {
        const expDate = new Date(exp.date);
        return expDate >= start && expDate <= end;
    });

    expensesInPeriod.forEach(exp => {
        const { vatAmount, vatRate } = { ...calculateExpenseTotals(exp), vatRate: exp.vatRate };
        report.vatPaid[vatRate] = (report.vatPaid[vatRate] || 0) + Number(vatAmount);
        report.totalVatPaid += Number(vatAmount);
    });
    
    report.vatToPay = report.totalVatReceived - report.totalVatPaid;
    setVatReport(report);
  };

    // --- Expenses by Category ---
  const expensesByCategoryData: ExpenseByCategory[] = useMemo(() => {
    const expensesThisYear = expenses.filter(exp => new Date(exp.date).getFullYear() === currentYear);
    
    const categoryTotals = expensesThisYear.reduce((acc, expense) => {
        const { total } = calculateExpenseTotals(expense);
        const categoryId = expense.categoryId || 'none';
        acc[categoryId] = (acc[categoryId] || 0) + total;
        return acc;
    }, {} as Record<string, number>);

    const data: ExpenseByCategory[] = expenseCategories.map(category => ({
        name: category.name,
        value: categoryTotals[category.id] || 0
    }));

    if (categoryTotals.none) {
        data.push({
            name: 'Geen Categorie',
            value: categoryTotals.none
        });
    }
    
    return data
        .filter(item => item.value > 0)
        .sort((a,b) => b.value - a.value);

  }, [expenses, expenseCategories, currentYear]);

  const COLORS = ['#0ea5e9', '#10b981', '#f97316', '#8b5cf6', '#ec4899', '#f59e0b', '#64748b'];


  const StatCard: React.FC<{ title: string; value: string | number; }> = ({ title, value }) => (
    <div className="bg-slate-50 p-4 rounded-lg shadow-sm">
      <h3 className="text-sm font-medium text-slate-500">{title}</h3>
      <p className="text-2xl font-bold text-slate-800 mt-1">{value}</p>
    </div>
  );

  const formatTooltip = (value: number, name: string) => {
    if (name === 'Omzet') return [formatCurrency(value), name];
    if (name === 'Uren') return [`${value.toFixed(2)} uur`, name];
    return [value, name];
  };

  return (
    <div className="p-6 space-y-6">
      <h1 className="text-2xl font-bold text-slate-800">Dashboard</h1>
      
      {vatReminder.show && (
          <div className="bg-yellow-100 border-l-4 border-yellow-500 text-yellow-800 p-4 rounded-md shadow-sm" role="alert">
              <div className="flex">
                  <div className="py-1">
                      <svg className="fill-current h-6 w-6 text-yellow-500 mr-4" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"><path d="M10 18a8 8 0 1 1 0-16 8 8 0 0 1 0 16zm-1-11a1 1 0 0 0-1 1v4a1 1 0 0 0 2 0v-4a1 1 0 0 0-1-1zm1-4a1 1 0 1 0 0 2 1 1 0 0 0 0-2z"/></svg>
                  </div>
                  <div>
                      <p className="font-bold">Herinnering: BTW Aangifte</p>
                      <p className="text-sm mt-1">
                          Het is tijd voor de BTW-aangifte voor <strong>{vatReminder.quarterName}</strong>. De uiterlijke betaal- en aangiftedatum is <strong>{vatReminder.deadline}</strong>.
                      </p>
                      <button 
                          onClick={handleVatReminderClick} 
                          className="mt-2 text-sm font-bold text-yellow-900 underline hover:no-underline"
                      >
                          Vul datums in voor dit kwartaal &raquo;
                      </button>
                  </div>
              </div>
          </div>
      )}

      {/* --- Stat Cards --- */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard title="Omzet Deze Maand" value={formatCurrency(revenueThisMonth)} />
        <StatCard title="Uren Deze Maand" value={`${totalHoursThisMonth.toFixed(2)} uur`} />
        <StatCard title="Openstaande Facturen" value={formatCurrency(openInvoicesAmount)} />
        <StatCard title="Totale Omzet" value={formatCurrency(totalRevenue)} />
      </div>

      {/* --- Monthly Overview --- */}
      <div className="bg-white p-6 rounded-lg shadow-md">
        <h2 className="text-lg font-bold text-slate-800 mb-4">Maandelijks Overzicht ({currentYear})</h2>
        <div className="chart-container">
          <ResponsiveContainer>
            <BarChart data={monthlyData} margin={{ top: 5, right: 20, left: -10, bottom: 5 }}>
              <XAxis dataKey="name" stroke="#64748b" fontSize={12} />
              <YAxis yAxisId="left" stroke="#0ea5e9" fontSize={12} tickFormatter={(value) => `€${value}`} />
              <YAxis yAxisId="right" orientation="right" stroke="#10b981" fontSize={12} tickFormatter={(value) => `${value} u`} />
              <Tooltip formatter={formatTooltip} cursor={{fill: 'rgba(2, 132, 199, 0.1)'}}/>
              <Legend />
              <Bar yAxisId="left" dataKey="omzet" fill="#0ea5e9" name="Omzet" radius={[4, 4, 0, 0]} />
              <Bar yAxisId="right" dataKey="uren" fill="#10b981" name="Uren" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
      
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
          {/* --- Expenses by Category --- */}
          <div className="bg-white p-6 rounded-lg shadow-md">
            <h2 className="text-lg font-bold text-slate-800 mb-4">Uitgaven per Categorie ({currentYear})</h2>
            {expensesByCategoryData.length > 0 ? (
              <div className="chart-container">
                <ResponsiveContainer>
                  <PieChart>
                    <Pie
                      data={expensesByCategoryData}
                      cx="50%"
                      cy="50%"
                      labelLine={false}
                      outerRadius={100}
                      fill="#8884d8"
                      dataKey="value"
                      nameKey="name"
                      label={({ name, percent }) => {
                        const percentage = typeof percent === 'number' ? (percent * 100).toFixed(0) : 0;
                        return `${name} ${percentage}%`;
                      }}
                    >
                      {expensesByCategoryData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(value) => [formatCurrency(value as number), 'Totaal']} />
                    <Legend wrapperStyle={{fontSize: '0.875rem'}}/>
                  </PieChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <p className="text-slate-500 flex items-center justify-center h-full">Geen uitgaven dit jaar om te tonen.</p>
            )}
          </div>
          
          {/* --- VAT Report --- */}
          <div className="bg-white p-6 rounded-lg shadow-md">
            <h2 className="text-lg font-bold text-slate-800 mb-4">BTW Rapportage</h2>
            <div className="flex flex-wrap items-end gap-4 mb-4 pb-4 border-b border-slate-200">
                <div className="grid grid-cols-2 gap-4 flex-grow">
                  <div>
                      <label htmlFor="vat-start-date" className="block text-sm font-medium text-slate-700">Startdatum</label>
                      <input id="vat-start-date" type="date" value={vatStartDate} onChange={e => setVatStartDate(e.target.value)} className="mt-1 input-field"/>
                  </div>
                  <div>
                      <label htmlFor="vat-end-date" className="block text-sm font-medium text-slate-700">Einddatum</label>
                      <input id="vat-end-date" type="date" value={vatEndDate} onChange={e => setVatEndDate(e.target.value)} className="mt-1 input-field"/>
                  </div>
                </div>
                <div className="flex items-center space-x-2">
                     <button type="button" onClick={() => setVatDateRangeForQuarter('this')} className="btn-quick-date">Dit Kwartaal</button>
                     <button type="button" onClick={() => setVatDateRangeForQuarter('last')} className="btn-quick-date">Vorig Kwartaal</button>
                </div>
                <button onClick={handleGenerateVatReport} className="btn-primary h-fit">Genereer</button>
            </div>
            
            {vatReport ? (
                <div className="space-y-4">
                    <div className="bg-slate-50 p-4 rounded-lg">
                        <h3 className="font-bold text-slate-700">Inkomsten</h3>
                        <div className="mt-2 space-y-1 text-sm">
                            <div className="flex justify-between"><span>Totale omzet (ex. BTW):</span> <strong>{formatCurrency(vatReport.revenue)}</strong></div>
                            <div className="border-t pt-2 mt-2">
                                <div className="flex justify-between font-semibold"><span>Totaal ontvangen BTW:</span> <span>{formatCurrency(vatReport.totalVatReceived)}</span></div>
                                {Object.entries(vatReport.vatReceived).map(([rate, amount]) => (
                                    <div key={`rec-${rate}`} className="flex justify-between text-slate-600 pl-4"><span>BTW {rate}%:</span> <span>{formatCurrency(amount as number)}</span></div>
                                ))}
                            </div>
                        </div>
                    </div>
                     <div className="bg-slate-50 p-4 rounded-lg">
                        <h3 className="font-bold text-slate-700">Uitgaven</h3>
                        <div className="mt-2 space-y-1 text-sm">
                            <div className="flex justify-between font-semibold"><span>Totaal betaalde BTW:</span> <span>{formatCurrency(vatReport.totalVatPaid)}</span></div>
                            {Object.entries(vatReport.vatPaid).map(([rate, amount]) => (
                                <div key={`paid-${rate}`} className="flex justify-between text-slate-600 pl-4"><span>BTW {rate}%:</span> <span>{formatCurrency(amount as number)}</span></div>
                            ))}
                        </div>
                    </div>
                    <div className="mt-4 p-4 rounded-lg bg-sky-100 border border-sky-300 text-sky-800">
                        <div className="flex justify-between items-center text-lg">
                            <strong className="font-bold">
                               {vatReport.vatToPay >= 0 ? 'Af te dragen BTW:' : 'Terug te vorderen BTW:'}
                            </strong> 
                            <strong className="font-bold text-2xl">{formatCurrency(Math.abs(vatReport.vatToPay))}</strong>
                        </div>
                    </div>
                </div>
            ) : (<p className="text-slate-500">Selecteer een periode en genereer een rapport.</p>)}
          </div>
      </div>
      

      {/* --- Client Report --- */}
      <div className="bg-white p-6 rounded-lg shadow-md">
        <h2 className="text-lg font-bold text-slate-800 mb-4">Rapportage per Klant</h2>
        <div className="flex flex-wrap gap-4 mb-6 pb-6 border-b border-slate-200">
          <div>
            <label htmlFor="client-select" className="block text-sm font-medium text-slate-700">Klant</label>
            <select id="client-select" value={selectedClientId} onChange={(e) => setSelectedClientId(e.target.value)} className="mt-1 input-field">
              <option value="">-- Selecteer een klant --</option>
              {clients.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="year-select" className="block text-sm font-medium text-slate-700">Jaar</label>
            <select id="year-select" value={selectedYear} onChange={(e) => setSelectedYear(parseInt(e.target.value))} className="mt-1 input-field">
              {availableYears.map(year => <option key={year} value={year}>{year}</option>)}
            </select>
          </div>
        </div>

        {clientReportData ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="md:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-6">
               <StatCard title="Totaal Gefactureerd" value={formatCurrency(clientReportData.totalInvoiced)} />
               <StatCard title="Totaal Uren" value={`${clientReportData.totalHours.toFixed(2)} uur`} />
               <StatCard title="Gem. Uurtarief (ex BTW)" value={formatCurrency(clientReportData.averageRate)} />
               <StatCard title="Aantal Facturen" value={clientReportData.invoiceCount} />
            </div>
            <div className="flex flex-col items-center">
               <h3 className="text-sm font-medium text-slate-500 mb-2 text-center">Betalingsstatus</h3>
               {clientReportData.paymentStatusData.length > 0 ? (
                <ResponsiveContainer width="100%" height={150}>
                  <PieChart>
                    <Pie data={clientReportData.paymentStatusData} cx="50%" cy="50%" labelLine={false} outerRadius={60} fill="#8884d8" dataKey="value" nameKey="name" label={({ name, percent }) => {
                        const percentage = typeof percent === 'number' ? (percent * 100).toFixed(0) : 0;
                        return `${name} ${percentage}%`;
                      }}>
                      {clientReportData.paymentStatusData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.name === 'Betaald' ? '#10b981' : '#ef4444'} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(value) => formatCurrency(value as number)} />
                  </PieChart>
                </ResponsiveContainer>
               ) : ( <p className="text-slate-500 mt-10">Geen facturen om status van te tonen.</p> )}
            </div>
          </div>
        ) : ( <p className="text-slate-500">Selecteer een klant en jaar om een rapport te zien.</p> )}
      </div>

      
    </div>
  );
};

export default Dashboard;