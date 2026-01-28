import React, { useState, useEffect, useMemo, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import { 
  Users, 
  Calendar, 
  Clock, 
  Activity, 
  Search, 
  Plus, 
  Bell, 
  Settings, 
  UserCircle, 
  LayoutDashboard, 
  ClipboardList, 
  MessageSquare,
  TrendingUp,
  ChevronRight,
  MoreVertical,
  CheckCircle2,
  AlertCircle,
  Stethoscope,
  LogOut,
  Send,
  Cloud,
  RefreshCw
} from 'lucide-react';
import { GoogleGenAI, Type } from "@google/genai";

// --- Types ---
type Role = 'Administrator' | 'Doctor' | 'Receptionist';

interface Patient {
  id: string;
  name: string;
  age: number;
  gender: string;
  lastVisit: string;
  status: 'Waiting' | 'In Consultation' | 'Scheduled' | 'Completed';
  priority: 'High' | 'Normal' | 'Urgent';
  assignedDoctor: string;
}

interface FeedItem {
  id: string;
  timestamp: string; // ISO string for easier serialization
  message: string;
  type: 'info' | 'warning' | 'success';
}

// --- Constants ---
const SYNC_CHANNEL_NAME = 'caresync_shared_channel_v2';
const STORAGE_KEY_PATIENTS = 'caresync_patients_v2';
const STORAGE_KEY_FEED = 'caresync_feed_v2';

const INITIAL_PATIENTS: Patient[] = [
  { id: '1', name: 'Sarah Johnson', age: 34, gender: 'Female', lastVisit: '2023-10-12', status: 'In Consultation', priority: 'Normal', assignedDoctor: 'Dr. Smith' },
  { id: '2', name: 'Michael Chen', age: 45, gender: 'Male', lastVisit: '2023-11-05', status: 'Waiting', priority: 'High', assignedDoctor: 'Dr. Adams' },
  { id: '3', name: 'Emma Wilson', age: 28, gender: 'Female', lastVisit: '2023-11-20', status: 'Scheduled', priority: 'Normal', assignedDoctor: 'Dr. Smith' },
];

const DOCTORS = ['Dr. Smith', 'Dr. Adams', 'Dr. Garcia', 'Dr. Miller'];

// --- Components ---

const SidebarItem = ({ icon: Icon, label, active, onClick }: { icon: any, label: string, active?: boolean, onClick: () => void }) => (
  <button
    onClick={onClick}
    className={`w-full flex items-center space-x-3 px-4 py-3 rounded-xl transition-all duration-200 ${
      active 
        ? 'bg-blue-600 text-white shadow-lg shadow-blue-200' 
        : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900'
    }`}
  >
    <Icon size={20} />
    <span className="font-medium">{label}</span>
  </button>
);

const StatCard = ({ label, value, trend, icon: Icon, color }: { label: string, value: string | number, trend?: string, icon: any, color: string }) => (
  <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 flex flex-col space-y-2">
    <div className="flex justify-between items-start">
      <div className={`p-2 rounded-lg ${color}`}>
        <Icon size={20} className="text-white" />
      </div>
      {trend && (
        <span className={`text-xs font-semibold px-2 py-1 rounded-full ${trend.startsWith('+') ? 'bg-emerald-50 text-emerald-600' : 'bg-rose-50 text-rose-600'}`}>
          {trend}
        </span>
      )}
    </div>
    <div>
      <h3 className="text-slate-500 text-sm font-medium">{label}</h3>
      <p className="text-2xl font-bold text-slate-900">{value}</p>
    </div>
  </div>
);

const App = () => {
  const [activeTab, setActiveTab] = useState('Dashboard');
  const [userRole, setUserRole] = useState<Role>('Administrator');
  
  // Persistent State with Sync Logic
  const [patients, setPatients] = useState<Patient[]>(() => {
    const saved = localStorage.getItem(STORAGE_KEY_PATIENTS);
    return saved ? JSON.parse(saved) : INITIAL_PATIENTS;
  });
  
  const [feed, setFeed] = useState<FeedItem[]>(() => {
    const saved = localStorage.getItem(STORAGE_KEY_FEED);
    return saved ? JSON.parse(saved) : [];
  });

  const [aiInput, setAiInput] = useState('');
  const [aiResponse, setAiResponse] = useState<string | null>(null);
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);

  // --- Synchronization Channel ---
  const syncChannel = useMemo(() => new BroadcastChannel(SYNC_CHANNEL_NAME), []);

  useEffect(() => {
    syncChannel.onmessage = (event) => {
      const { type, payload } = event.data;
      setIsSyncing(true);
      
      if (type === 'SYNC_PATIENTS') {
        setPatients(payload);
        localStorage.setItem(STORAGE_KEY_PATIENTS, JSON.stringify(payload));
      } else if (type === 'SYNC_FEED') {
        setFeed(payload);
        localStorage.setItem(STORAGE_KEY_FEED, JSON.stringify(payload));
      }
      
      setTimeout(() => setIsSyncing(false), 800);
    };

    return () => syncChannel.close();
  }, [syncChannel]);

  // Centralized State Update Helpers
  const updatePatients = (newPatients: Patient[]) => {
    setPatients(newPatients);
    localStorage.setItem(STORAGE_KEY_PATIENTS, JSON.stringify(newPatients));
    syncChannel.postMessage({ type: 'SYNC_PATIENTS', payload: newPatients });
  };

  const updateFeed = (newFeed: FeedItem[]) => {
    setFeed(newFeed);
    localStorage.setItem(STORAGE_KEY_FEED, JSON.stringify(newFeed));
    syncChannel.postMessage({ type: 'SYNC_FEED', payload: newFeed });
  };

  const addFeedItem = (message: string, type: 'info' | 'warning' | 'success') => {
    const newItem: FeedItem = {
      id: Math.random().toString(36).substr(2, 9),
      timestamp: new Date().toISOString(),
      message,
      type
    };
    updateFeed([newItem, ...feed].slice(0, 15));
  };

  // --- Real-time Simulation (Limited to broadcast system events) ---
  useEffect(() => {
    const interval = setInterval(() => {
      // Only Administrator "device" simulates global events to avoid double-processing
      if (userRole !== 'Administrator') return;

      const shouldUpdate = Math.random() > 0.7;
      if (!shouldUpdate) return;

      const randomMsg = [
        "Incoming lab results for Sarah Johnson",
        "Wait time optimized for primary care",
        "Patient Emma Wilson's vitals updated",
        "Reception: 3 new walk-ins registered"
      ];
      
      addFeedItem(randomMsg[Math.floor(Math.random() * randomMsg.length)], 'info');
    }, 15000);

    return () => clearInterval(interval);
  }, [userRole, feed]);

  // --- AI Insights ---
  const handleAiConsult = async () => {
    if (!aiInput.trim()) return;
    setIsAiLoading(true);
    setAiResponse(null);

    try {
      const ai = new GoogleGenAI({ apiKey: (process.env as any).API_KEY });
      const prompt = `
        You are an AI Clinical Operations Assistant for CareSync. 
        Current Real-time Clinic State:
        - Total Patients: ${patients.length}
        - Waiting: ${patients.filter(p => p.status === 'Waiting').length}
        - Priority Cases (Urgent/High): ${patients.filter(p => p.priority !== 'Normal').length}

        User Request: "${aiInput}"
        Provide a professional summary or response.
      `;

      const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: prompt
      });

      setAiResponse(response.text || "I couldn't generate a response at this time.");
    } catch (error) {
      console.error("AI Error:", error);
      setAiResponse("System error encountered while reaching clinical AI.");
    } finally {
      setIsAiLoading(false);
    }
  };

  const handleAddPatient = () => {
    const name = prompt("Enter patient name:");
    if (!name) return;
    
    const newPatient: Patient = {
      id: Date.now().toString(),
      name,
      age: Math.floor(Math.random() * 60) + 18,
      gender: Math.random() > 0.5 ? 'Male' : 'Female',
      lastVisit: new Date().toISOString().split('T')[0],
      status: 'Waiting',
      priority: Math.random() > 0.8 ? 'Urgent' : 'Normal',
      assignedDoctor: DOCTORS[Math.floor(Math.random() * DOCTORS.length)]
    };

    updatePatients([newPatient, ...patients]);
    addFeedItem(`New patient registered: ${name}`, 'success');
  };

  const cycleStatus = (id: string) => {
    const statusMap: Record<string, Patient['status']> = {
      'Scheduled': 'Waiting',
      'Waiting': 'In Consultation',
      'In Consultation': 'Completed',
      'Completed': 'Scheduled'
    };

    const newPatients = patients.map(p => {
      if (p.id === id) {
        const nextStatus = statusMap[p.status] || 'Waiting';
        addFeedItem(`${p.name} status updated to ${nextStatus}`, 'info');
        return { ...p, status: nextStatus };
      }
      return p;
    });

    updatePatients(newPatients);
  };

  // --- Layout Sections ---

  const Dashboard = () => (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard label="Live Patients" value={patients.length} trend="+Active" icon={Users} color="bg-blue-500" />
        <StatCard label="Active Consultations" value={patients.filter(p => p.status === 'In Consultation').length} icon={Activity} color="bg-indigo-500" />
        <StatCard label="Waiting Queue" value={patients.filter(p => p.status === 'Waiting').length} trend="Real-time" icon={Clock} color="bg-amber-500" />
        <StatCard label="Inventory" value="94%" trend="Optimal" icon={ClipboardList} color="bg-emerald-500" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Real-time Activity Feed */}
        <div className="lg:col-span-1 bg-white p-6 rounded-2xl shadow-sm border border-slate-100 flex flex-col h-[500px]">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-lg font-semibold text-slate-800 flex items-center gap-2">
              <Activity size={18} className="text-blue-600" />
              Shared Network Feed
            </h2>
            <div className="flex items-center gap-2">
               {isSyncing && <RefreshCw size={14} className="text-blue-500 animate-spin" />}
               <span className="flex h-2 w-2 rounded-full bg-emerald-500 animate-pulse"></span>
            </div>
          </div>
          <div className="flex-1 overflow-y-auto space-y-4 pr-2">
            {feed.length === 0 ? (
              <p className="text-slate-400 text-sm italic">Syncing clinical feed...</p>
            ) : (
              feed.map(item => (
                <div key={item.id} className="flex gap-3 p-3 rounded-lg bg-slate-50 border-l-4 border-blue-500 animate-in fade-in slide-in-from-left-2">
                  <div className="mt-1">
                    {item.type === 'warning' ? <AlertCircle size={14} className="text-amber-500" /> : <CheckCircle2 size={14} className="text-blue-500" />}
                  </div>
                  <div className="flex-1">
                    <p className="text-sm text-slate-700 font-medium">{item.message}</p>
                    <span className="text-[10px] text-slate-400">{new Date(item.timestamp).toLocaleTimeString()}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* AI Assistant Section */}
        <div className="lg:col-span-2 bg-white p-6 rounded-2xl shadow-sm border border-slate-100 flex flex-col">
          <h2 className="text-lg font-semibold text-slate-800 mb-4 flex items-center gap-2">
            <Stethoscope size={18} className="text-indigo-600" />
            CareSync Intelligence
          </h2>
          <div className="flex-1 bg-indigo-50 rounded-xl p-4 overflow-y-auto mb-4 border border-indigo-100">
            {aiResponse ? (
              <div className="prose prose-sm text-indigo-900 animate-in fade-in slide-in-from-bottom-2">
                <p className="whitespace-pre-wrap">{aiResponse}</p>
              </div>
            ) : (
              <div className="h-full flex flex-col items-center justify-center text-indigo-400 space-y-2 text-center px-4">
                <MessageSquare size={32} />
                <p className="text-sm font-medium">Data is synced across all devices. Ask me to summarize current clinic status.</p>
              </div>
            )}
            {isAiLoading && (
              <div className="flex items-center gap-2 text-indigo-600 italic text-sm">
                <div className="w-4 h-4 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
                Analyzing global data state...
              </div>
            )}
          </div>
          <div className="flex gap-2">
            <input 
              value={aiInput}
              onChange={(e) => setAiInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleAiConsult()}
              placeholder="e.g. 'How many patients are currently waiting?'" 
              className="flex-1 px-4 py-2 rounded-lg border border-slate-200 focus:ring-2 focus:ring-indigo-500 outline-none text-sm"
            />
            <button 
              onClick={handleAiConsult}
              disabled={isAiLoading}
              className="bg-indigo-600 hover:bg-indigo-700 text-white p-2 rounded-lg transition-colors"
            >
              <Send size={18} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  const PatientList = () => (
    <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
      <div className="p-6 border-b border-slate-100 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
           <h2 className="text-xl font-bold text-slate-800">Shared Patient Directory</h2>
           <p className="text-xs text-slate-400">Click on status to toggle in real-time</p>
        </div>
        <div className="flex items-center gap-2 w-full sm:w-auto">
          <button 
            onClick={handleAddPatient}
            className="bg-blue-600 text-white px-4 py-2 rounded-lg flex items-center gap-2 text-sm font-semibold hover:bg-blue-700 transition-all active:scale-95"
          >
            <Plus size={16} /> Add Patient
          </button>
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left">
          <thead className="bg-slate-50 border-b border-slate-100">
            <tr>
              <th className="px-6 py-4 text-xs font-semibold text-slate-500 uppercase tracking-wider">Patient Name</th>
              <th className="px-6 py-4 text-xs font-semibold text-slate-500 uppercase tracking-wider">Status</th>
              <th className="px-6 py-4 text-xs font-semibold text-slate-500 uppercase tracking-wider">Priority</th>
              <th className="px-6 py-4 text-xs font-semibold text-slate-500 uppercase tracking-wider">Doctor</th>
              <th className="px-6 py-4 text-xs font-semibold text-slate-500 uppercase tracking-wider text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {patients.map((p) => (
              <tr key={p.id} className="hover:bg-slate-50 transition-colors animate-in fade-in">
                <td className="px-6 py-4">
                  <div>
                    <div className="text-sm font-semibold text-slate-900">{p.name}</div>
                    <div className="text-xs text-slate-500">{p.gender}, {p.age} years</div>
                  </div>
                </td>
                <td className="px-6 py-4">
                  <button 
                    onClick={() => cycleStatus(p.id)}
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase transition-all hover:ring-2 hover:ring-offset-1 ${
                      p.status === 'In Consultation' ? 'bg-blue-100 text-blue-700 hover:ring-blue-300' :
                      p.status === 'Waiting' ? 'bg-amber-100 text-amber-700 hover:ring-amber-300' :
                      p.status === 'Completed' ? 'bg-emerald-100 text-emerald-700 hover:ring-emerald-300' :
                      'bg-slate-100 text-slate-700 hover:ring-slate-300'
                    }`}
                  >
                    {p.status}
                  </button>
                </td>
                <td className="px-6 py-4">
                  <div className="flex items-center gap-1.5">
                    <span className={`h-2 w-2 rounded-full ${
                      p.priority === 'Urgent' ? 'bg-rose-500' :
                      p.priority === 'High' ? 'bg-amber-500' : 'bg-slate-300'
                    }`}></span>
                    <span className="text-xs font-medium text-slate-700">{p.priority}</span>
                  </div>
                </td>
                <td className="px-6 py-4 text-sm text-slate-600">{p.assignedDoctor}</td>
                <td className="px-6 py-4 text-right">
                  <button 
                    onClick={() => {
                      if(confirm("Remove patient?")) {
                         updatePatients(patients.filter(item => item.id !== p.id));
                         addFeedItem(`Patient record removed: ${p.name}`, 'warning');
                      }
                    }}
                    className="text-slate-400 hover:text-rose-500 p-1"
                  >
                    <MoreVertical size={16} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );

  return (
    <div className="flex h-screen overflow-hidden">
      {/* Sidebar */}
      <aside className="w-64 bg-white border-r border-slate-100 hidden md:flex flex-col">
        <div className="p-6">
          <div className="flex items-center space-x-2 mb-8">
            <div className="bg-blue-600 p-2 rounded-xl">
              <Activity className="text-white" size={24} />
            </div>
            <span className="text-xl font-bold text-slate-900 tracking-tight">CareSync</span>
          </div>
          
          <nav className="space-y-2">
            <SidebarItem icon={LayoutDashboard} label="Dashboard" active={activeTab === 'Dashboard'} onClick={() => setActiveTab('Dashboard')} />
            <SidebarItem icon={Users} label="Patients" active={activeTab === 'Patients'} onClick={() => setActiveTab('Patients')} />
            <SidebarItem icon={Calendar} label="Appointments" active={activeTab === 'Appointments'} onClick={() => setActiveTab('Appointments')} />
            <SidebarItem icon={ClipboardList} label="Inventory" active={activeTab === 'Inventory'} onClick={() => setActiveTab('Inventory')} />
          </nav>
        </div>

        <div className="mt-auto p-6 border-t border-slate-100 space-y-4">
          <div className="bg-slate-50 p-4 rounded-xl">
            <p className="text-xs font-semibold text-slate-400 uppercase mb-2">Device Control</p>
            <select 
              value={userRole} 
              onChange={(e) => setUserRole(e.target.value as Role)}
              className="w-full bg-transparent text-sm font-bold text-slate-700 focus:outline-none cursor-pointer"
            >
              <option>Administrator</option>
              <option>Doctor</option>
              <option>Receptionist</option>
            </select>
          </div>
          <button className="flex items-center space-x-3 text-slate-500 hover:text-rose-600 transition-colors w-full px-4">
            <LogOut size={18} />
            <span className="font-medium text-sm">Logout</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto bg-slate-50 relative">
        {/* Header */}
        <header className="sticky top-0 z-10 bg-white/80 backdrop-blur-md border-b border-slate-100 px-8 py-4 flex justify-between items-center">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">{activeTab}</h1>
            <div className="flex items-center gap-2">
               <span className="text-sm text-slate-500">Sync Active</span>
               {isSyncing ? (
                 <RefreshCw size={12} className="text-blue-500 animate-spin" />
               ) : (
                 <Cloud size={12} className="text-emerald-500 animate-pulse" />
               )}
            </div>
          </div>
          <div className="flex items-center space-x-4">
            <button className="relative p-2 text-slate-400 hover:bg-slate-100 rounded-full transition-colors">
              <Bell size={20} />
              <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-rose-500 rounded-full border-2 border-white"></span>
            </button>
            <div className="h-8 w-[1px] bg-slate-200"></div>
            <div className="flex items-center space-x-3">
              <div className="text-right hidden sm:block">
                <p className="text-sm font-semibold text-slate-900 leading-tight">{userRole}</p>
                <p className="text-[10px] text-emerald-500 uppercase tracking-wider font-bold">Online & Synced</p>
              </div>
              <div className="h-10 w-10 rounded-full bg-blue-100 flex items-center justify-center text-blue-600 font-bold border-2 border-white shadow-sm">
                {userRole[0]}
              </div>
            </div>
          </div>
        </header>

        {/* Dynamic Content Container */}
        <div className="p-8 max-w-7xl mx-auto">
          {activeTab === 'Dashboard' && <Dashboard />}
          {activeTab === 'Patients' && <PatientList />}
          {activeTab !== 'Dashboard' && activeTab !== 'Patients' && (
            <div className="flex items-center justify-center h-[60vh]">
              <div className="text-center space-y-4">
                <div className="bg-slate-100 inline-block p-4 rounded-full">
                  <Settings size={32} className="text-slate-400 animate-spin-slow" />
                </div>
                <h3 className="text-xl font-bold text-slate-800">Global Sync Module</h3>
                <p className="text-slate-500">Connecting this module to the shared network database.</p>
              </div>
            </div>
          )}
        </div>
      </main>

      <style>{`
        @keyframes spin-slow {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        .animate-spin-slow {
          animation: spin-slow 8s linear infinite;
        }
      `}</style>
    </div>
  );
};

const root = createRoot(document.getElementById('root')!);
root.render(<App />);