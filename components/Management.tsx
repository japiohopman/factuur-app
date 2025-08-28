import React, { useState, useRef } from 'react';
import { Shift, Client, Invoice, VatRate, UserSettings, Expense, ShiftTemplate, ExpenseTemplate, ExpenseCategory } from '../types';
import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import { calculateShiftTotals, calculateExpenseTotals, formatCurrency, formatDate, getNextInvoiceNumber, calculateDuration } from '../lib/helpers';
import InvoiceTemplate from './InvoiceTemplate';

interface ManagementProps {
  shifts: Shift[];
  setShifts: React.Dispatch<React.SetStateAction<Shift[]>>;
  clients: Client[];
  setClients: React.Dispatch<React.SetStateAction<Client[]>>;
  invoices: Invoice[];
  setInvoices: React.Dispatch<React.SetStateAction<Invoice[]>>;
  expenses: Expense[];
  setExpenses: React.Dispatch<React.SetStateAction<Expense[]>>;
  shiftTemplates: ShiftTemplate[];
  setShiftTemplates: React.Dispatch<React.SetStateAction<ShiftTemplate[]>>;
  expenseTemplates: ExpenseTemplate[];
  setExpenseTemplates: React.Dispatch<React.SetStateAction<ExpenseTemplate[]>>;
  expenseCategories: ExpenseCategory[];
  setExpenseCategories: React.Dispatch<React.SetStateAction<ExpenseCategory[]>>;
  userSettings: UserSettings;
}

type Tab = 'shifts' | 'clients' | 'invoices' | 'expenses' | 'templates' | 'categories';

const emptyShift: Omit<Shift, 'id'> = {
  date: new Date().toISOString().split('T')[0],
  startTime: '18:00',
  endTime: '02:00',
  breakMinutes: 30,
  description: 'Dienst als kok',
  hourlyRate: 30,
  vatRate: VatRate.NINE,
  clientId: '',
};

const emptyClient: Omit<Client, 'id'> = {
  name: '',
  address: '',
  zipCode: '',
  city: '',
  kvkNumber: '',
  vatNumber: '',
  email: '',
};

const emptyExpense: Omit<Expense, 'id'> = {
  date: new Date().toISOString().split('T')[0],
  description: '',
  amount: 0,
  vatRate: VatRate.TWENTY_ONE,
  clientId: '',
  receiptImage: '',
  categoryId: undefined,
};

const emptyShiftTemplate: Omit<ShiftTemplate, 'id'> = {
    templateName: '',
    description: 'Dienst als kok',
    startTime: '18:00',
    endTime: '02:00',
    breakMinutes: 30,
    hourlyRate: 30,
    vatRate: VatRate.NINE,
};

const emptyExpenseTemplate: Omit<ExpenseTemplate, 'id'> = {
    templateName: '',
    description: '',
    amount: 0,
    vatRate: VatRate.TWENTY_ONE,
};

const emptyCategory: Omit<ExpenseCategory, 'id'> = {
    name: '',
};


