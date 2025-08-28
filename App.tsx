
import React, { useState } from 'react';
import { useLocalStorage } from './hooks/useLocalStorage';
import { Shift, Client, Invoice, UserSettings, Expense, ShiftTemplate, ExpenseTemplate, ExpenseCategory } from './types';
import Dashboard from './components/Dashboard';
import Management from './components/Management';
import Settings from './components/Settings';

type View = 'dashboard' | 'management' | 'settings';

const defaultSettings: UserSettings = {
  companyName: '',
  name: '',
  address: '',
  zipCode: '',
  city: '',
  phone: '',
  email: '',
  kvkNumber: '',
  vatNumber: '',
  iban: '',
  defaultHourlyRate: 30,
  logo: null
};

const App: React.FC = () => {
  const [view, setView] = useState<View>('dashboard');
  const [shifts, setShifts] = useLocalStorage<Shift[]>('shifts', []);
  const [clients, setClients] = useLocalStorage<Client[]>('clients', []);
  const [invoices, setInvoices] = useLocalStorage<Invoice[]>('invoices', []);
  const [expenses, setExpenses] = useLocalStorage<Expense[]>('expenses', []);
  const [settings, setSettings] = useLocalStorage<UserSettings>('settings', defaultSettings);
  const [shiftTemplates, setShiftTemplates] = useLocalStorage<ShiftTemplate[]>('shiftTemplates', []);
  const [expenseTemplates, setExpenseTemplates] = useLocalStorage<ExpenseTemplate[]>('expenseTemplates', []);
  const [expenseCategories, setExpenseCategories] = useLocalStorage<ExpenseCategory[]>('expenseCategories', []);

  const NavItem: React.FC<{
    label: string;
    isActive: boolean;
    onClick: () => void;
  }> = ({ label, isActive, onClick }) => (
    <button
      onClick={onClick}
      className={`px-3 py-2 rounded-md text-sm font-medium transition-colors ${
        isActive
          ? 'bg-sky-700 text-white'
          : 'text-sky-100 hover:bg-sky-500 hover:bg-opacity-75'
      }`}
    >
      {label}
    </button>
  );

  const renderView = () => {
    switch (view) {
      case 'dashboard':
        return <Dashboard shifts={shifts} invoices={invoices} expenses={expenses} clients={clients} expenseCategories={expenseCategories} />;
      case 'management':
        return <Management 
                  shifts={shifts} setShifts={setShifts}
                  clients={clients} setClients={setClients}
                  invoices={invoices} setInvoices={setInvoices}
                  expenses={expenses} setExpenses={setExpenses}
                  shiftTemplates={shiftTemplates} setShiftTemplates={setShiftTemplates}
                  expenseTemplates={expenseTemplates} setExpenseTemplates={setExpenseTemplates}
                  expenseCategories={expenseCategories} setExpenseCategories={setExpenseCategories}
                  userSettings={settings}
               />;
      case 'settings':
        return <Settings settings={settings} onSave={setSettings} />;
      default:
        return <Dashboard shifts={shifts} invoices={invoices} expenses={expenses} clients={clients} expenseCategories={expenseCategories} />;
    }
  };

  return (
    <div className="min-h-screen bg-slate-100">
      <nav className="bg-sky-600">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center">
              <span className="font-bold text-white text-xl">Factuur App</span>
            </div>
            <div className="flex space-x-4">
              <NavItem label="Dashboard" isActive={view === 'dashboard'} onClick={() => setView('dashboard')} />
              <NavItem label="Beheer" isActive={view === 'management'} onClick={() => setView('management')} />
              <NavItem label="Instellingen" isActive={view === 'settings'} onClick={() => setView('settings')} />
            </div>
          </div>
        </div>
      </nav>
      <main>
        <div className="max-w-7xl mx-auto py-6 sm:px-6 lg:px-8">
          {renderView()}
        </div>
      </main>
    </div>
  );
};

export default App;
