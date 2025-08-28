import React, { useState } from 'react';
import { UserSettings } from '../types';

interface SettingsProps {
  settings: UserSettings;
  onSave: (settings: UserSettings) => void;
}

const Settings: React.FC<SettingsProps> = ({ settings, onSave }) => {
  const [currentSettings, setCurrentSettings] = useState<UserSettings>(settings);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setCurrentSettings(prev => ({ ...prev, [name]: value }));
  };

  const handleRateChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setCurrentSettings(prev => ({ ...prev, defaultHourlyRate: parseFloat(e.target.value) || 0 }));
  };
  
  const handleLogoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setCurrentSettings(prev => ({ ...prev, logo: reader.result as string }));
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(currentSettings);
    alert('Instellingen opgeslagen!');
  };

  const inputClass = "mt-1 block w-full px-3 py-2 bg-white border border-slate-300 rounded-md text-sm shadow-sm placeholder-slate-400 focus:outline-none focus:border-sky-500 focus:ring-1 focus:ring-sky-500";
  const labelClass = "block text-sm font-medium text-slate-700";

  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold text-slate-800 mb-6">Instellingen</h1>
      <form onSubmit={handleSubmit} className="space-y-6 bg-white p-8 rounded-lg shadow-md">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <label htmlFor="companyName" className={labelClass}>Bedrijfsnaam</label>
            <input id="companyName" type="text" name="companyName" value={currentSettings.companyName} onChange={handleChange} className={inputClass} />
          </div>
          <div>
            <label htmlFor="name" className={labelClass}>Contactpersoon</label>
            <input id="name" type="text" name="name" value={currentSettings.name} onChange={handleChange} className={inputClass} />
          </div>
          <div>
            <label htmlFor="address" className={labelClass}>Adres</label>
            <input id="address" type="text" name="address" value={currentSettings.address} onChange={handleChange} className={inputClass} />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="zipCode" className={labelClass}>Postcode</label>
              <input id="zipCode" type="text" name="zipCode" value={currentSettings.zipCode} onChange={handleChange} className={inputClass} />
            </div>
            <div>
              <label htmlFor="city" className={labelClass}>Plaats</label>
              <input id="city" type="text" name="city" value={currentSettings.city} onChange={handleChange} className={inputClass} />
            </div>
          </div>
          <div>
            <label htmlFor="phone" className={labelClass}>Telefoon</label>
            <input id="phone" type="text" name="phone" value={currentSettings.phone} onChange={handleChange} className={inputClass} />
          </div>
          <div>
            <label htmlFor="email" className={labelClass}>Email</label>
            <input id="email" type="email" name="email" value={currentSettings.email} onChange={handleChange} className={inputClass} />
          </div>
          <div>
            <label htmlFor="kvkNumber" className={labelClass}>KvK-nummer</label>
            <input id="kvkNumber" type="text" name="kvkNumber" value={currentSettings.kvkNumber} onChange={handleChange} className={inputClass} />
          </div>
          <div>
            <label htmlFor="vatNumber" className={labelClass}>BTW-nummer</label>
            <input id="vatNumber" type="text" name="vatNumber" value={currentSettings.vatNumber} onChange={handleChange} className={inputClass} />
          </div>
          <div>
            <label htmlFor="iban" className={labelClass}>IBAN</label>
            <input id="iban" type="text" name="iban" value={currentSettings.iban} onChange={handleChange} className={inputClass} />
          </div>
          <div>
            <label htmlFor="defaultHourlyRate" className={labelClass}>Standaard uurtarief (€)</label>
            <input id="defaultHourlyRate" type="number" step="0.01" value={currentSettings.defaultHourlyRate} onChange={handleRateChange} className={inputClass} />
          </div>
          <div className="col-span-1 md:col-span-2">
            <label htmlFor="logo" className={labelClass}>Logo</label>
            <input id="logo" type="file" onChange={handleLogoChange} accept="image/*" className="mt-1 block w-full text-sm text-slate-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-sky-50 file:text-sky-700 hover:file:bg-sky-100"/>
            {currentSettings.logo && <img src={currentSettings.logo} alt="Logo preview" className="mt-4 max-h-24" />}
          </div>
        </div>
        <div className="flex justify-end">
          <button type="submit" className="bg-sky-600 hover:bg-sky-700 text-white font-bold py-2 px-4 rounded-md shadow-sm transition-colors">
            Opslaan
          </button>
        </div>
      </form>
    </div>
  );
};

export default Settings;