const Management: React.FC<ManagementProps> = ({
    shifts, setShifts,
    clients, setClients,
    invoices, setInvoices,
    expenses, setExpenses,
    shiftTemplates, setShiftTemplates,
    expenseTemplates, setExpenseTemplates,
    expenseCategories, setExpenseCategories,
    userSettings
}) => {
  const [activeTab, setActiveTab] = useState<Tab>('shifts');
  const shiftFormRef = useRef<HTMLFormElement>(null);
  
  // Shift State
  const [shiftForm, setShiftForm] = useState<Omit<Shift, 'id'>>({...emptyShift, hourlyRate: userSettings.defaultHourlyRate});
  const [editingShiftId, setEditingShiftId] = useState<string | null>(null);

  // Client State
  const [clientForm, setClientForm] = useState<Omit<Client, 'id'>>(emptyClient);
  const [editingClientId, setEditingClientId] = useState<string | null>(null);

  // Expense State
  const [expenseForm, setExpenseForm] = useState<Omit<Expense, 'id'>>(emptyExpense);
  const [editingExpenseId, setEditingExpenseId] = useState<string | null>(null);
  const [viewingReceiptUrl, setViewingReceiptUrl] = useState<string | null>(null);

  // Invoice State
  const [isInvoiceModalOpen, setIsInvoiceModalOpen] = useState(false);
  const [invoiceGenClientId, setInvoiceGenClientId] = useState('');
  const [invoiceGenStartDate, setInvoiceGenStartDate] = useState('');
  const [invoiceGenEndDate, setInvoiceGenEndDate] = useState('');
  const [viewingInvoice, setViewingInvoice] = useState<Invoice | null>(null);

  // Template State
  const [shiftTemplateForm, setShiftTemplateForm] = useState<Omit<ShiftTemplate, 'id'>>(emptyShiftTemplate);
  const [editingShiftTemplateId, setEditingShiftTemplateId] = useState<string | null>(null);
  const [expenseTemplateForm, setExpenseTemplateForm] = useState<Omit<ExpenseTemplate, 'id'>>(emptyExpenseTemplate);
  const [editingExpenseTemplateId, setEditingExpenseTemplateId] = useState<string | null>(null);

  // Category State
  const [categoryForm, setCategoryForm] = useState<Omit<ExpenseCategory, 'id'>>(emptyCategory);
  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(null);
  

  const handleShiftChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setShiftForm(prev => ({ ...prev, [name]: name.includes('Rate') || name.includes('Minutes') ? parseFloat(value) : value }));
  };

  const handleShiftSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingShiftId) {
      setShifts(shifts.map(s => s.id === editingShiftId ? { ...shiftForm, id: editingShiftId } : s));
      setEditingShiftId(null);
    } else {
      setShifts([...shifts, { ...shiftForm, id: crypto.randomUUID() }]);
    }
    setShiftForm({...emptyShift, hourlyRate: userSettings.defaultHourlyRate, date: new Date().toISOString().split('T')[0]});
  };

  const editShift = (shift: Shift) => {
    setEditingShiftId(shift.id);
    setShiftForm(shift);
    shiftFormRef.current?.scrollIntoView({ behavior: 'smooth' });
  };
  
  const copyShift = (shift: Shift) => {
    const { id, ...shiftDataToCopy } = shift;
    setEditingShiftId(null); // Ensure we're in "add" mode
    setShiftForm({
        ...shiftDataToCopy,
        date: new Date().toISOString().split('T')[0], // Default to today's date
    });
    shiftFormRef.current?.scrollIntoView({ behavior: 'smooth' });
  };


  const deleteShift = (id: string) => {
    if (window.confirm('Weet je zeker dat je deze dienst wilt verwijderen?')) {
      setShifts(shifts.filter(s => s.id !== id));
    }
  };

  const applyShiftTemplate = (template: ShiftTemplate) => {
    const { id, templateName, ...templateData } = template;
    setShiftForm({
        ...templateData,
        date: new Date().toISOString().split('T')[0],
        clientId: ''
    });
    shiftFormRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleClientChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setClientForm(prev => ({ ...prev, [name]: value }));
  };

  const handleClientSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingClientId) {
      setClients(clients.map(c => c.id === editingClientId ? { ...clientForm, id: editingClientId } : c));
      setEditingClientId(null);
    } else {
      setClients([...clients, { ...clientForm, id: crypto.randomUUID() }]);
    }
    setClientForm(emptyClient);
  };
  
  const editClient = (client: Client) => {
    setEditingClientId(client.id);
    setClientForm(client);
  };

  const deleteClient = (id: string) => {
    if (window.confirm('Weet je zeker dat je deze klant wilt verwijderen?')) {
      setClients(clients.filter(c => c.id !== id));
    }
  };

    const handleExpenseChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
        const { name, value } = e.target;
        setExpenseForm(prev => ({ ...prev, [name]: name === 'amount' || name === 'vatRate' ? parseFloat(value) : value }));
    };
    
    const handleReceiptChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            const reader = new FileReader();
            reader.onloadend = () => {
                setExpenseForm(prev => ({ ...prev, receiptImage: reader.result as string }));
            };
            reader.readAsDataURL(file);
        }
    };

    const handleExpenseSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (editingExpenseId) {
            setExpenses(expenses.map(ex => ex.id === editingExpenseId ? { ...expenseForm, id: editingExpenseId } : ex));
            setEditingExpenseId(null);
        } else {
            setExpenses([...expenses, { ...expenseForm, id: crypto.randomUUID() }]);
        }
        setExpenseForm(emptyExpense);
    };

    const editExpense = (expense: Expense) => {
        setEditingExpenseId(expense.id);
        setExpenseForm(expense);
    };

    const deleteExpense = (id: string) => {
        if (window.confirm('Weet je zeker dat je deze uitgave wilt verwijderen?')) {
            setExpenses(expenses.filter(ex => ex.id !== id));
        }
    };
    
    const applyExpenseTemplate = (template: ExpenseTemplate) => {
        const { id, templateName, ...templateData } = template;
        setExpenseForm({
            ...templateData,
            date: new Date().toISOString().split('T')[0],
            clientId: '',
            receiptImage: '',
            categoryId: undefined
        });
    };

  const handleGenerateInvoice = () => {
    if (!invoiceGenClientId) { alert("Selecteer een klant."); return; }
    
    const invoicedShiftIds = new Set(invoices.flatMap(inv => inv.shiftIds));
    const invoicedExpenseIds = new Set(invoices.flatMap(inv => inv.expenseIds));

    const filterItems = (items: (Shift | Expense)[]) => {
      return items.filter(item => {
        const itemDate = new Date(item.date);
        const start = invoiceGenStartDate ? new Date(invoiceGenStartDate) : null;
        const end = invoiceGenEndDate ? new Date(invoiceGenEndDate) : null;
        
        const isCorrectClient = item.clientId === invoiceGenClientId;
        const isUnbilled = 'startTime' in item ? !invoicedShiftIds.has(item.id) : !invoicedExpenseIds.has(item.id);
        const isInDateRange = (!start || itemDate >= start) && (!end || itemDate <= end);

        return isCorrectClient && isUnbilled && isInDateRange;
      });
    };

    const unbilledShifts = filterItems(shifts) as Shift[];
    const unbilledExpenses = filterItems(expenses) as Expense[];


    if (unbilledShifts.length === 0 && unbilledExpenses.length === 0) { alert("Geen factureerbare diensten of uitgaven gevonden voor deze klant in de geselecteerde periode."); return; }

    const today = new Date();
    const dueDate = new Date();
    dueDate.setDate(today.getDate() + 30);

    const newInvoice: Invoice = {
        id: crypto.randomUUID(),
        invoiceNumber: getNextInvoiceNumber(invoices),
        clientId: invoiceGenClientId,
        invoiceDate: today.toISOString().split('T')[0],
        dueDate: dueDate.toISOString().split('T')[0],
        shiftIds: unbilledShifts.map(s => s.id),
        expenseIds: unbilledExpenses.map(e => e.id),
        status: 'open',
    };
    setInvoices([...invoices, newInvoice]);
    setIsInvoiceModalOpen(false);
    setInvoiceGenClientId('');
    setInvoiceGenStartDate('');
    setInvoiceGenEndDate('');
  };
  
  const markAsPaid = (id: string) => {
    const today = new Date().toISOString().split('T')[0];
    setInvoices(invoices.map(inv => inv.id === id ? { ...inv, status: 'betaald', paymentDate: today } : inv));
  };

  const markAsOpen = (id: string) => {
    setInvoices(invoices.map(inv => {
        if (inv.id === id) {
            const { paymentDate, ...rest } = inv;
            return { ...rest, status: 'open' };
        }
        return inv;
    }));
  };

  const downloadPdf = async (invoice: Invoice) => {
    const invoiceElement = document.getElementById(`invoice-pdf-${invoice.id}`);
    if (!invoiceElement) return;

    const canvas = await html2canvas(invoiceElement, { scale: 2 });
    const imgData = canvas.toDataURL('image/png');
    
    const pdf = new jsPDF({ orientation: 'p', unit: 'mm', format: 'a4' });
    const pdfWidth = pdf.internal.pageSize.getWidth();
    const pdfHeight = (canvas.height * pdfWidth) / canvas.width;
    pdf.addImage(imgData, 'PNG', 0, 0, pdfWidth, pdfHeight);
    pdf.save(`Factuur-${invoice.invoiceNumber}.pdf`);
  };
  
  const emailInvoice = (invoice: Invoice) => {
    const client = clients.find(c => c.id === invoice.clientId);
    if (!client) {
        alert('Klant niet gevonden.');
        return;
    }

    if (!client.email) {
        alert('Deze klant heeft geen e-mailadres ingesteld. Voeg een e-mailadres toe bij de klantgegevens.');
        return;
    }

    const subject = `Factuur ${invoice.invoiceNumber} van ${userSettings.companyName || userSettings.name}`;
    const body = `Beste ${client.name},\n\n` +
                 `Hierbij stuur ik u de factuur met nummer ${invoice.invoiceNumber}.\n\n` +
                 `U kunt de factuur downloaden via de app en voor uw eigen administratie bewaren.\n\n` +
                 `Met vriendelijke groet,\n\n` +
                 `${userSettings.name}\n` +
                 `${userSettings.companyName || ''}`;

    const mailtoLink = `mailto:${client.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

    window.open(mailtoLink, '_blank');
  };

  const setDateRange = (period: 'this-week' | 'last-week' | 'this-month') => {
    const now = new Date();
    let start: Date;
    let end: Date;

    if (period === 'this-month') {
      start = new Date(now.getFullYear(), now.getMonth(), 1);
      end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    } else { // weekly logic
      const today = new Date(now); // Create a copy
      const dayOfWeek = today.getDay(); // 0=Sun, 1=Mon..
      const diffToMonday = today.getDate() - dayOfWeek + (dayOfWeek === 0 ? -6 : 1);
      const mondayThisWeek = new Date(today.setDate(diffToMonday));
      
      if (period === 'this-week') {
        start = new Date(mondayThisWeek);
        end = new Date(start);
        end.setDate(start.getDate() + 6);
      } else { // last-week
        start = new Date(mondayThisWeek);
        start.setDate(start.getDate() - 7);
        end = new Date(start);
        end.setDate(start.getDate() + 6);
      }
    }
    
    const toISODateString = (date: Date) => {
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
    }

    setInvoiceGenStartDate(toISODateString(start));
    setInvoiceGenEndDate(toISODateString(end));
  };

  const handleExportShiftsToCSV = () => {
    const headers = [
      "Datum", "Klant", "Omschrijving", "Starttijd", "Eindtijd", 
      "Pauze (min)", "Uren", "Uurtarief", "Subtotaal", 
      "BTW Tarief (%)", "BTW Bedrag", "Totaal", 
      "Factuurnummer", "Status Factuur"
    ];

    const rows = shifts.map(shift => {
      const { hours, subtotal, vatAmount, total } = calculateShiftTotals(shift);
      const invoice = invoices.find(inv => inv.shiftIds.includes(shift.id));
      const client = shift.clientId ? clients.find(c => c.id === shift.clientId) : null;

      return [
        shift.date,
        client ? client.name.replace(/,/g, '') : "N.v.t.",
        shift.description.replace(/,/g, ''),
        shift.startTime,
        shift.endTime,
        shift.breakMinutes,
        hours.toFixed(2),
        shift.hourlyRate.toFixed(2),
        subtotal.toFixed(2),
        shift.vatRate,
        vatAmount.toFixed(2),
        total.toFixed(2),
        invoice ? invoice.invoiceNumber : "",
        invoice ? invoice.status : ""
      ].join(',');
    });

    const csvContent = "data:text/csv;charset=utf-8," 
      + headers.join(',') + "\n" 
      + rows.join('\n');

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", "diensten_export.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };
    
    // --- Template Handlers ---
    const handleShiftTemplateChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
        const { name, value } = e.target;
        setShiftTemplateForm(prev => ({ ...prev, [name]: name.includes('Rate') || name.includes('Minutes') ? parseFloat(value) : value }));
    };

    const handleShiftTemplateSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (editingShiftTemplateId) {
            setShiftTemplates(shiftTemplates.map(st => st.id === editingShiftTemplateId ? { ...shiftTemplateForm, id: editingShiftTemplateId } : st));
            setEditingShiftTemplateId(null);
        } else {
            setShiftTemplates([...shiftTemplates, { ...shiftTemplateForm, id: crypto.randomUUID() }]);
        }
        setShiftTemplateForm(emptyShiftTemplate);
    };

    const editShiftTemplate = (template: ShiftTemplate) => {
        setEditingShiftTemplateId(template.id);
        setShiftTemplateForm(template);
    };

    const deleteShiftTemplate = (id: string) => {
        if (window.confirm('Weet je zeker dat je dit sjabloon wilt verwijderen?')) {
            setShiftTemplates(shiftTemplates.filter(st => st.id !== id));
        }
    };

    const handleExpenseTemplateChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
        const { name, value } = e.target;
        setExpenseTemplateForm(prev => ({ ...prev, [name]: name === 'amount' || name === 'vatRate' ? parseFloat(value) : value }));
    };

    const handleExpenseTemplateSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (editingExpenseTemplateId) {
            setExpenseTemplates(expenseTemplates.map(et => et.id === editingExpenseTemplateId ? { ...expenseTemplateForm, id: editingExpenseTemplateId } : et));
            setEditingExpenseTemplateId(null);
        } else {
            setExpenseTemplates([...expenseTemplates, { ...expenseTemplateForm, id: crypto.randomUUID() }]);
        }
        setExpenseTemplateForm(emptyExpenseTemplate);
    };
    
    const editExpenseTemplate = (template: ExpenseTemplate) => {
        setEditingExpenseTemplateId(template.id);
        setExpenseTemplateForm(template);
    };

    const deleteExpenseTemplate = (id: string) => {
        if (window.confirm('Weet je zeker dat je dit sjabloon wilt verwijderen?')) {
            setExpenseTemplates(expenseTemplates.filter(et => et.id !== id));
        }
    };

    // --- Category Handlers ---
    const handleCategoryChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const { name, value } = e.target;
        setCategoryForm(prev => ({ ...prev, [name]: value }));
    };

    const handleCategorySubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (editingCategoryId) {
            setExpenseCategories(expenseCategories.map(c => c.id === editingCategoryId ? { ...categoryForm, id: editingCategoryId } : c));
            setEditingCategoryId(null);
        } else {
            setExpenseCategories([...expenseCategories, { ...categoryForm, id: crypto.randomUUID() }]);
        }
        setCategoryForm(emptyCategory);
    };
    
    const editCategory = (category: ExpenseCategory) => {
        setEditingCategoryId(category.id);
        setCategoryForm(category);
    };

    const deleteCategory = (id: string) => {
        if (window.confirm('Weet je zeker dat je deze categorie wilt verwijderen? Dit wordt ook verwijderd van alle uitgaven die deze categorie gebruiken.')) {
            setExpenseCategories(expenseCategories.filter(c => c.id !== id));
            // Also remove categoryId from expenses that use it
            setExpenses(prevExpenses => prevExpenses.map(exp => exp.categoryId === id ? { ...exp, categoryId: undefined } : exp));
        }
    };


  const renderShifts = () => {
    const invoicedShiftIds = new Set(invoices.flatMap(inv => inv.shiftIds));

    return (
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-1">
          <form ref={shiftFormRef} onSubmit={handleShiftSubmit} className="bg-white p-6 rounded-lg shadow-md space-y-4">
            <h3 className="text-lg font-bold">{editingShiftId ? 'Dienst Bewerken' : 'Nieuwe Dienst'}</h3>
            <div>
              <label htmlFor="shift-date" className="block text-sm font-medium text-slate-700">Datum</label>
              <input id="shift-date" type="date" name="date" value={shiftForm.date} onChange={handleShiftChange} className="mt-1 input-field" required />
            </div>
             <div>
              <label htmlFor="shift-clientId" className="block text-sm font-medium text-slate-700">Klant</label>
              <select id="shift-clientId" name="clientId" value={shiftForm.clientId} onChange={handleShiftChange} className="mt-1 input-field">
                  <option value="">-- Selecteer een klant (optioneel) --</option>
                  {clients.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label htmlFor="shift-startTime" className="block text-sm font-medium text-slate-700">Starttijd</label>
                <input id="shift-startTime" type="time" name="startTime" value={shiftForm.startTime} onChange={handleShiftChange} className="mt-1 input-field" required />
              </div>
              <div>
                <label htmlFor="shift-endTime" className="block text-sm font-medium text-slate-700">Eindtijd</label>
                <input id="shift-endTime" type="time" name="endTime" value={shiftForm.endTime} onChange={handleShiftChange} className="mt-1 input-field" required />
              </div>
            </div>
            <div>
              <label htmlFor="shift-breakMinutes" className="block text-sm font-medium text-slate-700">Pauze (minuten)</label>
              <input id="shift-breakMinutes" type="number" name="breakMinutes" value={shiftForm.breakMinutes} onChange={handleShiftChange} className="mt-1 input-field" required />
            </div>
            <div>
              <label htmlFor="shift-description" className="block text-sm font-medium text-slate-700">Omschrijving</label>
              <input id="shift-description" type="text" name="description" value={shiftForm.description} onChange={handleShiftChange} className="mt-1 input-field" required />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label htmlFor="shift-hourlyRate" className="block text-sm font-medium text-slate-700">Uurtarief (€)</label>
                <input id="shift-hourlyRate" type="number" step="0.01" name="hourlyRate" value={shiftForm.hourlyRate} onChange={handleShiftChange} className="mt-1 input-field" required />
              </div>
              <div>
                <label htmlFor="shift-vatRate" className="block text-sm font-medium text-slate-700">BTW</label>
                <select id="shift-vatRate" name="vatRate" value={shiftForm.vatRate} onChange={handleShiftChange} className="mt-1 input-field">
                  <option value={VatRate.NINE}>9%</option>
                  <option value={VatRate.TWENTY_ONE}>21%</option>
                  <option value={VatRate.ZERO}>0%</option>
                </select>
              </div>
            </div>
            <button type="submit" className="w-full btn-primary">{editingShiftId ? 'Opslaan' : 'Toevoegen'}</button>
            {editingShiftId && <button onClick={() => { setEditingShiftId(null); setShiftForm(emptyShift); }} className="w-full btn-secondary mt-2">Annuleren</button>}
          </form>
        </div>
        <div className="lg:col-span-2">
            {shiftTemplates.length > 0 && (
                <div className="bg-white p-4 rounded-lg shadow-md mb-6">
                    <h3 className="text-md font-bold mb-3 text-slate-700">Snelle Toevoegingen</h3>
                    <div className="flex flex-wrap gap-2">
                        {shiftTemplates.map(template => (
                            <button key={template.id} onClick={() => applyShiftTemplate(template)} className="btn-quick-add">
                                {template.templateName}
                            </button>
                        ))}
                    </div>
                </div>
            )}
          <div className="bg-white p-6 rounded-lg shadow-md">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-lg font-bold">Geregistreerde Diensten</h3>
                <button onClick={handleExportShiftsToCSV} className="btn-secondary text-xs px-3 py-1">Exporteer Diensten (CSV)</button>
              </div>
              <div className="space-y-3 max-h-[60vh] overflow-y-auto pr-2">
              {[...shifts].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()).map(shift => {
                const { hours, total } = calculateShiftTotals(shift);
                const client = clients.find(c => c.id === shift.clientId);
                const isInvoiced = invoicedShiftIds.has(shift.id);
                const containingInvoice = isInvoiced ? invoices.find(inv => inv.shiftIds.includes(shift.id)) : null;

                return (
                  <div key={shift.id} className={`p-3 rounded-md flex justify-between items-center ${isInvoiced ? 'bg-slate-100' : 'bg-slate-50'}`}>
                    <div>
                      <p className="font-bold">{formatDate(shift.date)} - <span className="font-normal">{shift.description}</span></p>
                       <p className="text-sm text-slate-600">
                        {client ? `${client.name} | ` : ''}
                        {hours.toFixed(2)} uur - Totaal: {formatCurrency(total)}
                      </p>
                       {isInvoiced && containingInvoice && (
                        <p className="text-xs text-green-700 font-medium mt-1">
                          Gefactureerd op factuur {containingInvoice.invoiceNumber}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center space-x-2 flex-shrink-0">
                      <button 
                        onClick={() => copyShift(shift)} 
                        className="text-green-600 hover:text-green-800"
                        title="Kopieer"
                      >
                        Kopieer
                      </button>
                      <button 
                        onClick={() => !isInvoiced && editShift(shift)} 
                        className={`text-sky-600 hover:text-sky-800 ${isInvoiced ? 'opacity-50 cursor-not-allowed' : ''}`}
                        disabled={isInvoiced}
                        title={isInvoiced ? "Kan niet bewerkt worden, is al gefactureerd" : "Bewerken"}
                      >
                        Bewerken
                      </button>
                      <button 
                        onClick={() => !isInvoiced && deleteShift(shift.id)} 
                        className={`text-red-600 hover:text-red-800 ${isInvoiced ? 'opacity-50 cursor-not-allowed' : ''}`}
                        disabled={isInvoiced}
                        title={isInvoiced ? "Kan niet verwijderd worden, is al gefactureerd" : "Verwijderen"}
                      >
                        Verwijderen
                      </button>
                    </div>
                  </div>
                )
              })}
              </div>
          </div>
        </div>
      </div>
    );
  }

  const renderClients = () => (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <div className="lg:col-span-1">
        <form onSubmit={handleClientSubmit} className="bg-white p-6 rounded-lg shadow-md space-y-4">
          <h3 className="text-lg font-bold">{editingClientId ? 'Klant Bewerken' : 'Nieuwe Klant'}</h3>
          <div>
            <label htmlFor="client-name" className="block text-sm font-medium text-slate-700">Naam</label>
            <input id="client-name" type="text" name="name" value={clientForm.name} onChange={handleClientChange} placeholder="Naam" className="mt-1 input-field" required />
          </div>
          <div>
            <label htmlFor="client-address" className="block text-sm font-medium text-slate-700">Adres</label>
            <input id="client-address" type="text" name="address" value={clientForm.address} onChange={handleClientChange} placeholder="Adres" className="mt-1 input-field" required />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="client-zipCode" className="block text-sm font-medium text-slate-700">Postcode</label>
              <input id="client-zipCode" type="text" name="zipCode" value={clientForm.zipCode} onChange={handleClientChange} placeholder="Postcode" className="mt-1 input-field" required />
            </div>
            <div>
              <label htmlFor="client-city" className="block text-sm font-medium text-slate-700">Plaats</label>
              <input id="client-city" type="text" name="city" value={clientForm.city} onChange={handleClientChange} placeholder="Plaats" className="mt-1 input-field" required />
            </div>
          </div>
          <div>
            <label htmlFor="client-email" className="block text-sm font-medium text-slate-700">Email</label>
            <input id="client-email" type="email" name="email" value={clientForm.email} onChange={handleClientChange} placeholder="Email" className="mt-1 input-field" />
          </div>
          <div>
            <label htmlFor="client-kvkNumber" className="block text-sm font-medium text-slate-700">KvK-nummer (optioneel)</label>
            <input id="client-kvkNumber" type="text" name="kvkNumber" value={clientForm.kvkNumber} onChange={handleClientChange} placeholder="KvK-nummer" className="mt-1 input-field" />
          </div>
          <div>
            <label htmlFor="client-vatNumber" className="block text-sm font-medium text-slate-700">BTW-nummer (optioneel)</label>
            <input id="client-vatNumber" type="text" name="vatNumber" value={clientForm.vatNumber} onChange={handleClientChange} placeholder="BTW-nummer" className="mt-1 input-field" />
          </div>
          <button type="submit" className="w-full btn-primary">{editingClientId ? 'Opslaan' : 'Toevoegen'}</button>
          {editingClientId && <button onClick={() => { setEditingClientId(null); setClientForm(emptyClient); }} className="w-full btn-secondary mt-2">Annuleren</button>}
        </form>
      </div>
      <div className="lg:col-span-2">
        <div className="bg-white p-6 rounded-lg shadow-md">
            <h3 className="text-lg font-bold mb-4">Klanten</h3>
            <div className="space-y-3 max-h-[60vh] overflow-y-auto pr-2">
            {clients.map(client => (
              <div key={client.id} className="p-3 bg-slate-50 rounded-md flex justify-between items-center">
                <div>
                  <p className="font-bold">{client.name}</p>
                  <p className="text-sm text-slate-600">{client.address}, {client.city}</p>
                </div>
                <div className="flex items-center space-x-2">
                  <button onClick={() => editClient(client)} className="text-sky-600 hover:text-sky-800">Bewerken</button>
                  <button onClick={() => deleteClient(client.id)} className="text-red-600 hover:text-red-800">Verwijderen</button>
                </div>
              </div>
            ))}
            </div>
        </div>
      </div>
    </div>
  );

    const renderExpenses = () => {
        const invoicedExpenseIds = new Set(invoices.flatMap(inv => inv.expenseIds));

        return (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-1">
                    <form onSubmit={handleExpenseSubmit} className="bg-white p-6 rounded-lg shadow-md space-y-4">
                        <h3 className="text-lg font-bold">{editingExpenseId ? 'Uitgave Bewerken' : 'Nieuwe Uitgave'}</h3>
                        <div>
                            <label htmlFor="expense-date" className="block text-sm font-medium text-slate-700">Datum</label>
                            <input id="expense-date" type="date" name="date" value={expenseForm.date} onChange={handleExpenseChange} className="mt-1 input-field" required />
                        </div>
                        <div>
                            <label htmlFor="expense-clientId" className="block text-sm font-medium text-slate-700">Klant</label>
                            <select id="expense-clientId" name="clientId" value={expenseForm.clientId} onChange={handleExpenseChange} className="mt-1 input-field">
                                <option value="">-- Selecteer een klant (optioneel) --</option>
                                {clients.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                            </select>
                        </div>
                        <div>
                            <label htmlFor="expense-categoryId" className="block text-sm font-medium text-slate-700">Categorie</label>
                            <select id="expense-categoryId" name="categoryId" value={expenseForm.categoryId || ''} onChange={handleExpenseChange} className="mt-1 input-field">
                                <option value="">-- Selecteer een categorie (optioneel) --</option>
                                {expenseCategories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                            </select>
                        </div>
                        <div>
                            <label htmlFor="expense-description" className="block text-sm font-medium text-slate-700">Omschrijving</label>
                            <input id="expense-description" type="text" name="description" value={expenseForm.description} onChange={handleExpenseChange} className="mt-1 input-field" required />
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <label htmlFor="expense-amount" className="block text-sm font-medium text-slate-700">Bedrag (€, ex. BTW)</label>
                                <input id="expense-amount" type="number" step="0.01" name="amount" value={expenseForm.amount} onChange={handleExpenseChange} className="mt-1 input-field" required />
                            </div>
                            <div>
                                <label htmlFor="expense-vatRate" className="block text-sm font-medium text-slate-700">BTW</label>
                                <select id="expense-vatRate" name="vatRate" value={expenseForm.vatRate} onChange={handleExpenseChange} className="mt-1 input-field">
                                    <option value={VatRate.NINE}>9%</option>
                                    <option value={VatRate.TWENTY_ONE}>21%</option>
                                    <option value={VatRate.ZERO}>0%</option>
                                </select>
                            </div>
                        </div>
                        <div>
                            <label htmlFor="expense-receipt" className="block text-sm font-medium text-slate-700">Bon</label>
                            <input id="expense-receipt" type="file" onChange={handleReceiptChange} accept="image/*" className="mt-1 block w-full text-sm text-slate-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-sky-50 file:text-sky-700 hover:file:bg-sky-100"/>
                            {expenseForm.receiptImage && <img src={expenseForm.receiptImage} alt="Bon preview" className="mt-4 max-h-24 rounded" />}
                        </div>
                        <button type="submit" className="w-full btn-primary">{editingExpenseId ? 'Opslaan' : 'Toevoegen'}</button>
                        {editingExpenseId && <button onClick={() => { setEditingExpenseId(null); setExpenseForm(emptyExpense); }} className="w-full btn-secondary mt-2">Annuleren</button>}
                    </form>
                </div>
                <div className="lg:col-span-2">
                    {expenseTemplates.length > 0 && (
                        <div className="bg-white p-4 rounded-lg shadow-md mb-6">
                            <h3 className="text-md font-bold mb-3 text-slate-700">Snelle Toevoegingen</h3>
                            <div className="flex flex-wrap gap-2">
                                {expenseTemplates.map(template => (
                                    <button key={template.id} onClick={() => applyExpenseTemplate(template)} className="btn-quick-add">
                                        {template.templateName}
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}
                    <div className="bg-white p-6 rounded-lg shadow-md">
                        <h3 className="text-lg font-bold mb-4">Geregistreerde Uitgaven</h3>
                        <div className="space-y-3 max-h-[60vh] overflow-y-auto pr-2">
                            {[...expenses].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()).map(expense => {
                                const { total } = calculateExpenseTotals(expense);
                                const client = clients.find(c => c.id === expense.clientId);
                                const category = expenseCategories.find(c => c.id === expense.categoryId);
                                const isInvoiced = invoicedExpenseIds.has(expense.id);
                                const containingInvoice = isInvoiced ? invoices.find(inv => inv.expenseIds.includes(expense.id)) : null;

                                return (
                                    <div key={expense.id} className={`p-3 rounded-md flex justify-between items-center ${isInvoiced ? 'bg-slate-100' : 'bg-slate-50'}`}>
                                        <div className="flex items-center space-x-3">
                                            {expense.receiptImage && (
                                                <button onClick={() => setViewingReceiptUrl(expense.receiptImage!)} title="Bekijk bon">
                                                    <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-slate-500 hover:text-sky-600" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13" /></svg>
                                                </button>
                                            )}
                                            <div>
                                                <p className="font-bold">{formatDate(expense.date)} - <span className="font-normal">{expense.description}</span></p>
                                                <p className="text-sm text-slate-600">
                                                    {client ? `${client.name} | ` : ''}
                                                    {category ? `${category.name} | ` : ''}
                                                    Totaal: {formatCurrency(total)}
                                                </p>
                                                {isInvoiced && containingInvoice && (
                                                    <p className="text-xs text-green-700 font-medium mt-1">
                                                        Gefactureerd op factuur {containingInvoice.invoiceNumber}
                                                    </p>
                                                )}
                                            </div>
                                        </div>
                                        <div className="flex items-center space-x-2">
                                            <button
                                                onClick={() => !isInvoiced && editExpense(expense)}
                                                className={`text-sky-600 hover:text-sky-800 ${isInvoiced ? 'opacity-50 cursor-not-allowed' : ''}`}
                                                disabled={isInvoiced}
                                                title={isInvoiced ? "Kan niet bewerkt worden, is al gefactureerd" : "Bewerken"}>
                                                Bewerken
                                            </button>
                                            <button
                                                onClick={() => !isInvoiced && deleteExpense(expense.id)}
                                                className={`text-red-600 hover:text-red-800 ${isInvoiced ? 'opacity-50 cursor-not-allowed' : ''}`}
                                                disabled={isInvoiced}
                                                title={isInvoiced ? "Kan niet verwijderd worden, is al gefactureerd" : "Verwijderen"}>
                                                Verwijderen
                                            </button>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                </div>
            </div>
        );
    }


  const renderInvoices = () => (
    <div className="bg-white p-6 rounded-lg shadow-md">
      <div className="flex justify-between items-center mb-4">
        <h3 className="text-lg font-bold">Facturen</h3>
        <button onClick={() => setIsInvoiceModalOpen(true)} className="btn-primary">Nieuwe Factuur</button>
      </div>
      <div className="space-y-3">
        {[...invoices].sort((a,b) => b.invoiceNumber.localeCompare(a.invoiceNumber)).map(invoice => {
          const client = clients.find(c => c.id === invoice.clientId);
          const invoiceShifts = shifts.filter(s => invoice.shiftIds.includes(s.id));
          const invoiceExpenses = expenses.filter(e => invoice.expenseIds && invoice.expenseIds.includes(e.id));
          const shiftsTotal = invoiceShifts.reduce((sum, shift) => sum + calculateShiftTotals(shift).total, 0);
          const expensesTotal = invoiceExpenses.reduce((sum, expense) => sum + calculateExpenseTotals(expense).total, 0);
          const total = shiftsTotal + expensesTotal;
          
          const today = new Date();
          today.setHours(0, 0, 0, 0);
          const dueDate = new Date(invoice.dueDate);
          dueDate.setHours(0, 0, 0, 0);
          const isOverdue = invoice.status === 'open' && dueDate < today;

          const invoiceRowClass = isOverdue ? 'bg-red-50' : 'bg-slate-50';

          return (
            <div key={invoice.id} className={`p-3 ${invoiceRowClass} rounded-md flex justify-between items-center flex-wrap sm:flex-nowrap`}>
              <div className="mb-2 sm:mb-0 mr-4">
                <p className="font-bold">{invoice.invoiceNumber} - {client?.name}</p>
                <p className="text-sm text-slate-600">
                  Vervaldatum: {formatDate(invoice.dueDate)} - {formatCurrency(total)}
                  {isOverdue && <span className="ml-2 font-bold text-red-600 text-xs">TE LAAT</span>}
                </p>
              </div>
              <div className="flex items-center space-x-3 w-full sm:w-auto justify-end flex-shrink-0">
                {invoice.status === 'betaald' && invoice.paymentDate ? (
                  <div className="text-right">
                    <p className="text-sm font-bold text-green-600">Betaald op {formatDate(invoice.paymentDate)}</p>
                    <button onClick={() => markAsOpen(invoice.id)} className="text-xs text-slate-500 hover:text-slate-700 underline">Ongedaan maken</button>
                  </div>
                ) : (
                   <button onClick={() => markAsPaid(invoice.id)} className="btn-success text-xs px-2 py-1">Markeer als betaald</button>
                )}
                <button onClick={() => setViewingInvoice(invoice)} className="text-sky-600 hover:text-sky-800 font-medium">Bekijk/PDF</button>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  );

  const renderTemplates = () => (
     <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Shift Templates */}
        <div>
            <form onSubmit={handleShiftTemplateSubmit} className="bg-white p-6 rounded-lg shadow-md space-y-4 mb-6">
                <h3 className="text-lg font-bold">{editingShiftTemplateId ? 'Dienst Sjabloon Bewerken' : 'Nieuw Dienst Sjabloon'}</h3>
                <div>
                    <label htmlFor="shift-template-name" className="block text-sm font-medium text-slate-700">Sjabloon Naam</label>
                    <input id="shift-template-name" type="text" name="templateName" value={shiftTemplateForm.templateName} onChange={handleShiftTemplateChange} className="mt-1 input-field" required />
                </div>
                <div className="grid grid-cols-2 gap-4">
                    <div>
                        <label htmlFor="shift-template-startTime" className="block text-sm font-medium text-slate-700">Starttijd</label>
                        <input id="shift-template-startTime" type="time" name="startTime" value={shiftTemplateForm.startTime} onChange={handleShiftTemplateChange} className="mt-1 input-field" required />
                    </div>
                    <div>
                        <label htmlFor="shift-template-endTime" className="block text-sm font-medium text-slate-700">Eindtijd</label>
                        <input id="shift-template-endTime" type="time" name="endTime" value={shiftTemplateForm.endTime} onChange={handleShiftTemplateChange} className="mt-1 input-field" required />
                    </div>
                </div>
                <div>
                    <label htmlFor="shift-template-breakMinutes" className="block text-sm font-medium text-slate-700">Pauze (minuten)</label>
                    <input id="shift-template-breakMinutes" type="number" name="breakMinutes" value={shiftTemplateForm.breakMinutes} onChange={handleShiftTemplateChange} className="mt-1 input-field" required />
                </div>
                <div>
                    <label htmlFor="shift-template-description" className="block text-sm font-medium text-slate-700">Omschrijving</label>
                    <input id="shift-template-description" type="text" name="description" value={shiftTemplateForm.description} onChange={handleShiftTemplateChange} className="mt-1 input-field" required />
                </div>
                <div className="grid grid-cols-2 gap-4">
                    <div>
                        <label htmlFor="shift-template-hourlyRate" className="block text-sm font-medium text-slate-700">Uurtarief (€)</label>
                        <input id="shift-template-hourlyRate" type="number" step="0.01" name="hourlyRate" value={shiftTemplateForm.hourlyRate} onChange={handleShiftTemplateChange} className="mt-1 input-field" required />
                    </div>
                    <div>
                        <label htmlFor="shift-template-vatRate" className="block text-sm font-medium text-slate-700">BTW</label>
                        <select id="shift-template-vatRate" name="vatRate" value={shiftTemplateForm.vatRate} onChange={handleShiftTemplateChange} className="mt-1 input-field">
                            <option value={VatRate.NINE}>9%</option>
                            <option value={VatRate.TWENTY_ONE}>21%</option>
                            <option value={VatRate.ZERO}>0%</option>
                        </select>
                    </div>
                </div>
                <button type="submit" className="w-full btn-primary">{editingShiftTemplateId ? 'Opslaan' : 'Toevoegen'}</button>
                {editingShiftTemplateId && <button onClick={() => { setEditingShiftTemplateId(null); setShiftTemplateForm(emptyShiftTemplate); }} className="w-full btn-secondary mt-2">Annuleren</button>}
            </form>
            <div className="bg-white p-6 rounded-lg shadow-md">
                <h3 className="text-lg font-bold mb-4">Dienst Sjablonen</h3>
                <div className="space-y-3 max-h-[40vh] overflow-y-auto pr-2">
                    {shiftTemplates.map(template => (
                        <div key={template.id} className="p-3 bg-slate-50 rounded-md flex justify-between items-center">
                            <div>
                                <p className="font-bold">{template.templateName}</p>
                                <p className="text-sm text-slate-600">{template.description}</p>
                            </div>
                            <div className="flex items-center space-x-2">
                                <button onClick={() => editShiftTemplate(template)} className="text-sky-600 hover:text-sky-800">Bewerken</button>
                                <button onClick={() => deleteShiftTemplate(template.id)} className="text-red-600 hover:text-red-800">Verwijderen</button>
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </div>
        
        {/* Expense Templates */}
        <div>
            <form onSubmit={handleExpenseTemplateSubmit} className="bg-white p-6 rounded-lg shadow-md space-y-4 mb-6">
                 <h3 className="text-lg font-bold">{editingExpenseTemplateId ? 'Uitgave Sjabloon Bewerken' : 'Nieuw Uitgave Sjabloon'}</h3>
                <div>
                    <label htmlFor="expense-template-name" className="block text-sm font-medium text-slate-700">Sjabloon Naam</label>
                    <input id="expense-template-name" type="text" name="templateName" value={expenseTemplateForm.templateName} onChange={handleExpenseTemplateChange} className="mt-1 input-field" required />
                </div>
                <div>
                    <label htmlFor="expense-template-description" className="block text-sm font-medium text-slate-700">Omschrijving</label>
                    <input id="expense-template-description" type="text" name="description" value={expenseTemplateForm.description} onChange={handleExpenseTemplateChange} className="mt-1 input-field" required />
                </div>
                <div className="grid grid-cols-2 gap-4">
                    <div>
                        <label htmlFor="expense-template-amount" className="block text-sm font-medium text-slate-700">Bedrag (€, ex. BTW)</label>
                        <input id="expense-template-amount" type="number" step="0.01" name="amount" value={expenseTemplateForm.amount} onChange={handleExpenseTemplateChange} className="mt-1 input-field" required />
                    </div>
                    <div>
                        <label htmlFor="expense-template-vatRate" className="block text-sm font-medium text-slate-700">BTW</label>
                        <select id="expense-template-vatRate" name="vatRate" value={expenseTemplateForm.vatRate} onChange={handleExpenseTemplateChange} className="mt-1 input-field">
                            <option value={VatRate.NINE}>9%</option>
                            <option value={VatRate.TWENTY_ONE}>21%</option>
                            <option value={VatRate.ZERO}>0%</option>
                        </select>
                    </div>
                </div>
                <button type="submit" className="w-full btn-primary">{editingExpenseTemplateId ? 'Opslaan' : 'Toevoegen'}</button>
                {editingExpenseTemplateId && <button onClick={() => { setEditingExpenseTemplateId(null); setExpenseTemplateForm(emptyExpenseTemplate); }} className="w-full btn-secondary mt-2">Annuleren</button>}
            </form>
            <div className="bg-white p-6 rounded-lg shadow-md">
                <h3 className="text-lg font-bold mb-4">Uitgave Sjablonen</h3>
                <div className="space-y-3 max-h-[40vh] overflow-y-auto pr-2">
                    {expenseTemplates.map(template => (
                         <div key={template.id} className="p-3 bg-slate-50 rounded-md flex justify-between items-center">
                            <div>
                                <p className="font-bold">{template.templateName}</p>
                                <p className="text-sm text-slate-600">{template.description} - {formatCurrency(template.amount)}</p>
                            </div>
                            <div className="flex items-center space-x-2">
                                <button onClick={() => editExpenseTemplate(template)} className="text-sky-600 hover:text-sky-800">Bewerken</button>
                                <button onClick={() => deleteExpenseTemplate(template.id)} className="text-red-600 hover:text-red-800">Verwijderen</button>
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </div>
     </div>
  );

  const renderCategories = () => (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <div className="lg:col-span-1">
        <form onSubmit={handleCategorySubmit} className="bg-white p-6 rounded-lg shadow-md space-y-4">
          <h3 className="text-lg font-bold">{editingCategoryId ? 'Categorie Bewerken' : 'Nieuwe Categorie'}</h3>
          <div>
            <label htmlFor="category-name" className="block text-sm font-medium text-slate-700">Naam Categorie</label>
            <input id="category-name" type="text" name="name" value={categoryForm.name} onChange={handleCategoryChange} placeholder="bijv. Reiskosten" className="mt-1 input-field" required />
          </div>
          <button type="submit" className="w-full btn-primary">{editingCategoryId ? 'Opslaan' : 'Toevoegen'}</button>
          {editingCategoryId && <button onClick={() => { setEditingCategoryId(null); setCategoryForm(emptyCategory); }} className="w-full btn-secondary mt-2">Annuleren</button>}
        </form>
      </div>
      <div className="lg:col-span-2">
        <div className="bg-white p-6 rounded-lg shadow-md">
            <h3 className="text-lg font-bold mb-4">Uitgave Categorieën</h3>
            <div className="space-y-3 max-h-[60vh] overflow-y-auto pr-2">
            {expenseCategories.map(category => (
              <div key={category.id} className="p-3 bg-slate-50 rounded-md flex justify-between items-center">
                <div>
                  <p className="font-bold">{category.name}</p>
                </div>
                <div className="flex items-center space-x-2">
                  <button onClick={() => editCategory(category)} className="text-sky-600 hover:text-sky-800">Bewerken</button>
                  <button onClick={() => deleteCategory(category.id)} className="text-red-600 hover:text-red-800">Verwijderen</button>
                </div>
              </div>
            ))}
            </div>
        </div>
      </div>
    </div>
  );


  const renderContent = () => {
    switch(activeTab) {
      case 'shifts': return renderShifts();
      case 'clients': return renderClients();
      case 'expenses': return renderExpenses();
      case 'invoices': return renderInvoices();
      case 'templates': return renderTemplates();
      case 'categories': return renderCategories();
      default: return null;
    }
  };

  const TabButton: React.FC<{tab: Tab, label: string}> = ({ tab, label }) => (
    <button
      onClick={() => setActiveTab(tab)}
      className={`px-4 py-2 text-sm font-medium rounded-md transition-colors ${activeTab === tab ? 'bg-sky-600 text-white' : 'bg-slate-200 text-slate-700 hover:bg-slate-300'}`}
    >
      {label}
    </button>
  );

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-slate-800">Beheer</h1>
        <div className="flex space-x-2 flex-wrap justify-end">
          <TabButton tab="shifts" label="Diensten" />
          <TabButton tab="expenses" label="Uitgaven" />
          <TabButton tab="clients" label="Klanten" />
          <TabButton tab="invoices" label="Facturen" />
          <TabButton tab="templates" label="Sjablonen" />
          <TabButton tab="categories" label="Categorieën" />
        </div>
      </div>
      
      {renderContent()}

      {isInvoiceModalOpen && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white p-8 rounded-lg shadow-xl w-full max-w-md">
            <h2 className="text-xl font-bold mb-4">Nieuwe Factuur Genereren</h2>
            <div className="space-y-4">
              <div>
                <label htmlFor="invoice-gen-client" className="block text-sm font-medium text-slate-700">Klant</label>
                <select id="invoice-gen-client" value={invoiceGenClientId} onChange={e => setInvoiceGenClientId(e.target.value)} className="mt-1 input-field" required>
                  <option value="">-- Selecteer een klant --</option>
                  {clients.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>

              <div className="space-y-2">
                <label className="block text-sm font-medium text-slate-700">Periode (optioneel)</label>
                <div className="flex space-x-2">
                    <button type="button" onClick={() => setDateRange('this-week')} className="btn-quick-date">Deze week</button>
                    <button type="button" onClick={() => setDateRange('last-week')} className="btn-quick-date">Vorige week</button>
                    <button type="button" onClick={() => setDateRange('this-month')} className="btn-quick-date">Deze maand</button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                    <label htmlFor="invoice-gen-start" className="block text-sm font-medium text-slate-700">Startdatum</label>
                    <input id="invoice-gen-start" type="date" value={invoiceGenStartDate} onChange={e => setInvoiceGenStartDate(e.target.value)} className="mt-1 input-field"/>
                </div>
                <div>
                    <label htmlFor="invoice-gen-end" className="block text-sm font-medium text-slate-700">Einddatum</label>
                    <input id="invoice-gen-end" type="date" value={invoiceGenEndDate} onChange={e => setInvoiceGenEndDate(e.target.value)} className="mt-1 input-field"/>
                </div>
              </div>
              <div className="flex justify-end space-x-2 mt-6">
                <button onClick={() => setIsInvoiceModalOpen(false)} className="btn-secondary">Annuleren</button>
                <button onClick={handleGenerateInvoice} className="btn-primary">Genereer</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {viewingInvoice && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-slate-100 p-2 rounded-lg shadow-xl w-full max-w-4xl">
            <div className="flex justify-between items-center p-4 bg-white rounded-t-md">
                <h2 className="text-xl font-bold">Factuur {viewingInvoice.invoiceNumber}</h2>
                <div>
                  <button onClick={() => emailInvoice(viewingInvoice)} className="btn-success mr-2">Email Factuur</button>
                  <button onClick={() => downloadPdf(viewingInvoice)} className="btn-primary mr-2">Download PDF</button>
                  <button onClick={() => setViewingInvoice(null)} className="btn-secondary">Sluiten</button>
                </div>
            </div>
            <div className="max-h-[80vh] overflow-y-auto">
              <InvoiceTemplate 
                invoice={viewingInvoice}
                client={clients.find(c => c.id === viewingInvoice.clientId)!}
                userSettings={userSettings}
                shifts={shifts.filter(s => viewingInvoice.shiftIds.includes(s.id))}
                expenses={expenses.filter(e => viewingInvoice.expenseIds && viewingInvoice.expenseIds.includes(e.id))}
                invoiceId={`invoice-pdf-${viewingInvoice.id}`}
              />
            </div>
          </div>
        </div>
      )}

       {viewingReceiptUrl && (
        <div className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center z-[60] p-4" onClick={() => setViewingReceiptUrl(null)}>
            <div className="relative">
                <button onClick={() => setViewingReceiptUrl(null)} className="absolute -top-10 -right-2 text-white text-3xl font-bold">&times;</button>
                <img src={viewingReceiptUrl} alt="Bon" className="max-h-[90vh] max-w-[90vw] object-contain rounded-lg shadow-xl" />
            </div>
        </div>
      )}

      
    </div>
  );
};

export default Management;