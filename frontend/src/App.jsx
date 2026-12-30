import React, { useState, useEffect, createContext, useContext, useRef } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useNavigate, useLocation } from 'react-router-dom';
import axios from 'axios';
import { 
  BookOpen, User as UserIcon, LogOut, TrendingUp, Cpu, 
  Activity, Briefcase, GraduationCap, Bell, Search, 
  Home, Book, Users, MessageSquare, Lock, Grid, Settings,
  Play, Plus, X, AlertTriangle, MessageCircle, Send, Award,
  CheckCircle2, ArrowRight, RotateCcw, FileText, ChevronRight,
  Filter, Sparkles, ExternalLink, ShieldAlert, Info,
  Edit, Trash2, Save, Check, Layers, BarChart2, ClipboardList, RefreshCw,
  Upload, FileUp, FileCheck, Compass, Target, Building2
} from 'lucide-react';
import InstitutionDashboard from './InstitutionDashboard';
import { 
  BarChart, Bar, XAxis, YAxis, Tooltip as RechartsTooltip, ResponsiveContainer, 
  PieChart, Pie, Cell, ScatterChart, Scatter, ZAxis, CartesianGrid,
  LineChart, Line
} from 'recharts';

const AuthContext = createContext();
const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000/api';

const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(localStorage.getItem('token') || null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (token) {
      axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;
      fetchUser();
    } else {
      setLoading(false);
    }
  }, [token]);

  const fetchUser = async () => {
    try {
      const res = await axios.get(`${API_URL}/auth/me`);
      setUser(res.data);
    } catch (err) {
      logout();
    } finally {
      setLoading(false);
    }
  };

  const login = async (username, password, portal) => {
    const formData = new URLSearchParams();
    formData.append('username', username);
    formData.append('password', password);
    if (portal) formData.append('portal', portal);
    const res = await axios.post(`${API_URL}/auth/token`, formData);
    setToken(res.data.access_token);
    localStorage.setItem('token', res.data.access_token);
    axios.defaults.headers.common['Authorization'] = `Bearer ${res.data.access_token}`;
    const meRes = await axios.get(`${API_URL}/auth/me`);
    setUser(meRes.data);
    return meRes.data;
  };

  const logout = () => {
    setUser(null);
    setToken(null);
    localStorage.removeItem('token');
    delete axios.defaults.headers.common['Authorization'];
  };

  return (
    <AuthContext.Provider value={{ user, login, logout, loading, token }}>
      {children}
    </AuthContext.Provider>
  );
};

const CircularProgress = ({ value, max, color, bgColor, icon }) => {
  const radius = 28;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (Math.min(value, max) / max) * circumference;

  return (
    <div className="relative flex items-center justify-center w-24 h-24">
      <svg className="transform -rotate-90 w-24 h-24">
        <circle cx="48" cy="48" r={radius} stroke={bgColor} strokeWidth="6" fill="transparent" />
        <circle 
          cx="48" cy="48" r={radius} 
          stroke={color} strokeWidth="6" fill="transparent" 
          strokeDasharray={circumference} strokeDashoffset={strokeDashoffset} 
          className="transition-all duration-1000 ease-out"
        />
      </svg>
      <div className="absolute flex flex-col items-center justify-center">
        {icon && <div className="mb-1">{icon}</div>}
        <span className="font-bold text-gray-800">{value}{max === 100 ? '%' : ''}</span>
      </div>
    </div>
  );
};

const Sidebar = ({ onOpenTranscript, onOpenSettings, activeTab, onSelectTab }) => {
  const { logout, user } = useContext(AuthContext);
  const navigate = useNavigate();
  const location = useLocation();

  const isStudent = user?.role === 'student';
  const isFaculty = user?.role === 'faculty';
  const isInstitution = user?.role === 'admin';
  const homePath = isStudent ? '/student' : isInstitution ? '/institution' : '/teacher';

  return (
    <div className="w-24 border-r border-gray-100 flex flex-col items-center py-8 justify-between bg-white z-10 shrink-0">
      <div className="flex flex-col items-center gap-8 w-full">
        <button 
          onClick={() => { navigate(homePath); if (isFaculty && onSelectTab) onSelectTab('students'); }}
          title="EduPredict Home"
          className="w-12 h-12 bg-gradient-to-tr from-purple-700 to-indigo-600 rounded-2xl flex items-center justify-center text-white shadow-lg shadow-purple-200 transition-transform hover:scale-105"
        >
          <BookOpen size={24} />
        </button>

        <div className="flex flex-col gap-3 w-full items-center mt-2">
          {/* Stakeholder Home */}
          <button 
            onClick={() => { navigate(homePath); if (isFaculty && onSelectTab) onSelectTab('students'); }}
            title={isStudent ? 'Student Dashboard' : isInstitution ? 'Institution Executive Portal' : 'Teacher Advisory Dashboard'}
            className={`w-12 h-12 rounded-2xl flex items-center justify-center transition-all ${
              location.pathname === homePath && (!isFaculty || !activeTab || activeTab === 'students')
                ? 'bg-[#F3E8FF] text-[#9333EA] shadow-sm'
                : 'text-gray-400 hover:bg-gray-50 hover:text-gray-700'
            }`}
          >
            {isInstitution ? <Building2 size={22} /> : <Home size={22} />}
          </button>

          {/* Student Transcript / Grade Sheet */}
          {isStudent && (
            <button 
              onClick={onOpenTranscript}
              title="5-Semester Grade Sheet & Transcripts"
              className="w-12 h-12 rounded-2xl flex items-center justify-center text-gray-400 hover:bg-gray-50 hover:text-purple-600 transition-all"
            >
              <FileText size={22} />
            </button>
          )}

          {/* Teacher Class Roster & Gradebook (For Faculty) */}
          {isFaculty && (
            <button 
              onClick={() => {
                if (onSelectTab) {
                  if (location.pathname !== '/teacher' && location.pathname !== '/faculty') navigate('/teacher');
                  onSelectTab(activeTab === 'gradebook' ? 'students' : 'gradebook');
                } else {
                  navigate('/teacher');
                }
              }}
              title="Teacher Roster & Live Gradebook"
              className={`w-12 h-12 rounded-2xl flex items-center justify-center transition-all ${
                activeTab === 'gradebook'
                  ? 'bg-[#F3E8FF] text-[#9333EA] shadow-sm'
                  : 'text-gray-400 hover:bg-gray-50 hover:text-gray-700'
              }`}
            >
              <Users size={22} />
            </button>
          )}

          {/* Settings / Profile Button */}
          <button 
            onClick={onOpenSettings}
            title="User Profile"
            className="w-12 h-12 rounded-2xl flex items-center justify-center text-gray-400 hover:bg-gray-50 hover:text-gray-700 transition-all"
          >
            <Settings size={22} />
          </button>
        </div>
      </div>

      <div className="flex flex-col items-center gap-5 w-full">
        <button 
          onClick={logout} 
          title="Sign Out" 
          className="w-10 h-10 rounded-xl flex items-center justify-center text-gray-400 hover:text-red-500 hover:bg-red-50 transition-colors"
        >
          <LogOut size={20} />
        </button>
        <div 
          title={`Logged in as ${user?.username} (${user?.role})`}
          className="w-10 h-10 bg-[#FFD1DC] rounded-full flex items-center justify-center text-[#FF4D85] font-bold text-sm shadow-sm cursor-pointer"
          onClick={onOpenSettings}
        >
          {user?.username ? user.username.charAt(0).toUpperCase() : 'U'}
        </div>
      </div>
    </div>
  );
};

const TopHeader = ({ title, subtitle, badgeText, onBadgeClick, onSearchClick, onBellClick, unreadCount = 2 }) => (
  <div className="flex justify-between items-start mb-8 flex-wrap gap-4">
    <div>
      <h1 className="text-3xl font-bold text-gray-900 mb-1">{title}</h1>
      <p className="text-gray-500 text-sm">{subtitle}</p>
    </div>
    <div className="flex items-center gap-3">
      {badgeText && (
        <button 
          onClick={onBadgeClick}
          title="Click to view complete 5-semester course grade sheet"
          className="bg-[#FDE4F2] hover:bg-[#FCD2E9] text-[#E83B8F] px-4 py-2 rounded-full text-xs font-bold flex items-center gap-2 shadow-sm transition-transform hover:scale-105 active:scale-95"
        >
          <BookOpen size={15} /> {badgeText}
        </button>
      )}
      <button 
        onClick={onSearchClick}
        title="Quick Search"
        className="w-10 h-10 rounded-full flex items-center justify-center text-gray-400 hover:text-gray-700 hover:bg-gray-100 cursor-pointer transition-colors"
      >
        <Search size={19} />
      </button>
      <button 
        onClick={onBellClick}
        title="View Notifications"
        className="w-10 h-10 rounded-full flex items-center justify-center text-gray-400 hover:text-gray-700 hover:bg-gray-100 cursor-pointer relative transition-colors"
      >
        <Bell size={19} />
        {unreadCount > 0 && (
          <span className="absolute top-2 right-2 w-2.5 h-2.5 bg-red-500 rounded-full ring-2 ring-white"></span>
        )}
      </button>
    </div>
  </div>
);

const ChatWidget = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([
    { sender: 'ai', text: 'Hi! I am your EduPredict AI Academic Co-Pilot. Ask me about your subject marks, attendance impact, or recommended career pathways!' }
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const scrollRef = useRef(null);

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [messages, isOpen]);

  const sendMessage = async (textToSend) => {
    const userMsg = typeof textToSend === 'string' ? textToSend : input;
    if (!userMsg.trim()) return;
    
    setMessages(prev => [...prev, { sender: 'user', text: userMsg }]);
    setInput('');
    setLoading(true);

    try {
      const res = await axios.post(`${API_URL}/students/chat`, { message: userMsg });
      setMessages(prev => [...prev, { sender: 'ai', text: res.data.response }]);
    } catch(err) {
      setMessages(prev => [...prev, { sender: 'ai', text: 'Sorry, I am having trouble connecting to the server. Please verify backend is running.' }]);
    }
    setLoading(false);
  };

  const quickPrompts = [
    "How can I improve my grades?",
    "How does my attendance impact risk?",
    "What career pathways match my profile?"
  ];

  return (
    <div className="fixed bottom-6 right-6 z-50">
      {isOpen ? (
        <div className="bg-white/95 backdrop-blur-md border border-gray-200 shadow-2xl rounded-3xl w-80 sm:w-[360px] h-[470px] flex flex-col overflow-hidden animate-in zoom-in-95 duration-200">
          <div className="bg-gradient-to-r from-[#9333EA] to-[#7E22CE] text-white p-4 flex justify-between items-center shadow-sm">
            <div className="flex items-center gap-2 font-bold text-sm">
              <Cpu size={18} /> EduPredict AI Co-Pilot
            </div>
            <button onClick={() => setIsOpen(false)} className="text-white/80 hover:text-white p-1 rounded-lg"><X size={18}/></button>
          </div>
          
          <div className="flex-1 overflow-y-auto p-4 space-y-3" ref={scrollRef}>
            {messages.map((m, i) => (
              <div key={i} className={`flex ${m.sender === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div className={`p-3 rounded-2xl max-w-[85%] text-xs leading-relaxed ${m.sender === 'user' ? 'bg-[#9333EA] text-white rounded-tr-sm shadow-sm' : 'bg-gray-100 text-gray-800 rounded-tl-sm'}`}>
                  {m.text}
                </div>
              </div>
            ))}
            {loading && (
              <div className="flex justify-start">
                <div className="p-3 rounded-2xl bg-gray-100 text-gray-500 rounded-tl-sm text-xs flex gap-1 items-center">
                  <div className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce"></div>
                  <div className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce" style={{animationDelay: '0.2s'}}></div>
                  <div className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce" style={{animationDelay: '0.4s'}}></div>
                </div>
              </div>
            )}
          </div>

          {/* Quick Prompt Pills */}
          <div className="px-3 py-1.5 bg-gray-50 border-t border-gray-100 flex gap-1.5 overflow-x-auto no-scrollbar">
            {quickPrompts.map((q, idx) => (
              <button 
                key={idx} 
                onClick={() => sendMessage(q)}
                className="whitespace-nowrap text-[10px] bg-white border border-gray-200 hover:border-purple-300 text-gray-600 hover:text-purple-700 px-2 py-1 rounded-lg transition-colors shrink-0 font-medium"
              >
                {q}
              </button>
            ))}
          </div>

          <form onSubmit={(e) => { e.preventDefault(); sendMessage(); }} className="p-3 bg-white border-t border-gray-100 flex gap-2">
            <input 
              value={input} onChange={e => setInput(e.target.value)}
              placeholder="Ask about marks, forecast, or jobs..."
              className="flex-1 bg-gray-50 rounded-xl px-3 py-2 text-xs outline-none focus:ring-2 focus:ring-[#9333EA]"
            />
            <button type="submit" disabled={!input.trim() || loading} className="w-9 h-9 bg-[#9333EA] text-white rounded-xl flex items-center justify-center disabled:opacity-50 hover:bg-[#7E22CE] transition-colors">
              <Send size={15} />
            </button>
          </form>
        </div>
      ) : (
        <button 
          onClick={() => setIsOpen(true)}
          className="w-14 h-14 bg-gradient-to-tr from-[#9333EA] to-[#7E22CE] hover:from-[#7E22CE] hover:to-[#6B21A8] text-white rounded-full shadow-lg shadow-purple-300 flex items-center justify-center transition-transform hover:scale-105 active:scale-95"
          title="Open AI Academic Advisor"
        >
          <MessageCircle size={26} />
        </button>
      )}
    </div>
  );
};

const getRoleLandingRoute = (role) => {
  if (role === 'student') return '/student';
  if (role === 'admin') return '/institution';
  return '/teacher';
};

const Login = () => {
  const { login, user } = useContext(AuthContext);
  const navigate = useNavigate();
  const [portalTab, setPortalTab] = useState('student'); // 'student' | 'teacher' | 'institution'
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loadingLogin, setLoadingLogin] = useState(false);

  useEffect(() => {
    if (user) navigate(getRoleLandingRoute(user.role));
  }, [user, navigate]);

  const handlePortalSwitch = (tab) => {
    setPortalTab(tab);
    setError('');
  };

  const handleSubmit = async (e) => {
    if (e) e.preventDefault();
    setError('');
    setLoadingLogin(true);
    try {
      const u = await login(username, password, portalTab);
      navigate(getRoleLandingRoute(u.role));
    } catch (err) {
      setError('Invalid username or password');
    } finally {
      setLoadingLogin(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F6FA] flex items-center justify-center p-6 font-sans">
      <div className="bg-white rounded-[32px] p-8 md:p-10 shadow-sm max-w-lg w-full border border-gray-100">
        <div className="w-16 h-16 bg-gradient-to-tr from-purple-700 to-indigo-600 rounded-2xl flex items-center justify-center text-white mb-5 mx-auto shadow-lg shadow-purple-200">
          <BookOpen size={30} />
        </div>
        <h1 className="text-2xl font-bold text-center text-gray-900 mb-1">EduPredict AI</h1>
        <p className="text-center text-gray-500 mb-6 text-xs">Tri-Stakeholder Academic Trajectory & Placement Platform</p>

        {/* 3 Stakeholder Portal Selector */}
        <div className="grid grid-cols-3 gap-2 p-1.5 bg-[#F5F6FA] rounded-2xl mb-6">
          <button
            type="button"
            onClick={() => handlePortalSwitch('student')}
            className={`py-2.5 px-2 rounded-xl text-xs font-bold flex flex-col items-center gap-1 transition-all ${
              portalTab === 'student' ? 'bg-white text-purple-700 shadow-sm' : 'text-gray-500 hover:text-gray-800'
            }`}
          >
            <GraduationCap size={17} />
            <span>Student</span>
          </button>
          <button
            type="button"
            onClick={() => handlePortalSwitch('teacher')}
            className={`py-2.5 px-2 rounded-xl text-xs font-bold flex flex-col items-center gap-1 transition-all ${
              portalTab === 'teacher' ? 'bg-white text-purple-700 shadow-sm' : 'text-gray-500 hover:text-gray-800'
            }`}
          >
            <Users size={17} />
            <span>Teacher</span>
          </button>
          <button
            type="button"
            onClick={() => handlePortalSwitch('institution')}
            className={`py-2.5 px-2 rounded-xl text-xs font-bold flex flex-col items-center gap-1 transition-all ${
              portalTab === 'institution' ? 'bg-white text-indigo-700 shadow-sm' : 'text-gray-500 hover:text-gray-800'
            }`}
          >
            <Building2 size={17} />
            <span>Institution</span>
          </button>
        </div>
        
        {error && <div className="bg-[#FEE2E2] text-[#EF4444] p-3 rounded-2xl mb-4 text-center text-xs font-bold">{error}</div>}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label htmlFor="login-username" className="block text-xs font-bold text-gray-500 mb-1 ml-1">Username</label>
            <input 
              id="login-username"
              className="w-full bg-[#F5F6FA] border-none p-3.5 rounded-2xl text-xs text-gray-800 placeholder-gray-400 outline-none focus:ring-2 focus:ring-[#9333EA]" 
              placeholder="Enter username" value={username} onChange={e => setUsername(e.target.value)}
            />
          </div>
          <div>
            <label htmlFor="login-password" className="block text-xs font-bold text-gray-500 mb-1 ml-1">Password</label>
            <input 
              id="login-password"
              type="password"
              className="w-full bg-[#F5F6FA] border-none p-3.5 rounded-2xl text-xs text-gray-800 placeholder-gray-400 outline-none focus:ring-2 focus:ring-[#9333EA]" 
              placeholder="Enter password" value={password} onChange={e => setPassword(e.target.value)}
            />
          </div>
          <button 
            type="submit" 
            disabled={loadingLogin}
            className="w-full bg-[#9333EA] text-white p-3.5 rounded-2xl font-bold text-xs mt-3 hover:bg-[#7E22CE] transition-colors shadow-md shadow-purple-200 flex justify-center items-center"
          >
            {loadingLogin ? <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div> : `Sign In to ${portalTab.charAt(0).toUpperCase() + portalTab.slice(1)} Portal`}
          </button>
        </form>
      </div>
    </div>
  );
};

const TranscriptModal = ({ isOpen, onClose, records, studentName }) => {
  if (!isOpen) return null;

  const semesters = [1, 2, 3, 4, 5];

  return (
    <div className="fixed inset-0 bg-gray-900/50 backdrop-blur-sm flex items-center justify-center z-50 p-4 animate-in fade-in duration-200">
      <div className="bg-white rounded-[32px] w-full max-w-4xl max-h-[85vh] flex flex-col shadow-2xl overflow-hidden">
        <div className="p-6 border-b border-gray-100 flex justify-between items-center bg-[#F9F9FA]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-purple-100 text-purple-700 rounded-xl flex items-center justify-center font-bold">
              <FileText size={20} />
            </div>
            <div>
              <h3 className="text-lg font-bold text-gray-900">5-Semester Complete Academic Transcript</h3>
              <p className="text-xs text-gray-500">Student: {studentName} • All 15 Core Engineering Courses</p>
            </div>
          </div>
          <button onClick={onClose} className="w-9 h-9 flex items-center justify-center bg-white border border-gray-200 text-gray-500 rounded-full hover:bg-gray-100 transition-colors">
            <X size={18} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {semesters.map(sem => {
            const semRecords = records.filter(r => r.semester === sem);
            if (semRecords.length === 0) return null;
            return (
              <div key={sem} className="border border-gray-100 rounded-2xl overflow-hidden shadow-sm">
                <div className="bg-purple-50/70 px-4 py-2.5 font-bold text-xs text-purple-900 border-b border-purple-100 flex justify-between items-center">
                  <span>Semester {sem}</span>
                  <span className="text-[11px] text-purple-700 font-normal">{semRecords.length} Subjects Registered</span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-gray-50 text-gray-500 text-[10px] uppercase font-bold">
                      <tr>
                        <th className="py-2.5 px-4">Code</th>
                        <th className="py-2.5 px-4">Subject Name</th>
                        <th className="py-2.5 px-4">Credits</th>
                        <th className="py-2.5 px-4">Internal (30)</th>
                        <th className="py-2.5 px-4">External (70)</th>
                        <th className="py-2.5 px-4">Total (100)</th>
                        <th className="py-2.5 px-4">Grade</th>
                        <th className="py-2.5 px-4">Attendance</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {semRecords.map(r => (
                        <tr key={r.id} className="hover:bg-gray-50/70">
                          <td className="py-2.5 px-4 font-mono font-bold text-gray-700">{r.subject?.code}</td>
                          <td className="py-2.5 px-4 font-medium text-gray-900">{r.subject?.name}</td>
                          <td className="py-2.5 px-4 text-gray-600">{r.subject?.credits}</td>
                          <td className="py-2.5 px-4 font-semibold text-gray-800">{r.internal_marks}</td>
                          <td className="py-2.5 px-4 font-semibold text-gray-800">{r.external_marks}</td>
                          <td className="py-2.5 px-4 font-bold text-gray-900">{r.total_marks}</td>
                          <td className="py-2.5 px-4">
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              r.grade === 'F' ? 'bg-red-100 text-red-700' :
                              r.grade === 'O' ? 'bg-emerald-100 text-emerald-700' :
                              'bg-purple-100 text-purple-700'
                            }`}>
                              {r.grade}
                            </span>
                          </td>
                          <td className="py-2.5 px-4 text-gray-600 font-medium">{r.attendance}%</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

const NotificationDrawer = ({ isOpen, onClose, notifications, onClear }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed top-20 right-8 z-50 w-80 sm:w-96 bg-white border border-gray-200 rounded-3xl shadow-2xl p-5 animate-in slide-in-from-top-4 duration-200">
      <div className="flex justify-between items-center mb-3">
        <h4 className="font-bold text-gray-900 text-sm flex items-center gap-2">
          <Bell size={16} className="text-purple-600" /> Academic Alerts
        </h4>
        <div className="flex items-center gap-2">
          <button onClick={onClear} className="text-[10px] text-gray-400 hover:text-gray-600 font-medium">Clear All</button>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-700"><X size={16} /></button>
        </div>
      </div>
      <div className="space-y-2.5 max-h-72 overflow-y-auto">
        {notifications.length === 0 ? (
          <p className="text-xs text-gray-400 py-4 text-center">No new notifications.</p>
        ) : (
          notifications.map((n, i) => (
            <div key={i} className={`p-3 rounded-2xl border text-xs leading-relaxed ${
              n.type === 'warning' ? 'bg-amber-50 border-amber-200 text-amber-900' :
              n.type === 'success' ? 'bg-emerald-50 border-emerald-200 text-emerald-900' :
              'bg-purple-50 border-purple-200 text-purple-900'
            }`}>
              <div className="font-bold text-[11px] mb-0.5">{n.title}</div>
              <div className="text-[10px] opacity-90">{n.message}</div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

const SearchModal = ({ isOpen, onClose, records, onSelectSubject }) => {
  const [query, setQuery] = useState('');
  if (!isOpen) return null;

  const filtered = (records || []).filter(r => 
    r.subject?.name?.toLowerCase().includes(query.toLowerCase()) || 
    r.subject?.code?.toLowerCase().includes(query.toLowerCase())
  );

  return (
    <div className="fixed inset-0 bg-gray-900/40 backdrop-blur-sm flex items-start justify-center z-50 pt-20 p-4 animate-in fade-in duration-150">
      <div className="bg-white rounded-3xl w-full max-w-lg shadow-2xl p-5 border border-gray-100">
        <div className="flex items-center gap-2 border-b border-gray-100 pb-3 mb-4">
          <Search size={18} className="text-purple-600" />
          <input 
            autoFocus
            value={query} onChange={e => setQuery(e.target.value)}
            placeholder="Search subjects, codes, or course topics..."
            className="flex-1 text-sm outline-none text-gray-800 placeholder-gray-400"
          />
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600"><X size={18}/></button>
        </div>
        <div className="space-y-2 max-h-64 overflow-y-auto">
          {filtered.slice(0, 6).map(r => (
            <div 
              key={r.id} 
              onClick={() => { onSelectSubject && onSelectSubject(r); onClose(); }}
              className="p-3 bg-gray-50 hover:bg-purple-50 rounded-2xl cursor-pointer flex justify-between items-center transition-colors"
            >
              <div>
                <span className="font-mono text-[10px] text-purple-700 font-bold bg-purple-100 px-2 py-0.5 rounded-md mr-2">{r.subject?.code}</span>
                <span className="font-bold text-xs text-gray-900">{r.subject?.name}</span>
                <div className="text-[10px] text-gray-400 mt-0.5">Sem {r.semester} • Credits: {r.subject?.credits}</div>
              </div>
              <div className="text-right">
                <div className="font-bold text-xs text-gray-900">{r.total_marks}/100</div>
                <div className="text-[10px] text-emerald-600 font-bold">Grade: {r.grade}</div>
              </div>
            </div>
          ))}
          {filtered.length === 0 && (
            <p className="text-xs text-gray-400 text-center py-6">No matching courses found.</p>
          )}
        </div>
      </div>
    </div>
  );
};

const SettingsModal = ({ isOpen, onClose, user }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-gray-900/50 backdrop-blur-sm flex items-center justify-center z-50 p-4 animate-in fade-in duration-200">
      <div className="bg-white rounded-[32px] w-full max-w-md p-7 shadow-2xl">
        <div className="flex justify-between items-center mb-6">
          <div className="flex items-center gap-2">
            <Settings size={20} className="text-purple-600" />
            <h3 className="text-lg font-bold text-gray-900">User Profile</h3>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600"><X size={18} /></button>
        </div>

        <div className="space-y-4">
          <div className="bg-purple-50 p-4 rounded-2xl border border-purple-100 flex items-center gap-3">
            <div className="w-12 h-12 bg-purple-600 text-white rounded-2xl flex items-center justify-center font-bold text-lg shadow-sm">
              {user?.username ? user.username.charAt(0).toUpperCase() : 'U'}
            </div>
            <div>
              <div className="font-bold text-gray-900 text-sm">{user?.full_name || user?.username}</div>
              <div className="text-xs text-purple-700 font-medium capitalize">
                Role: {user?.role === 'admin' ? 'Institution Admin' : user?.role === 'faculty' ? 'Teacher / Faculty' : 'Student'}
              </div>
              <div className="text-[10px] text-gray-400">{user?.email}</div>
            </div>
          </div>

          <button onClick={onClose} className="w-full bg-[#9333EA] text-white py-2.5 rounded-xl font-bold text-xs hover:bg-[#7E22CE] transition-colors">
            Close
          </button>
        </div>
      </div>
    </div>
  );
};

const BadgeModal = ({ badge, onClose }) => {
  if (!badge) return null;

  return (
    <div className="fixed inset-0 bg-gray-900/40 backdrop-blur-sm flex items-center justify-center z-50 p-4 animate-in fade-in duration-150">
      <div className="bg-white rounded-3xl w-full max-w-sm p-6 text-center shadow-2xl border border-gray-100">
        <div className="text-5xl mb-3">{badge.icon}</div>
        <h4 className="text-lg font-bold text-gray-900 mb-1">{badge.name}</h4>
        <p className="text-xs text-gray-500 mb-4">{badge.description}</p>
        <div className={`py-1.5 px-4 rounded-full text-xs font-bold inline-block mb-5 ${
          badge.unlocked ? 'bg-amber-100 text-amber-800 border border-amber-200' : 'bg-gray-100 text-gray-500'
        }`}>
          {badge.unlocked ? '✓ Achievement Unlocked' : '🔒 Locked - Keep Working!'}
        </div>
        <button onClick={onClose} className="w-full bg-gray-900 text-white py-2 rounded-xl text-xs font-bold hover:bg-gray-800 transition-colors">
          Close
        </button>
      </div>
    </div>
  );
};

// ==================== SKILL-GAP BRIDGE & ONLINE CERTIFICATION MODAL ====================
const SkillGapModal = ({ isOpen, onClose, skillGaps, loading }) => {
  const [selectedPathwayIdx, setSelectedPathwayIdx] = useState(0);

  if (!isOpen) return null;
  const currentPathway = (skillGaps && skillGaps.length > selectedPathwayIdx) ? skillGaps[selectedPathwayIdx] : (skillGaps?.[0] || null);

  return (
    <div className="fixed inset-0 bg-gray-900/50 backdrop-blur-sm flex items-center justify-center z-50 p-4 animate-in fade-in duration-200">
      <div className="bg-white rounded-[32px] w-full max-w-4xl max-h-[88vh] flex flex-col shadow-2xl overflow-hidden border border-gray-100">
        {/* Header */}
        <div className="p-6 border-b border-gray-100 flex justify-between items-center bg-[#F9F9FA]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-emerald-100 text-emerald-700 rounded-2xl flex items-center justify-center font-bold shrink-0">
              <Compass size={22} />
            </div>
            <div>
              <h3 className="text-lg font-bold text-gray-900 flex items-center gap-2 flex-wrap">
                Curriculum Skill-Gap & Online Certification Bridge
                <span className="text-[10px] bg-emerald-100 text-emerald-800 px-2.5 py-0.5 rounded-full font-bold">NPTEL • Coursera • Udemy</span>
              </h3>
              <p className="text-xs text-gray-500">Maps course deficits to accredited industry certifications to boost campus placement match</p>
            </div>
          </div>
          <button onClick={onClose} className="w-8 h-8 flex items-center justify-center bg-white border border-gray-200 text-gray-500 rounded-full hover:bg-gray-100">
            <X size={16} />
          </button>
        </div>

        {/* Pathway Tabs */}
        {skillGaps && skillGaps.length > 0 && (
          <div className="p-4 px-6 bg-white border-b border-gray-100 flex gap-2 overflow-x-auto">
            {skillGaps.map((p, idx) => (
              <button
                key={idx}
                onClick={() => setSelectedPathwayIdx(idx)}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap flex items-center gap-2 ${
                  selectedPathwayIdx === idx
                    ? 'bg-purple-600 text-white shadow-sm'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
              >
                <Briefcase size={14} />
                {p.pathway_name}
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                  selectedPathwayIdx === idx ? 'bg-white/20 text-white' : 'bg-white text-purple-700 shadow-2xs'
                }`}>
                  {p.current_match}%
                </span>
              </button>
            ))}
          </div>
        )}

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {loading || !currentPathway ? (
            <div className="py-12 flex justify-center"><div className="w-8 h-8 border-4 border-purple-600 border-t-transparent rounded-full animate-spin"></div></div>
          ) : (
            <>
              {/* Top Match Progress & AI Diagnosis */}
              <div className="bg-gradient-to-r from-purple-50 via-indigo-50 to-emerald-50 rounded-2xl p-5 border border-purple-100 shadow-sm">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 mb-3">
                  <div>
                    <span className="text-[10px] uppercase font-bold text-purple-700 tracking-wider">AI Skill-Gap Diagnosis</span>
                    <h4 className="text-base font-bold text-gray-900 mt-0.5">{currentPathway.pathway_name}</h4>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="text-right">
                      <span className="text-[10px] text-gray-400 font-bold uppercase">Current Match</span>
                      <div className="text-lg font-bold text-gray-800">{currentPathway.current_match}%</div>
                    </div>
                    <ArrowRight size={16} className="text-gray-400" />
                    <div className="text-right">
                      <span className="text-[10px] text-emerald-600 font-bold uppercase">With Certifications</span>
                      <div className="text-lg font-bold text-emerald-600">{currentPathway.projected_match}%</div>
                    </div>
                  </div>
                </div>
                <p className="text-xs text-gray-700 leading-relaxed mb-3 bg-white/80 p-3 rounded-xl border border-white">
                  {currentPathway.ai_summary}
                </p>
                {/* Progress bar */}
                <div className="w-full bg-gray-200 h-2.5 rounded-full overflow-hidden flex">
                  <div className="bg-purple-600 h-full transition-all duration-700" style={{ width: `${currentPathway.current_match}%` }}></div>
                  <div className="bg-emerald-400 h-full opacity-80 animate-pulse" style={{ width: `${currentPathway.projected_match - currentPathway.current_match}%` }}></div>
                </div>
                <div className="flex justify-between text-[10px] text-gray-500 mt-1 font-semibold">
                  <span>Current Baseline Match</span>
                  <span className="text-emerald-700 font-bold">+{(currentPathway.projected_match - currentPathway.current_match).toFixed(1)}% Potential Match Boost</span>
                </div>
              </div>

              {/* Course Gaps Detected */}
              <div>
                <h4 className="text-xs font-bold text-gray-700 uppercase tracking-wider mb-3 flex items-center gap-1.5">
                  <AlertTriangle size={14} className="text-amber-500" /> Identified Curriculum Gaps
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {currentPathway.gaps_identified?.map((g, i) => (
                    <div key={i} className="bg-[#F9F9FA] p-3.5 rounded-xl border border-gray-200">
                      <div className="flex justify-between items-start mb-1">
                        <span className="font-mono font-bold text-purple-700 text-xs">{g.course_code}</span>
                        {g.gap > 0 ? (
                          <span className="bg-amber-100 text-amber-800 text-[10px] font-bold px-2 py-0.5 rounded-full">
                            -{g.gap} pts gap
                          </span>
                        ) : (
                          <span className="bg-emerald-100 text-emerald-700 text-[10px] font-bold px-2 py-0.5 rounded-full">
                            Benchmark Cleared
                          </span>
                        )}
                      </div>
                      <div className="text-xs font-bold text-gray-900 mb-2 truncate" title={g.course_name}>{g.course_name}</div>
                      <div className="flex justify-between text-[11px] text-gray-500">
                        <span>Your Score: <b className="text-gray-900">{g.student_score}</b></span>
                        <span>Target: <b className="text-gray-700">{g.benchmark_score}</b></span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Recommended Certifications */}
              <div>
                <h4 className="text-xs font-bold text-gray-700 uppercase tracking-wider mb-3 flex items-center gap-1.5">
                  <Award size={14} className="text-purple-600" /> Recommended Online Certification Roadmaps
                </h4>
                <div className="space-y-3">
                  {currentPathway.recommended_certifications?.map((cert, idx) => (
                    <div key={idx} className="bg-white p-4 rounded-2xl border border-gray-200 shadow-sm hover:border-purple-300 transition-all flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                      <div className="flex items-start gap-3">
                        <div className={`w-12 h-12 rounded-xl flex items-center justify-center font-bold text-xs shrink-0 ${
                          cert.platform === 'NPTEL' ? 'bg-blue-100 text-blue-800' :
                          cert.platform === 'Coursera' ? 'bg-indigo-100 text-indigo-800' :
                          'bg-amber-100 text-amber-800'
                        }`}>
                          {cert.platform}
                        </div>
                        <div>
                          <div className="flex items-center gap-2 flex-wrap mb-0.5">
                            <span className="font-bold text-gray-900 text-xs">{cert.title}</span>
                            <span className="text-[10px] bg-purple-50 text-purple-700 font-bold px-2 py-0.5 rounded-full border border-purple-100">
                              +{cert.boost_percentage}% Match Boost
                            </span>
                          </div>
                          <div className="text-[11px] text-gray-500 mb-1">Offered by: <b>{cert.offered_by}</b> • Duration: {cert.duration}</div>
                          <div className="text-[11px] text-gray-700">Target Competency: <span className="font-semibold text-gray-900">{cert.target_skill}</span></div>
                        </div>
                      </div>
                      <a 
                        href={cert.url} 
                        target="_blank" 
                        rel="noreferrer"
                        className="bg-purple-600 hover:bg-purple-700 text-white px-3.5 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 shrink-0 transition-colors shadow-sm"
                      >
                        Enroll / Syllabus <ExternalLink size={12} />
                      </a>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

// ==================== RESUME PARSER & PLACEMENT READINESS SCORE MODAL ====================
const ResumeAnalyzerModal = ({ isOpen, onClose, onAnalyze, onQuickAnalyze, result, loading }) => {
  const [selectedFile, setSelectedFile] = useState(null);
  const [pastedText, setPastedText] = useState('');

  if (!isOpen) return null;

  const handleFormSubmit = (e) => {
    e.preventDefault();
    onAnalyze(selectedFile, pastedText);
  };

  return (
    <div className="fixed inset-0 bg-gray-900/50 backdrop-blur-sm flex items-center justify-center z-50 p-4 animate-in fade-in duration-200">
      <div className="bg-white rounded-[32px] w-full max-w-4xl max-h-[88vh] flex flex-col shadow-2xl overflow-hidden border border-gray-100">
        {/* Header */}
        <div className="p-6 border-b border-gray-100 flex justify-between items-center bg-[#F9F9FA]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-purple-100 text-purple-700 rounded-2xl flex items-center justify-center font-bold shrink-0">
              <FileCheck size={22} />
            </div>
            <div>
              <h3 className="text-lg font-bold text-gray-900 flex items-center gap-2 flex-wrap">
                Resume Parser & Campus Placement Readiness Score
                <span className="text-[10px] bg-purple-100 text-purple-800 px-2.5 py-0.5 rounded-full font-bold">NLP + Transcript Alignment</span>
              </h3>
              <p className="text-xs text-gray-500">Extracts technical skills, projects, and cross-references with academic records for tier-1 hiring evaluation</p>
            </div>
          </div>
          <button onClick={onClose} className="w-8 h-8 flex items-center justify-center bg-white border border-gray-200 text-gray-500 rounded-full hover:bg-gray-100">
            <X size={16} />
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Upload / Input Section */}
          <div className="bg-[#F9F9FA] rounded-2xl p-5 border border-gray-200">
            <form onSubmit={handleFormSubmit} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* PDF File Picker */}
                <div className="border-2 border-dashed border-gray-300 rounded-xl p-4 text-center hover:border-purple-500 transition-colors bg-white flex flex-col items-center justify-center">
                  <Upload size={24} className="text-purple-600 mb-2" />
                  <label className="text-xs font-bold text-gray-700 mb-1 cursor-pointer">
                    Upload Student PDF Resume
                    <input 
                      type="file" 
                      accept=".pdf"
                      onChange={e => setSelectedFile(e.target.files[0])}
                      className="hidden" 
                    />
                  </label>
                  <p className="text-[11px] text-gray-400">
                    {selectedFile ? `Selected: ${selectedFile.name}` : 'Click to select .pdf document'}
                  </p>
                </div>

                {/* Paste Text Alternative */}
                <div>
                  <textarea
                    rows={3}
                    placeholder="Or paste resume summary / key technical skills & projects..."
                    value={pastedText}
                    onChange={e => setPastedText(e.target.value)}
                    className="w-full h-full bg-white border border-gray-200 rounded-xl p-3 text-xs focus:ring-2 focus:ring-purple-600 outline-none resize-none"
                  ></textarea>
                </div>
              </div>

              <div className="flex flex-wrap gap-3 items-center justify-between pt-1">
                <button
                  type="button"
                  onClick={onQuickAnalyze}
                  className="text-xs text-purple-700 hover:text-purple-800 font-bold underline cursor-pointer"
                >
                  ⚡ One-Click Auto-Analysis (From Active Academic Profile)
                </button>

                <button
                  type="submit"
                  disabled={loading}
                  className="bg-purple-600 hover:bg-purple-700 text-white px-5 py-2 rounded-xl text-xs font-bold shadow-md transition-colors flex items-center gap-2 disabled:opacity-50"
                >
                  {loading ? (
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                  ) : (
                    <>
                      <FileUp size={14} /> Parse Resume & Compute Score
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>

          {/* Results Display */}
          {result && (
            <div className="space-y-6 animate-in fade-in duration-300">
              {/* Score Showcase Card */}
              <div className="bg-gradient-to-r from-purple-700 to-indigo-800 rounded-2xl p-6 text-white shadow-lg flex flex-col md:flex-row justify-between items-center gap-6">
                <div>
                  <span className="text-xs uppercase font-bold text-purple-200 tracking-wider">Holistic Evaluation</span>
                  <h4 className="text-xl font-bold mt-1">Placement Readiness Score</h4>
                  <div className="mt-2 inline-block bg-white/20 backdrop-blur-md px-3 py-1 rounded-full text-xs font-bold text-white border border-white/20">
                    {result.readiness_tier}
                  </div>
                </div>

                <div className="flex items-center gap-5">
                  <div className="w-24 h-24 rounded-full bg-white/10 border-4 border-emerald-400 flex flex-col items-center justify-center shrink-0 shadow-inner">
                    <span className="text-3xl font-black text-white">{result.placement_readiness_score}</span>
                    <span className="text-[10px] text-emerald-200 font-bold uppercase">/ 100</span>
                  </div>
                </div>
              </div>

              {/* 4 Multi-Factor Scoring Breakdown */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="bg-[#F9F9FA] p-3.5 rounded-xl border border-gray-100">
                  <div className="text-[10px] text-gray-400 font-bold uppercase">Academic Standing (30%)</div>
                  <div className="text-base font-bold text-gray-900 mt-1">{result.academic_score} / 30</div>
                  <div className="text-[10px] text-gray-500">CGPA: {result.academic_alignment?.cgpa}</div>
                </div>
                <div className="bg-[#F9F9FA] p-3.5 rounded-xl border border-gray-100">
                  <div className="text-[10px] text-gray-400 font-bold uppercase">Technical Depth (30%)</div>
                  <div className="text-base font-bold text-gray-900 mt-1">{result.technical_skills_score} / 30</div>
                  <div className="text-[10px] text-gray-500">{result.matched_skills?.length || 0} verified skills</div>
                </div>
                <div className="bg-[#F9F9FA] p-3.5 rounded-xl border border-gray-100">
                  <div className="text-[10px] text-gray-400 font-bold uppercase">Projects & Portfolio (20%)</div>
                  <div className="text-base font-bold text-gray-900 mt-1">{result.project_score} / 20</div>
                  <div className="text-[10px] text-gray-500">{result.detected_projects?.length || 0} detected projects</div>
                </div>
                <div className="bg-[#F9F9FA] p-3.5 rounded-xl border border-gray-100">
                  <div className="text-[10px] text-gray-400 font-bold uppercase">CS Foundations (20%)</div>
                  <div className="text-base font-bold text-gray-900 mt-1">{result.foundations_score} / 20</div>
                  <div className="text-[10px] text-gray-500">DSA & DBMS aligned</div>
                </div>
              </div>

              {/* Matched Skills & Missing High-Demand Skills */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-white p-4 rounded-2xl border border-gray-200">
                  <h4 className="text-xs font-bold text-gray-700 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                    <CheckCircle2 size={14} className="text-emerald-500" /> Extracted Verified Skills
                  </h4>
                  <div className="flex flex-wrap gap-1.5">
                    {result.matched_skills?.map((s, i) => (
                      <span key={i} className="bg-emerald-50 text-emerald-800 text-[11px] font-bold px-2.5 py-1 rounded-lg border border-emerald-100">
                        {s}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="bg-white p-4 rounded-2xl border border-gray-200">
                  <h4 className="text-xs font-bold text-gray-700 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                    <Target size={14} className="text-amber-500" /> Missing Tier-1 Market Competencies
                  </h4>
                  <div className="flex flex-wrap gap-1.5">
                    {result.missing_high_demand_skills?.map((s, i) => (
                      <span key={i} className="bg-amber-50 text-amber-800 text-[11px] font-bold px-2.5 py-1 rounded-lg border border-amber-100">
                        + {s}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              {/* Strengths & Actionable Recommendations */}
              <div className="bg-gray-50 p-4 rounded-2xl border border-gray-200 space-y-3">
                <div>
                  <h5 className="text-xs font-bold text-gray-800 mb-1">Key Profile Strengths</h5>
                  <ul className="text-xs text-gray-600 space-y-1 list-disc pl-4">
                    {result.strengths?.map((str, i) => <li key={i}>{str}</li>)}
                  </ul>
                </div>
                <div>
                  <h5 className="text-xs font-bold text-gray-800 mb-1">Actionable Recommendations to Reach 95%+ Readiness</h5>
                  <ul className="text-xs text-gray-600 space-y-1 list-disc pl-4">
                    {result.actionable_recommendations?.map((rec, i) => <li key={i}>{rec}</li>)}
                  </ul>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

const StudentDashboard = () => {
  const [profile, setProfile] = useState(null);
  const [prediction, setPrediction] = useState(null);
  const [pathways, setPathways] = useState([]);
  const [benchmark, setBenchmark] = useState(null);
  const [history, setHistory] = useState([]);
  const [badges, setBadges] = useState([]);
  const [records, setRecords] = useState([]);
  const [simCGPA, setSimCGPA] = useState(null);
  const [studyPlan, setStudyPlan] = useState(null);
  const [loadingPlan, setLoadingPlan] = useState(false);
  const [attVal, setAttVal] = useState(88);
  const [intVal, setIntVal] = useState(26);
  const [fetchError, setFetchError] = useState(null);

  // Modals state
  const [isTranscriptOpen, setIsTranscriptOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isBellOpen, setIsBellOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [selectedBadge, setSelectedBadge] = useState(null);

  // Skill-Gap Bridge & Resume Analyzer states
  const [isSkillGapOpen, setIsSkillGapOpen] = useState(false);
  const [skillGaps, setSkillGaps] = useState([]);
  const [loadingSkillGaps, setLoadingSkillGaps] = useState(false);

  const [isResumeOpen, setIsResumeOpen] = useState(false);
  const [resumeResult, setResumeResult] = useState(null);
  const [analyzingResume, setAnalyzingResume] = useState(false);

  const fetchSkillGaps = async () => {
    setLoadingSkillGaps(true);
    try {
      const res = await axios.get(`${API_URL}/students/skill-gaps`);
      setSkillGaps(res.data || []);
    } catch(err) { console.error(err); }
    setLoadingSkillGaps(false);
  };

  const handleOpenSkillGaps = () => {
    setIsSkillGapOpen(true);
    if (!skillGaps || skillGaps.length === 0) fetchSkillGaps();
  };

  const handleAnalyzeResume = async (file, text) => {
    setAnalyzingResume(true);
    try {
      const formData = new FormData();
      if (file) formData.append('file', file);
      if (text) formData.append('resume_text', text);
      const res = await axios.post(`${API_URL}/students/resume-analyzer`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      setResumeResult(res.data);
    } catch(err) {
      console.error(err);
      alert('Failed to analyze resume. Please check file format.');
    }
    setAnalyzingResume(false);
  };

  const handleQuickResumeAnalyze = async () => {
    setAnalyzingResume(true);
    try {
      const formData = new FormData();
      formData.append('resume_text', `Student Technical Profile for ${profile?.user?.username || 'Student'}: Proficient in Python, C++, Data Structures, Algorithms, SQL, Database Management Systems, React, Web Development, FastAPI, Docker, Git. Projects: EduPredict AI Early Warning System, Cloud Analytics Portal.`);
      const res = await axios.post(`${API_URL}/students/resume-analyzer`, formData);
      setResumeResult(res.data);
    } catch(err) { console.error(err); }
    setAnalyzingResume(false);
  };

  const [notifications, setNotifications] = useState([
    { title: 'Continuous Assessment Updated', message: 'Internal evaluations for Semester 5 recorded.', type: 'info' },
    { title: 'Machine Learning Model Synced', message: 'Predicted CGPA calculated using latest marks.', type: 'success' },
    { title: 'Attendance Telemetry Normal', message: 'Current attendance is in the safe zone (>85%).', type: 'info' }
  ]);

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    try {
      const [p, pr, pw, bm, hs, bd, rc] = await Promise.all([
        axios.get(`${API_URL}/students/profile`),
        axios.get(`${API_URL}/students/prediction`),
        axios.get(`${API_URL}/students/pathways`),
        axios.get(`${API_URL}/students/benchmark`),
        axios.get(`${API_URL}/students/cgpa-history`),
        axios.get(`${API_URL}/students/badges`),
        axios.get(`${API_URL}/students/records`)
      ]);
      setProfile(p.data);
      setPrediction(pr.data);
      setPathways(pw.data || []);
      setBenchmark(bm.data || null);
      setHistory(hs.data || []);
      setBadges(bd.data || []);
      setRecords(rc.data || []);
      if (p.data) {
        setAttVal(Math.round(p.data.attendance_percentage));
      }
    } catch (err) { 
      console.error(err);
      setFetchError('Failed to load dashboard data. Please verify your backend server connection.');
    }
  };

  const generatePlan = async () => {
    setLoadingPlan(true);
    try {
      const res = await axios.get(`${API_URL}/students/study-plan`);
      setStudyPlan(res.data);
    } catch(err) { console.error(err); }
    setLoadingPlan(false);
  };

  const handleSimulate = async (e) => {
    if (e) e.preventDefault();
    try {
      const res = await axios.post(`${API_URL}/students/simulate`, {
        attendance_percentage: parseFloat(attVal),
        internal_marks_avg: parseFloat(intVal)
      });
      setSimCGPA(res.data);
    } catch(err) { console.error(err); }
  };

  const resetSimulator = () => {
    if (profile) {
      setAttVal(Math.round(profile.attendance_percentage));
    }
    const avgInt = records.length ? (records.reduce((a, b) => a + b.internal_marks, 0) / records.length).toFixed(1) : 24;
    setIntVal(Math.round(avgInt));
    setSimCGPA(null);
  };

  if (fetchError) return (
    <div className="min-h-screen bg-[#F5F6FA] flex items-center justify-center p-6">
      <div className="bg-white p-8 rounded-2xl shadow-sm text-center">
        <AlertTriangle className="mx-auto text-red-500 mb-4" size={48} />
        <h2 className="text-xl font-bold text-gray-900 mb-2">Error Loading Dashboard</h2>
        <p className="text-gray-500 mb-6">{fetchError}</p>
        <button onClick={() => window.location.reload()} className="bg-[#9333EA] text-white px-6 py-2.5 rounded-xl font-bold text-xs hover:bg-[#7E22CE]">Retry</button>
      </div>
    </div>
  );

  if (!profile || !prediction) return (
    <div className="min-h-screen bg-[#F5F6FA] flex items-center justify-center">
      <div className="w-10 h-10 border-4 border-[#9333EA] border-t-transparent rounded-full animate-spin"></div>
    </div>
  );

  let expl = { positive_factors: [], negative_factors: [] };
  try {
    if (prediction.explanation_json) {
      expl = JSON.parse(prediction.explanation_json);
    }
  } catch(e) { console.error("JSON Parse error", e); }
  
  const posFactors = Array.isArray(expl.positive_factors) ? expl.positive_factors : [];
  const negFactors = Array.isArray(expl.negative_factors) ? expl.negative_factors : [];
  const riskLevelText = prediction.risk_level || 'LOW RISK';

  return (
    <div className="h-screen bg-[#F5F6FA] p-4 font-sans flex">
      <ChatWidget />
      
      {/* Modals & Drawers */}
      <TranscriptModal 
        isOpen={isTranscriptOpen} 
        onClose={() => setIsTranscriptOpen(false)} 
        records={records} 
        studentName={profile.user?.username} 
      />
      <SearchModal 
        isOpen={isSearchOpen} 
        onClose={() => setIsSearchOpen(false)} 
        records={records} 
        onSelectSubject={() => setIsTranscriptOpen(true)}
      />
      <NotificationDrawer 
        isOpen={isBellOpen} 
        onClose={() => setIsBellOpen(false)} 
        notifications={notifications} 
        onClear={() => setNotifications([])} 
      />
      <SettingsModal 
        isOpen={isSettingsOpen} 
        onClose={() => setIsSettingsOpen(false)} 
        user={profile.user} 
      />
      <BadgeModal 
        badge={selectedBadge} 
        onClose={() => setSelectedBadge(null)} 
      />
      <SkillGapModal 
        isOpen={isSkillGapOpen} 
        onClose={() => setIsSkillGapOpen(false)} 
        skillGaps={skillGaps} 
        loading={loadingSkillGaps} 
      />
      <ResumeAnalyzerModal 
        isOpen={isResumeOpen} 
        onClose={() => setIsResumeOpen(false)} 
        onAnalyze={handleAnalyzeResume} 
        onQuickAnalyze={handleQuickResumeAnalyze} 
        result={resumeResult} 
        loading={analyzingResume} 
      />

      <div className="bg-white rounded-[32px] w-full h-full flex overflow-hidden shadow-sm">
        <Sidebar 
          onOpenTranscript={() => setIsTranscriptOpen(true)} 
          onOpenSettings={() => setIsSettingsOpen(true)} 
        />
        
        <div className="flex-1 min-w-0 overflow-y-auto p-8 lg:p-10">
          <TopHeader 
            title="My Academic Overview" 
            subtitle={`Welcome back, ${profile.user?.full_name || profile.user?.username || 'Student'} • Reg: ${profile.registration_no || 'N/A'} • ${profile.department} (Sem ${profile.current_semester} • ${profile.cohort || 'D1P2512'})`} 
            badgeText={`${records.length} Courses Tracked`}
            onBadgeClick={() => setIsTranscriptOpen(true)}
            onSearchClick={() => setIsSearchOpen(true)}
            onBellClick={() => setIsBellOpen(!isBellOpen)}
            unreadCount={notifications.length}
          />

          {/* Explicit Advisory Notice (Section 3.3 Non-functional Considerations) */}
          <div className="mb-5 bg-amber-50/80 border border-amber-200/80 rounded-2xl px-4 py-2.5 flex items-center gap-2.5 text-[11px] text-amber-900">
            <Info size={15} className="text-amber-600 shrink-0" />
            <span>
              <b>Advisory Decision-Support Notice:</b> {prediction.advisory_note || 'All CGPA estimates, risk categories, What-If scenarios and study plans are advisory suggestions and do not replace official university grading or faculty judgement.'}
            </span>
          </div>

          {/* AI Career & Placement Action Bar */}
          <div className="flex items-center gap-3 mb-6 overflow-x-auto pb-1">
            <button 
              onClick={handleOpenSkillGaps}
              className="bg-gradient-to-r from-emerald-600 to-teal-700 hover:from-emerald-700 hover:to-teal-800 text-white font-bold text-xs px-4 py-2.5 rounded-2xl shadow-sm hover:shadow-md transition-all flex items-center gap-2 whitespace-nowrap active:scale-95 cursor-pointer"
            >
              <Compass size={16} /> Curriculum Skill-Gap Bridge (NPTEL / Coursera / Udemy)
            </button>

            <button 
              onClick={() => {
                setIsResumeOpen(true);
                if (!resumeResult) handleQuickResumeAnalyze();
              }}
              className="bg-gradient-to-r from-purple-600 to-indigo-700 hover:from-purple-700 hover:to-indigo-800 text-white font-bold text-xs px-4 py-2.5 rounded-2xl shadow-sm hover:shadow-md transition-all flex items-center gap-2 whitespace-nowrap active:scale-95 cursor-pointer"
            >
              <FileCheck size={16} /> Resume Parser & Placement Readiness Score
            </button>
          </div>
          
          <div className="flex flex-col xl:flex-row gap-8">
            <div className="flex-1 min-w-0 space-y-8">
              
              {/* Stat Cards */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div 
                  onClick={() => setIsTranscriptOpen(true)}
                  className="bg-[#E6F7F4] hover:bg-[#DCF3EF] rounded-[28px] p-6 flex flex-col items-center justify-center relative shadow-sm cursor-pointer transition-colors"
                  title="Click to view grade sheet"
                >
                  <span className="absolute top-4 right-4 text-xs font-bold text-[#4B8C80]">#CGPA</span>
                  <div className="text-gray-800 font-bold mb-2 text-xs">Current CGPA</div>
                  <CircularProgress value={profile.cgpa || 0} max={10} color="#10B981" bgColor="#D1FAE5" />
                </div>
                
                <div className="bg-[#F3E8FF] rounded-[28px] p-6 flex flex-col items-center justify-center relative shadow-sm">
                  <span className="absolute top-4 right-4 text-xs font-bold text-[#8952B8]">#AI-ML</span>
                  <div className="text-gray-800 font-bold mb-2 text-xs">Predicted CGPA</div>
                  <CircularProgress value={prediction.predicted_cgpa || 0} max={10} color="#9333EA" bgColor="#E9D5FF" />
                </div>
                
                <div className="bg-[#FEF3C7] rounded-[28px] p-6 flex flex-col items-center justify-center relative shadow-sm">
                  <span className="absolute top-4 right-4 text-xs font-bold text-[#A8822B]">#ATTENDANCE</span>
                  <div className="text-gray-800 font-bold mb-2 text-xs">Attendance</div>
                  <CircularProgress value={profile.attendance_percentage || 0} max={100} color="#F59E0B" bgColor="#FDE68A" />
                </div>
                
                <div className="bg-[#FDF2F2] rounded-[28px] p-6 flex flex-col items-center justify-center relative shadow-sm">
                  <span className="absolute top-4 right-4 text-xs font-bold text-[#B06767]">#RISK</span>
                  <div className="text-gray-800 font-bold mb-2 text-xs">Risk Profile</div>
                  <div className={`text-center font-bold px-4 py-1.5 rounded-full text-xs shadow-sm ${
                    riskLevelText.includes('HIGH') ? 'bg-[#FEE2E2] text-[#E11D48]' :
                    riskLevelText.includes('MEDIUM') ? 'bg-[#FEF3C7] text-[#D97706]' :
                    'bg-[#D1FAE5] text-[#10B981]'
                  }`}>
                    {riskLevelText}
                  </div>
                  <div className="text-[10px] text-gray-500 font-semibold mt-2">
                    UCI Dropout Risk: <span className="text-gray-800 font-bold">{prediction.dropout_probability ?? 0}%</span>
                  </div>
                </div>
              </div>

              {/* Charts Row */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white rounded-[32px] p-7 border border-gray-100 shadow-sm flex flex-col">
                  <div className="flex justify-between items-center mb-5">
                    <div>
                      <h3 className="font-bold text-gray-900 text-base flex items-center">
                        <TrendingUp className="text-[#3B82F6] mr-2" size={18}/> 
                        Historical CGPA Trajectory
                      </h3>
                      <p className="text-[11px] text-gray-400 mt-0.5">Real semester-by-semester progression</p>
                    </div>
                    <button 
                      onClick={() => setIsTranscriptOpen(true)}
                      className="text-xs text-blue-600 hover:text-blue-700 font-bold hover:underline"
                    >
                      View Details
                    </button>
                  </div>
                  <div className="flex-1 min-h-[180px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={history} margin={{ top: 5, right: 20, bottom: 5, left: -20 }}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" />
                        <XAxis dataKey="semester" tickFormatter={(val) => `Sem ${val}`} axisLine={false} tickLine={false} tick={{fontSize: 11, fill: '#9CA3AF'}} />
                        <YAxis domain={[4, 10]} axisLine={false} tickLine={false} tick={{fontSize: 11, fill: '#9CA3AF'}} />
                        <RechartsTooltip contentStyle={{borderRadius: '12px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)'}} />
                        <Line type="monotone" dataKey="cgpa" stroke="#3B82F6" strokeWidth={4} dot={{r: 4, fill: '#3B82F6', strokeWidth: 2, stroke: '#fff'}} activeDot={{r: 6}} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="bg-white rounded-[32px] p-7 border border-gray-100 shadow-sm flex flex-col">
                  <div className="flex justify-between items-center mb-3">
                    <div>
                      <h3 className="font-bold text-gray-900 text-base flex items-center">
                        <Activity className="text-[#9333EA] mr-2" size={18}/> 
                        Anonymous Cohort Benchmarking
                      </h3>
                      <p className="text-[11px] text-gray-400 mt-0.5">
                        Cohort Mean CGPA: <b className="text-gray-700">{benchmark?.cohort_mean_cgpa ?? '—'}</b> • Mean Att: <b className="text-gray-700">{benchmark?.cohort_mean_attendance ?? '—'}%</b>
                      </p>
                    </div>
                    <span className="text-[11px] bg-[#F3E8FF] text-[#9333EA] font-bold px-2.5 py-1 rounded-full">
                      {benchmark?.total_cohort_size || 0} Peers
                    </span>
                  </div>
                  <div className="flex-1 min-h-[145px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <ScatterChart margin={{ top: 5, right: 20, bottom: 5, left: -20 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#F3F4F6" />
                        <XAxis type="number" dataKey="attendance" name="Attendance" unit="%" domain={[45, 100]} axisLine={false} tickLine={false} tick={{fontSize: 11, fill: '#9CA3AF'}} />
                        <YAxis type="number" dataKey="cgpa" name="CGPA" domain={[4, 10]} axisLine={false} tickLine={false} tick={{fontSize: 11, fill: '#9CA3AF'}} />
                        <RechartsTooltip cursor={{ strokeDasharray: '3 3' }} contentStyle={{borderRadius: '12px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)'}} />
                        <Scatter name="Anonymous Peers" data={(benchmark?.anonymous_points || []).filter(b => !b.is_current_user)} fill="#CBD5E1" />
                        <Scatter name="You" data={(benchmark?.anonymous_points || []).filter(b => b.is_current_user)} fill="#9333EA" shape="circle" />
                      </ScatterChart>
                    </ResponsiveContainer>
                  </div>
                  {/* Aggregate Bands with k>=3 small-group suppression (Section 3.3 Anonymity & T06) */}
                  <div className="mt-3 pt-3 border-t border-gray-100">
                    <div className="flex justify-between items-center text-[10px] text-gray-500 font-bold mb-1.5">
                      <span>Aggregate Cohort Bands (k ≥ {benchmark?.min_group_size_policy || 3} privacy rule)</span>
                      {benchmark?.suppressed_groups_count > 0 && (
                        <span className="text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full">
                          {benchmark.suppressed_groups_count} small group(s) suppressed
                        </span>
                      )}
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                      {(benchmark?.bands || []).map((b, i) => (
                        <div key={i} className={`px-2 py-1 rounded-lg text-[10px] border ${b.suppressed ? 'bg-gray-50 border-dashed border-gray-200 text-gray-400' : 'bg-[#F9F9FA] border-gray-100 text-gray-700'}`}>
                          <div className="font-bold truncate">{b.band.split(' ')[0]}</div>
                          <div>{b.suppressed ? 'Suppressed (<3)' : `${b.student_count} peers • ${b.avg_cgpa}`}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Interactive Row: Goal Simulator & Generative AI Study Planner */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-[#F9F9FA] rounded-[32px] p-7 border border-gray-100 shadow-sm flex flex-col justify-between">
                  <div>
                    <div className="flex justify-between items-center mb-4">
                      <h3 className="font-bold text-gray-800 text-sm flex items-center">
                        <Cpu size={16} className="mr-2 text-[#9333EA]"/> ML What-If Simulator
                      </h3>
                      <button 
                        onClick={resetSimulator}
                        title="Reset to current real values"
                        className="text-[11px] text-gray-400 hover:text-purple-600 flex items-center gap-1 font-medium transition-colors"
                      >
                        <RotateCcw size={12}/> Reset
                      </button>
                    </div>
                    <form onSubmit={handleSimulate} className="space-y-3.5">
                      <div>
                        <div className="flex justify-between text-xs font-bold text-gray-500 mb-1.5">
                          <span>Target Attendance</span>
                          <span className="text-[#9333EA] font-mono">{attVal}%</span>
                        </div>
                        <input type="range" min="50" max="100" value={attVal} onChange={e=>setAttVal(e.target.value)}
                          className="w-full h-1.5 bg-gray-200 rounded-lg appearance-none accent-[#9333EA] cursor-pointer" />
                      </div>
                      <div>
                        <div className="flex justify-between text-xs font-bold text-gray-500 mb-1.5">
                          <span>Expected Internal Marks (out of 30)</span>
                          <span className="text-[#9333EA] font-mono">{intVal} / 30</span>
                        </div>
                        <input type="range" min="10" max="30" value={intVal} onChange={e=>setIntVal(e.target.value)}
                          className="w-full h-1.5 bg-gray-200 rounded-lg appearance-none accent-[#9333EA] cursor-pointer" />
                      </div>
                      <button type="submit" className="w-full bg-[#9333EA] text-white py-2.5 rounded-xl font-bold text-xs mt-1 hover:bg-[#7E22CE] shadow-sm transition-colors">
                        Simulate Projected Outcome
                      </button>
                    </form>
                  </div>

                  {simCGPA && (
                    <div className="mt-4 p-3.5 bg-white rounded-xl shadow-sm border border-purple-100 space-y-2.5 animate-in fade-in duration-300">
                      <div className="grid grid-cols-2 gap-3 text-center">
                        <div className="bg-gray-50 p-2 rounded-lg border border-gray-100">
                          <div className="text-[10px] font-bold text-gray-400 uppercase">Current Baseline</div>
                          <div className="text-lg font-bold text-gray-800">{simCGPA.current_predicted_cgpa ?? prediction.predicted_cgpa}</div>
                          <div className="text-[10px] font-semibold text-gray-500">{simCGPA.current_risk_level || riskLevelText}</div>
                        </div>
                        <div className="bg-purple-50 p-2 rounded-lg border border-purple-100">
                          <div className="text-[10px] font-bold text-purple-600 uppercase">Hypothetical Scenario</div>
                          <div className="text-lg font-bold text-[#9333EA]">{simCGPA.new_predicted_cgpa}</div>
                          <div className="text-[10px] font-bold text-purple-700">{simCGPA.new_risk_level}</div>
                        </div>
                      </div>
                      <div className="text-[10px] text-amber-800 bg-amber-50 border border-amber-100 rounded-lg px-2.5 py-1.5 font-medium text-center">
                        {simCGPA.hypothetical_note || 'Hypothetical scenario only — stored official academic record is not modified.'}
                      </div>
                    </div>
                  )}
                </div>

                <div className="bg-white border border-gray-100 rounded-[32px] p-7 shadow-sm flex flex-col justify-between">
                  <div>
                    <div className="flex justify-between items-center mb-4">
                      <div>
                        <h3 className="font-bold text-gray-900 text-base flex items-center">
                          <BookOpen className="text-[#10B981] mr-2" size={18}/> AI Study Planner
                        </h3>
                        <p className="text-[11px] text-gray-400 mt-0.5">Automated schedules targeting your weakest modules</p>
                      </div>
                      <button 
                        onClick={generatePlan} 
                        disabled={loadingPlan} 
                        className="bg-[#10B981] text-white px-3.5 py-2 rounded-xl font-bold text-xs hover:bg-[#059669] shadow-sm transition-colors flex items-center disabled:opacity-70"
                      >
                        {loadingPlan ? <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin mr-1.5"></div> : <Cpu size={13} className="mr-1.5"/>}
                        {studyPlan ? 'Regenerate' : 'Generate'}
                      </button>
                    </div>
                    
                    {studyPlan ? (
                      <div className="animate-in fade-in slide-in-from-bottom-2 duration-300">
                        {studyPlan.advisory_note && (
                          <div className="text-[10px] text-emerald-800 bg-emerald-50 border border-emerald-100 rounded-lg px-2.5 py-1 mb-2.5 font-medium">
                            {studyPlan.advisory_note}
                          </div>
                        )}
                        <div className="flex flex-wrap gap-1.5 mb-3">
                          {(studyPlan.focus_areas || []).map((area, idx) => (
                            <span key={idx} className="bg-[#F3E8FF] text-[#9333EA] px-2.5 py-0.5 rounded-full text-[10px] font-bold">Target: {area}</span>
                          ))}
                        </div>
                        <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                          {(studyPlan.schedule || []).map((day, i) => (
                            <div key={i} className="flex items-center p-2.5 bg-[#F9F9FA] rounded-xl border border-gray-100">
                              <div className="w-20 font-bold text-gray-900 text-xs">{day.day}</div>
                              <div className="flex-1 pr-2">
                                <div className="font-bold text-gray-800 text-[11px]">{day.topic}</div>
                                <div className="text-[10px] text-gray-400">{day.resource}</div>
                              </div>
                              <div className="bg-white px-2 py-0.5 rounded-md text-[11px] font-bold text-[#10B981] border border-[#D1FAE5] shrink-0">
                                {day.hours}h
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    ) : (
                      <div className="py-7 flex flex-col items-center justify-center text-gray-400 bg-[#F9F9FA] rounded-2xl border border-dashed border-gray-200">
                        <BookOpen size={32} className="mb-2 opacity-40"/>
                        <p className="text-xs font-medium text-gray-600">No active study schedule.</p>
                        <p className="text-[10px] text-gray-400 mt-0.5">Click 'Generate' to synthesize custom focus plans.</p>
                      </div>
                    )}
                  </div>
                </div>
              </div>

            </div>

            {/* Right Column: Badges, Pathways, AI Insights */}
            <div className="w-full xl:w-[380px] shrink-0 space-y-6">
              
              {/* Achievement Badges */}
              <div className="bg-white rounded-[32px] p-6 border border-gray-100 shadow-sm">
                <div className="flex justify-between items-center mb-4">
                  <h3 className="font-bold text-gray-900 text-sm flex items-center">
                    <Award className="text-[#F59E0B] mr-2" size={17}/> Dynamic Badges
                  </h3>
                  <span className="text-[10px] text-gray-400 font-bold">
                    {badges.filter(b => b.unlocked).length} / {badges.length} Unlocked
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  {badges.map(b => (
                    <button 
                      key={b.id} 
                      onClick={() => setSelectedBadge(b)}
                      className={`p-3 rounded-2xl flex flex-col items-center text-center border transition-all text-left hover:scale-102 ${
                        b.unlocked ? 'bg-[#FEF3C7]/70 border-[#FDE68A] hover:bg-[#FEF3C7]' : 'bg-gray-50 border-gray-100 grayscale opacity-45 hover:opacity-75'
                      }`}
                      title="Click to view badge criteria"
                    >
                      <div className="text-2xl mb-1">{b.icon}</div>
                      <div className={`text-[11px] font-bold leading-tight ${b.unlocked ? 'text-[#D97706]' : 'text-gray-500'}`}>{b.name}</div>
                      <div className="text-[9px] text-gray-400 mt-1 line-clamp-1">{b.description}</div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Career Pathways */}
              <div className="bg-[#F4F8E6] rounded-[32px] p-6 border border-[#E2EBC8]">
                <div className="flex justify-between items-center mb-3">
                  <h3 className="font-bold text-gray-900 text-sm flex items-center">
                    <Briefcase className="text-[#65A30D] mr-2" size={17} />
                    Career Pathways
                  </h3>
                  <span className="text-[10px] text-[#4D7C0F] font-bold">AI Match</span>
                </div>
                <div className="space-y-3.5">
                  {pathways.slice(0, 3).map((p, i) => (
                    <div key={i} className="bg-white/90 backdrop-blur-sm p-3.5 rounded-2xl border border-white">
                      <div className="flex justify-between items-start mb-1">
                        <div className="font-bold text-gray-900 text-xs">{p.pathway_name}</div>
                        <div className="text-[9px] font-bold text-green-700 bg-green-100 px-2 py-0.5 rounded-full">{p.suitability_score}% Match</div>
                      </div>
                      <div className="text-[10px] text-gray-600 mb-2 leading-tight">{p.reasoning}</div>
                      
                      {(p.open_roles || p.avg_salary) && (
                        <div className="flex flex-wrap gap-1.5 mb-2">
                          {p.open_roles && <span className="bg-[#D1FAE5] text-[#059669] text-[9px] px-2 py-0.5 rounded-md font-bold">{p.open_roles}</span>}
                          {p.avg_salary && <span className="bg-[#E0E7FF] text-[#4338CA] text-[9px] px-2 py-0.5 rounded-md font-bold">{p.avg_salary}</span>}
                        </div>
                      )}

                      <div className="w-full bg-gray-200 h-1.5 rounded-full overflow-hidden">
                        <div className="bg-gradient-to-r from-emerald-500 to-green-600 h-full rounded-full" style={{width: `${p.suitability_score}%`}}></div>
                      </div>
                    </div>
                  ))}
                  {pathways.length === 0 && <p className="text-xs text-gray-500">No pathways calculated yet.</p>}
                  
                  <button 
                    onClick={handleOpenSkillGaps}
                    className="w-full mt-2 bg-white border border-[#C6DC92] text-[#4D7C0F] hover:bg-[#F0F6DC] text-xs font-bold py-2 rounded-xl transition-all flex items-center justify-center gap-1.5 shadow-2xs active:scale-98 cursor-pointer"
                  >
                    <Compass size={13} /> Bridge Course Gaps with Online Certifications →
                  </button>
                  <p className="text-[10px] text-[#5C7A1F] text-center pt-1">
                    Exploratory pathway suggestions — review with faculty advisor.
                  </p>
                </div>
              </div>
              
              {/* Explainability Factors */}
              <div className="bg-white rounded-[32px] p-6 border border-gray-100 shadow-sm overflow-hidden relative">
                <h3 className="font-bold text-gray-900 text-sm mb-3 flex items-center">
                  <Cpu className="text-[#9333EA] mr-2" size={17}/> ML Risk Factor Explanations
                </h3>
                <div className="space-y-2.5 relative z-10">
                  {negFactors.map((f, i) => (
                    <div key={`n-${i}`} className="bg-[#FEE2E2] p-2.5 rounded-xl flex items-start gap-2 border border-[#FCA5A5]/30">
                      <div className="text-[#EF4444] mt-0.5 shrink-0"><AlertTriangle size={14} /></div>
                      <div className="text-[11px] text-gray-800 font-medium leading-relaxed">{f}</div>
                    </div>
                  ))}
                  {posFactors.map((f, i) => (
                    <div key={`p-${i}`} className="bg-[#D1FAE5] p-2.5 rounded-xl flex items-start gap-2 border border-[#6EE7B7]/30">
                      <div className="text-[#10B981] mt-0.5 shrink-0"><TrendingUp size={14} /></div>
                      <div className="text-[11px] text-gray-800 font-medium leading-relaxed">{f}</div>
                    </div>
                  ))}
                  {negFactors.length === 0 && posFactors.length === 0 && <p className="text-xs text-gray-500">No telemetry factors flagged.</p>}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

const FacultyDashboard = () => {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('students'); // 'students' | 'gradebook' | 'analytics' | 'curriculum' | 'counseling'
  const [students, setStudents] = useState([]);
  const [summary, setSummary] = useState(null);
  const [fetchError, setFetchError] = useState(null);
  const [filterRisk, setFilterRisk] = useState('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  
  // Student full record inspection modal
  const [inspectStudent, setInspectStudent] = useState(null);
  const [inspectRecords, setInspectRecords] = useState([]);
  const [loadingRecords, setLoadingRecords] = useState(false);

  // Student CRUD states
  const [isAddStudentOpen, setIsAddStudentOpen] = useState(false);
  const [newStudent, setNewStudent] = useState({
    username: '',
    email: '',
    password: 'student123',
    department: 'Computer Science',
    current_semester: 6,
    cgpa: 7.5,
    attendance_percentage: 85.0
  });
  const [addingStudentLoading, setAddingStudentLoading] = useState(false);
  
  const [editingStudent, setEditingStudent] = useState(null);
  const [editingStudentLoading, setEditingStudentLoading] = useState(false);

  const [deletingStudent, setDeletingStudent] = useState(null);
  const [deletingLoading, setDeletingLoading] = useState(false);

  // Gradebook Editor state
  const [selectedGradebookStudent, setSelectedGradebookStudent] = useState(null);
  const [gradebookRecords, setGradebookRecords] = useState([]);
  const [loadingGradebook, setLoadingGradebook] = useState(false);
  const [editedGrades, setEditedGrades] = useState({});
  const [savingRecordId, setSavingRecordId] = useState(null);
  const [mlUpdateNotice, setMlUpdateNotice] = useState(null);

  // Curriculum / Subjects state
  const [subjects, setSubjects] = useState([]);
  const [loadingSubjects, setLoadingSubjects] = useState(false);
  const [isAddSubjectOpen, setIsAddSubjectOpen] = useState(false);
  const [newSubject, setNewSubject] = useState({
    name: '',
    code: '',
    credits: 4,
    semester: 6,
    category: 'Core Computer Science'
  });
  const [addingSubjectLoading, setAddingSubjectLoading] = useState(false);

  // Master Counseling Audit state
  const [allInterventions, setAllInterventions] = useState([]);
  const [loadingAllInterventions, setLoadingAllInterventions] = useState(false);
  const [counselingSearch, setCounselingSearch] = useState('');

  // Single Student Counseling Modal
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [interventions, setInterventions] = useState([]);
  const [notes, setNotes] = useState('');
  const [interventionStatus, setInterventionStatus] = useState('Open');
  const [loadingInt, setLoadingInt] = useState(false);

  // Risk Policy Threshold Editor state (Section 4.3)
  const [riskPolicy, setRiskPolicy] = useState(null);
  const [savingPolicy, setSavingPolicy] = useState(false);

  // Settings & Notifications
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isBellOpen, setIsBellOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState(null);
  const [notifications, setNotifications] = useState([
    { title: 'Cohort Telemetry Synced', message: 'All student profiles synchronized with academic database.', type: 'info' },
    { title: 'Early Warning Matrix Live', message: 'AI early warning engine monitoring student risk indicators.', type: 'warning' }
  ]);

  const { user } = useContext(AuthContext);

  useEffect(() => {
    fetchFacultyData();
    fetchRiskPolicy();
  }, []);

  const fetchRiskPolicy = async () => {
    try {
      const res = await axios.get(`${API_URL}/ml/risk-policy`);
      setRiskPolicy(res.data?.policy || null);
    } catch (err) { console.error(err); }
  };

  const handleSaveRiskPolicy = async (e) => {
    e.preventDefault();
    if (!riskPolicy) return;
    setSavingPolicy(true);
    try {
      const res = await axios.put(`${API_URL}/ml/risk-policy`, riskPolicy);
      setRiskPolicy(res.data.policy);
      await fetchFacultyData();
      showToast(res.data.message);
    } catch (err) {
      alert(err.response?.data?.detail || 'Failed to update risk policy');
    }
    setSavingPolicy(false);
  };

  useEffect(() => {
    if (activeTab === 'curriculum') {
      fetchSubjects();
    } else if (activeTab === 'counseling') {
      fetchAllInterventions();
    } else if (activeTab === 'gradebook' && !selectedGradebookStudent && students.length > 0) {
      handleSelectGradebookStudent(students[0]);
    }
  }, [activeTab]);

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4000);
  };

  const fetchFacultyData = async () => {
    try {
      const [st, sm] = await Promise.all([
        axios.get(`${API_URL}/faculty/students`),
        axios.get(`${API_URL}/faculty/risk-summary`)
      ]);
      setStudents(st.data || []);
      setSummary(sm.data || { "LOW RISK": 0, "MEDIUM RISK": 0, "HIGH RISK": 0 });
      if (st.data && st.data.length > 0 && !selectedGradebookStudent) {
        setSelectedGradebookStudent(st.data[0]);
        loadStudentGradebook(st.data[0].id);
      }
    } catch (err) { 
      console.error(err);
      setFetchError('Failed to load faculty dashboard data. Please verify backend server.');
    }
  };

  const fetchSubjects = async () => {
    setLoadingSubjects(true);
    try {
      const res = await axios.get(`${API_URL}/faculty/subjects`);
      setSubjects(res.data || []);
    } catch (err) {
      console.error(err);
    }
    setLoadingSubjects(false);
  };

  const fetchAllInterventions = async () => {
    setLoadingAllInterventions(true);
    try {
      const res = await axios.get(`${API_URL}/faculty/interventions`);
      setAllInterventions(res.data || []);
    } catch (err) {
      console.error(err);
    }
    setLoadingAllInterventions(false);
  };

  const loadStudentGradebook = async (studentId) => {
    setLoadingGradebook(true);
    try {
      const res = await axios.get(`${API_URL}/faculty/students/${studentId}/records`);
      setGradebookRecords(res.data || []);
      // Pre-fill editable state
      const initialMap = {};
      (res.data || []).forEach(r => {
        initialMap[r.id] = {
          internal_marks: r.internal_marks,
          external_marks: r.external_marks,
          attendance: r.attendance
        };
      });
      setEditedGrades(initialMap);
    } catch (err) {
      console.error(err);
    }
    setLoadingGradebook(false);
  };

  const handleSelectGradebookStudent = (st) => {
    setSelectedGradebookStudent(st);
    setMlUpdateNotice(null);
    loadStudentGradebook(st.id);
  };

  const handleGradeChange = (recordId, field, value) => {
    const numVal = parseFloat(value);
    setEditedGrades(prev => ({
      ...prev,
      [recordId]: {
        ...prev[recordId],
        [field]: isNaN(numVal) ? value : numVal
      }
    }));
  };

  const handleSaveGradeRecord = async (record) => {
    const edit = editedGrades[record.id];
    if (!edit) return;
    setSavingRecordId(record.id);
    try {
      const res = await axios.put(`${API_URL}/faculty/records/${record.id}`, {
        internal_marks: parseFloat(edit.internal_marks),
        external_marks: parseFloat(edit.external_marks),
        attendance: parseFloat(edit.attendance)
      });

      // Refresh records and student list to reflect new CGPA & ML prediction
      await loadStudentGradebook(selectedGradebookStudent.id);
      const stRes = await axios.get(`${API_URL}/faculty/students`);
      setStudents(stRes.data || []);
      const updatedCurrent = (stRes.data || []).find(s => s.id === selectedGradebookStudent.id);
      if (updatedCurrent) setSelectedGradebookStudent(updatedCurrent);

      setMlUpdateNotice({
        subject: record.subject?.name || 'Course',
        newGrade: res.data.grade,
        totalMarks: res.data.total_marks,
        predictedCgpa: updatedCurrent?.predicted_cgpa || 'Updated',
        riskLevel: updatedCurrent?.risk_level || 'Updated'
      });
      showToast(`Grade updated for ${record.subject?.code}! AI Re-prediction executed.`);
    } catch (err) {
      console.error(err);
      alert('Failed to update grade. Please check values.');
    }
    setSavingRecordId(null);
  };

  // Student Creation
  const handleAddStudentSubmit = async (e) => {
    e.preventDefault();
    setAddingStudentLoading(true);
    try {
      await axios.post(`${API_URL}/faculty/students`, newStudent);
      setIsAddStudentOpen(false);
      setNewStudent({
        username: '',
        email: '',
        password: 'student123',
        department: 'Computer Science',
        current_semester: 6,
        cgpa: 7.5,
        attendance_percentage: 85.0
      });
      await fetchFacultyData();
      showToast('New student enrolled successfully with initial ML telemetry.');
    } catch (err) {
      alert(err.response?.data?.detail || 'Failed to create student');
    }
    setAddingStudentLoading(false);
  };

  // Student Edit
  const handleUpdateStudentSubmit = async (e) => {
    e.preventDefault();
    if (!editingStudent) return;
    setEditingStudentLoading(true);
    try {
      await axios.put(`${API_URL}/faculty/students/${editingStudent.id}`, {
        department: editingStudent.department,
        current_semester: parseInt(editingStudent.current_semester),
        cgpa: parseFloat(editingStudent.cgpa),
        attendance_percentage: parseFloat(editingStudent.attendance),
        email: editingStudent.email
      });
      setEditingStudent(null);
      await fetchFacultyData();
      showToast('Student profile and academic benchmarks updated.');
    } catch (err) {
      alert(err.response?.data?.detail || 'Failed to update student');
    }
    setEditingStudentLoading(false);
  };

  // Student Delete
  const handleDeleteStudentConfirm = async () => {
    if (!deletingStudent) return;
    setDeletingLoading(true);
    try {
      await axios.delete(`${API_URL}/faculty/students/${deletingStudent.id}`);
      setDeletingStudent(null);
      await fetchFacultyData();
      showToast('Student record and telemetry removed from system.');
    } catch (err) {
      alert(err.response?.data?.detail || 'Failed to delete student');
    }
    setDeletingLoading(false);
  };

  // Subject Creation
  const handleAddSubjectSubmit = async (e) => {
    e.preventDefault();
    setAddingSubjectLoading(true);
    try {
      await axios.post(`${API_URL}/faculty/subjects`, newSubject);
      setIsAddSubjectOpen(false);
      setNewSubject({
        name: '',
        code: '',
        credits: 4,
        semester: 6,
        category: 'Core Computer Science'
      });
      await fetchSubjects();
      showToast('Course added to academic curriculum catalog.');
    } catch (err) {
      alert(err.response?.data?.detail || 'Failed to add course');
    }
    setAddingSubjectLoading(false);
  };

  // Subject Deletion
  const handleDeleteSubject = async (subjectId) => {
    if (!confirm('Are you sure you want to remove this course from the catalog?')) return;
    try {
      await axios.delete(`${API_URL}/faculty/subjects/${subjectId}`);
      await fetchSubjects();
      showToast('Course removed from catalog.');
    } catch (err) {
      alert(err.response?.data?.detail || 'Cannot delete subject');
    }
  };

  // Counseling modal
  const openInterventionModal = async (student) => {
    setSelectedStudent(student);
    try {
      const res = await axios.get(`${API_URL}/faculty/interventions/${student.id}`);
      setInterventions(res.data || []);
    } catch(err) { console.error(err); }
  };

  const submitIntervention = async (e) => {
    e.preventDefault();
    if (!notes.trim()) return;
    setLoadingInt(true);
    try {
      const res = await axios.post(`${API_URL}/faculty/interventions`, {
        student_id: selectedStudent.id,
        notes: notes,
        status: interventionStatus
      });
      setInterventions([res.data, ...interventions]);
      setNotes('');
      setInterventionStatus('Open');
      showToast('Intervention logged with status to official counseling timeline.');
      if (activeTab === 'counseling') fetchAllInterventions();
    } catch(err) { console.error(err); }
    setLoadingInt(false);
  };

  const handleUpdateInterventionStatus = async (intId, newStatus) => {
    try {
      await axios.put(`${API_URL}/faculty/interventions/${intId}`, { status: newStatus });
      setInterventions(prev => prev.map(i => i.id === intId ? { ...i, status: newStatus } : i));
      setAllInterventions(prev => prev.map(i => i.id === intId ? { ...i, status: newStatus } : i));
      showToast(`Intervention #${intId} marked as ${newStatus}.`);
    } catch (err) { console.error(err); }
  };

  const openInspectModal = async (student) => {
    setInspectStudent(student);
    setLoadingRecords(true);
    try {
      const res = await axios.get(`${API_URL}/faculty/students/${student.id}/records`);
      setInspectRecords(res.data || []);
    } catch (err) {
      console.error(err);
    }
    setLoadingRecords(false);
  };

  if (fetchError) return (
    <div className="min-h-screen bg-[#F5F6FA] flex items-center justify-center p-6">
      <div className="bg-white p-8 rounded-2xl shadow-sm text-center">
        <AlertTriangle className="mx-auto text-red-500 mb-4" size={48} />
        <h2 className="text-xl font-bold text-gray-900 mb-2">Error Loading Dashboard</h2>
        <p className="text-gray-500 mb-6">{fetchError}</p>
        <button onClick={() => window.location.reload()} className="bg-[#9333EA] text-white px-6 py-2.5 rounded-xl font-bold text-xs">Retry</button>
      </div>
    </div>
  );

  if (!summary) return (
    <div className="min-h-screen bg-[#F5F6FA] flex items-center justify-center">
      <div className="w-10 h-10 border-4 border-[#9333EA] border-t-transparent rounded-full animate-spin"></div>
    </div>
  );

  const filteredStudents = students.filter(s => {
    const matchesRisk = filterRisk === 'ALL' || s.risk_level === filterRisk;
    const q = searchTerm.toLowerCase();
    const matchesSearch = !searchTerm.trim() || 
      s.name?.toLowerCase().includes(q) || 
      s.registration_no?.toLowerCase().includes(q) ||
      s.cohort?.toLowerCase().includes(q) ||
      s.department?.toLowerCase().includes(q);
    return matchesRisk && matchesSearch;
  });

  const filteredInterventions = allInterventions.filter(item => {
    if (!counselingSearch.trim()) return true;
    const query = counselingSearch.toLowerCase();
    return item.student_name?.toLowerCase().includes(query) ||
           item.faculty_name?.toLowerCase().includes(query) ||
           item.notes?.toLowerCase().includes(query);
  });

  // Calculate cohort statistics for analytics tab
  const departmentsMap = {};
  students.forEach(s => {
    const dept = s.department || 'General';
    if (!departmentsMap[dept]) {
      departmentsMap[dept] = { count: 0, totalCgpa: 0, totalAtt: 0, highRisk: 0 };
    }
    departmentsMap[dept].count += 1;
    departmentsMap[dept].totalCgpa += (s.cgpa || 0);
    departmentsMap[dept].totalAtt += (s.attendance || 0);
    if (s.risk_level === 'HIGH RISK') departmentsMap[dept].highRisk += 1;
  });

  const riskChartData = [
    { name: 'Low Risk', value: summary['LOW RISK'] || 0, fill: '#10B981' },
    { name: 'Medium Risk', value: summary['MEDIUM RISK'] || 0, fill: '#F59E0B' },
    { name: 'High Risk', value: summary['HIGH RISK'] || 0, fill: '#E11D48' }
  ];

  return (
    <div className="h-screen bg-[#F5F6FA] p-4 font-sans flex relative">
      <SettingsModal isOpen={isSettingsOpen} onClose={() => setIsSettingsOpen(false)} user={user} />
      <NotificationDrawer isOpen={isBellOpen} onClose={() => setIsBellOpen(false)} notifications={notifications} onClear={() => setNotifications([])} />

      {/* Floating Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-gray-900 text-white px-5 py-3 rounded-2xl shadow-xl flex items-center gap-3 text-xs font-semibold animate-in fade-in slide-in-from-bottom duration-300">
          <CheckCircle2 size={16} className="text-emerald-400" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* ==================== ADD STUDENT MODAL ==================== */}
      {isAddStudentOpen && (
        <div className="fixed inset-0 bg-gray-900/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-[32px] w-full max-w-md p-7 shadow-2xl animate-in zoom-in-95 duration-200">
            <div className="flex justify-between items-center mb-5">
              <div>
                <h3 className="text-lg font-bold text-gray-900">Enroll New Student</h3>
                <p className="text-xs text-gray-500">Creates user authentication & academic telemetry record</p>
              </div>
              <button onClick={() => setIsAddStudentOpen(false)} className="w-8 h-8 flex items-center justify-center bg-gray-100 text-gray-500 rounded-full hover:bg-gray-200">
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleAddStudentSubmit} className="space-y-3.5">
              <div>
                <label className="block text-[11px] font-bold text-gray-700 uppercase mb-1">Username / Student ID</label>
                <input 
                  type="text" required
                  placeholder="e.g. rohit.sharma"
                  value={newStudent.username}
                  onChange={e => setNewStudent({...newStudent, username: e.target.value.toLowerCase().trim()})}
                  className="w-full bg-[#F9F9FA] border border-gray-200 rounded-xl px-3.5 py-2 text-xs focus:ring-2 focus:ring-purple-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-gray-700 uppercase mb-1">Email Address</label>
                <input 
                  type="email" required
                  placeholder="student@university.edu"
                  value={newStudent.email}
                  onChange={e => setNewStudent({...newStudent, email: e.target.value})}
                  className="w-full bg-[#F9F9FA] border border-gray-200 rounded-xl px-3.5 py-2 text-xs focus:ring-2 focus:ring-purple-600 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 uppercase mb-1">Department</label>
                  <select 
                    value={newStudent.department}
                    onChange={e => setNewStudent({...newStudent, department: e.target.value})}
                    className="w-full bg-[#F9F9FA] border border-gray-200 rounded-xl px-3 py-2 text-xs focus:ring-2 focus:ring-purple-600 focus:outline-none"
                  >
                    <option value="Computer Science">Computer Science</option>
                    <option value="Information Technology">Information Technology</option>
                    <option value="Data Engineering">Data Engineering</option>
                    <option value="Artificial Intelligence">Artificial Intelligence</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 uppercase mb-1">Current Semester</label>
                  <select 
                    value={newStudent.current_semester}
                    onChange={e => setNewStudent({...newStudent, current_semester: parseInt(e.target.value)})}
                    className="w-full bg-[#F9F9FA] border border-gray-200 rounded-xl px-3 py-2 text-xs focus:ring-2 focus:ring-purple-600 focus:outline-none"
                  >
                    {[1, 2, 3, 4, 5, 6, 7, 8].map(s => (
                      <option key={s} value={s}>Semester {s}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 uppercase mb-1">Initial CGPA (0-10)</label>
                  <input 
                    type="number" step="0.01" min="0" max="10" required
                    value={newStudent.cgpa}
                    onChange={e => setNewStudent({...newStudent, cgpa: parseFloat(e.target.value)})}
                    className="w-full bg-[#F9F9FA] border border-gray-200 rounded-xl px-3.5 py-2 text-xs focus:ring-2 focus:ring-purple-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 uppercase mb-1">Attendance % (0-100)</label>
                  <input 
                    type="number" step="0.1" min="0" max="100" required
                    value={newStudent.attendance_percentage}
                    onChange={e => setNewStudent({...newStudent, attendance_percentage: parseFloat(e.target.value)})}
                    className="w-full bg-[#F9F9FA] border border-gray-200 rounded-xl px-3.5 py-2 text-xs focus:ring-2 focus:ring-purple-600 focus:outline-none"
                  />
                </div>
              </div>

              <div className="pt-2">
                <button 
                  type="submit" 
                  disabled={addingStudentLoading}
                  className="w-full bg-purple-600 hover:bg-purple-700 text-white font-bold py-2.5 rounded-xl text-xs shadow-md transition-colors flex items-center justify-center gap-2"
                >
                  {addingStudentLoading ? (
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                  ) : (
                    <>
                      <Plus size={15} /> Enroll Student & Run Baseline Model
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== EDIT STUDENT MODAL ==================== */}
      {editingStudent && (
        <div className="fixed inset-0 bg-gray-900/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-[32px] w-full max-w-md p-7 shadow-2xl animate-in zoom-in-95 duration-200">
            <div className="flex justify-between items-center mb-5">
              <div>
                <h3 className="text-lg font-bold text-gray-900">Edit Student Record</h3>
                <p className="text-xs text-gray-500">Student: {editingStudent.name} (ID #{editingStudent.id})</p>
              </div>
              <button onClick={() => setEditingStudent(null)} className="w-8 h-8 flex items-center justify-center bg-gray-100 text-gray-500 rounded-full hover:bg-gray-200">
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleUpdateStudentSubmit} className="space-y-3.5">
              <div>
                <label className="block text-[11px] font-bold text-gray-700 uppercase mb-1">Email</label>
                <input 
                  type="email" required
                  value={editingStudent.email}
                  onChange={e => setEditingStudent({...editingStudent, email: e.target.value})}
                  className="w-full bg-[#F9F9FA] border border-gray-200 rounded-xl px-3.5 py-2 text-xs focus:ring-2 focus:ring-purple-600 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 uppercase mb-1">Department</label>
                  <select 
                    value={editingStudent.department}
                    onChange={e => setEditingStudent({...editingStudent, department: e.target.value})}
                    className="w-full bg-[#F9F9FA] border border-gray-200 rounded-xl px-3 py-2 text-xs focus:ring-2 focus:ring-purple-600 focus:outline-none"
                  >
                    <option value="Computer Science">Computer Science</option>
                    <option value="Information Technology">Information Technology</option>
                    <option value="Data Engineering">Data Engineering</option>
                    <option value="Artificial Intelligence">Artificial Intelligence</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 uppercase mb-1">Semester</label>
                  <select 
                    value={editingStudent.current_semester}
                    onChange={e => setEditingStudent({...editingStudent, current_semester: parseInt(e.target.value)})}
                    className="w-full bg-[#F9F9FA] border border-gray-200 rounded-xl px-3 py-2 text-xs focus:ring-2 focus:ring-purple-600 focus:outline-none"
                  >
                    {[1, 2, 3, 4, 5, 6, 7, 8].map(s => (
                      <option key={s} value={s}>Semester {s}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 uppercase mb-1">Cumulative CGPA</label>
                  <input 
                    type="number" step="0.01" min="0" max="10" required
                    value={editingStudent.cgpa}
                    onChange={e => setEditingStudent({...editingStudent, cgpa: parseFloat(e.target.value)})}
                    className="w-full bg-[#F9F9FA] border border-gray-200 rounded-xl px-3.5 py-2 text-xs focus:ring-2 focus:ring-purple-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 uppercase mb-1">Attendance %</label>
                  <input 
                    type="number" step="0.1" min="0" max="100" required
                    value={editingStudent.attendance}
                    onChange={e => setEditingStudent({...editingStudent, attendance: parseFloat(e.target.value)})}
                    className="w-full bg-[#F9F9FA] border border-gray-200 rounded-xl px-3.5 py-2 text-xs focus:ring-2 focus:ring-purple-600 focus:outline-none"
                  />
                </div>
              </div>

              <div className="pt-2">
                <button 
                  type="submit" 
                  disabled={editingStudentLoading}
                  className="w-full bg-purple-600 hover:bg-purple-700 text-white font-bold py-2.5 rounded-xl text-xs shadow-md transition-colors flex items-center justify-center gap-2"
                >
                  {editingStudentLoading ? (
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                  ) : (
                    <>
                      <Save size={15} /> Save Changes & Re-evaluate Risk
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== DELETE STUDENT CONFIRMATION MODAL ==================== */}
      {deletingStudent && (
        <div className="fixed inset-0 bg-gray-900/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-[32px] w-full max-w-sm p-6 shadow-2xl animate-in zoom-in-95 duration-200 text-center">
            <div className="w-12 h-12 bg-red-100 text-red-600 rounded-full flex items-center justify-center mx-auto mb-4">
              <Trash2 size={24} />
            </div>
            <h3 className="text-base font-bold text-gray-900 mb-1">Delete Student Profile?</h3>
            <p className="text-xs text-gray-500 mb-6 leading-relaxed">
              Are you sure you want to remove <span className="font-bold text-gray-800">{deletingStudent.name}</span> (ID #{deletingStudent.id})? This will permanently erase their academic records, predictions, and counseling notes.
            </p>
            <div className="flex gap-3">
              <button 
                onClick={() => setDeletingStudent(null)}
                className="flex-1 bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold py-2 rounded-xl text-xs transition-colors"
              >
                Cancel
              </button>
              <button 
                onClick={handleDeleteStudentConfirm}
                disabled={deletingLoading}
                className="flex-1 bg-red-600 hover:bg-red-700 text-white font-bold py-2 rounded-xl text-xs transition-colors flex items-center justify-center gap-1.5"
              >
                {deletingLoading ? <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin"></div> : 'Confirm Delete'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== ADD COURSE MODAL ==================== */}
      {isAddSubjectOpen && (
        <div className="fixed inset-0 bg-gray-900/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-[32px] w-full max-w-md p-7 shadow-2xl animate-in zoom-in-95 duration-200">
            <div className="flex justify-between items-center mb-5">
              <div>
                <h3 className="text-lg font-bold text-gray-900">Add Course to Catalog</h3>
                <p className="text-xs text-gray-500">Expands institutional syllabus and curriculum matrix</p>
              </div>
              <button onClick={() => setIsAddSubjectOpen(false)} className="w-8 h-8 flex items-center justify-center bg-gray-100 text-gray-500 rounded-full hover:bg-gray-200">
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleAddSubjectSubmit} className="space-y-3.5">
              <div>
                <label className="block text-[11px] font-bold text-gray-700 uppercase mb-1">Course Code</label>
                <input 
                  type="text" required placeholder="e.g. CSE320"
                  value={newSubject.code}
                  onChange={e => setNewSubject({...newSubject, code: e.target.value.toUpperCase().trim()})}
                  className="w-full bg-[#F9F9FA] border border-gray-200 rounded-xl px-3.5 py-2 text-xs font-mono font-bold focus:ring-2 focus:ring-purple-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-gray-700 uppercase mb-1">Subject Title</label>
                <input 
                  type="text" required placeholder="e.g. Deep Learning & Neural Networks"
                  value={newSubject.name}
                  onChange={e => setNewSubject({...newSubject, name: e.target.value})}
                  className="w-full bg-[#F9F9FA] border border-gray-200 rounded-xl px-3.5 py-2 text-xs focus:ring-2 focus:ring-purple-600 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 uppercase mb-1">Semester</label>
                  <select 
                    value={newSubject.semester}
                    onChange={e => setNewSubject({...newSubject, semester: parseInt(e.target.value)})}
                    className="w-full bg-[#F9F9FA] border border-gray-200 rounded-xl px-3 py-2 text-xs focus:ring-2 focus:ring-purple-600 focus:outline-none"
                  >
                    {[1, 2, 3, 4, 5, 6, 7, 8].map(s => (
                      <option key={s} value={s}>Semester {s}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 uppercase mb-1">Credits</label>
                  <input 
                    type="number" min="1" max="10" required
                    value={newSubject.credits}
                    onChange={e => setNewSubject({...newSubject, credits: parseInt(e.target.value)})}
                    className="w-full bg-[#F9F9FA] border border-gray-200 rounded-xl px-3.5 py-2 text-xs focus:ring-2 focus:ring-purple-600 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-gray-700 uppercase mb-1">Category</label>
                <input 
                  type="text" required placeholder="e.g. Core Computer Science / Advanced Elective"
                  value={newSubject.category}
                  onChange={e => setNewSubject({...newSubject, category: e.target.value})}
                  className="w-full bg-[#F9F9FA] border border-gray-200 rounded-xl px-3.5 py-2 text-xs focus:ring-2 focus:ring-purple-600 focus:outline-none"
                />
              </div>

              <div className="pt-2">
                <button 
                  type="submit" 
                  disabled={addingSubjectLoading}
                  className="w-full bg-purple-600 hover:bg-purple-700 text-white font-bold py-2.5 rounded-xl text-xs shadow-md transition-colors flex items-center justify-center gap-2"
                >
                  {addingSubjectLoading ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div> : 'Publish Course to Catalog'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== INSPECT RECORDS MODAL ==================== */}
      {inspectStudent && (
        <div className="fixed inset-0 bg-gray-900/50 backdrop-blur-sm flex items-center justify-center z-50 p-4 animate-in fade-in duration-200">
          <div className="bg-white rounded-[32px] w-full max-w-4xl max-h-[85vh] flex flex-col shadow-2xl overflow-hidden">
            <div className="p-6 border-b border-gray-100 flex justify-between items-center bg-[#F9F9FA]">
              <div>
                <h3 className="text-lg font-bold text-gray-900 capitalize">Academic Telemetry: {inspectStudent.name}</h3>
                <p className="text-xs text-gray-500">ID #{inspectStudent.id} • {inspectStudent.department} • CGPA {inspectStudent.cgpa} • Attendance {inspectStudent.attendance}%</p>
              </div>
              <button onClick={() => setInspectStudent(null)} className="w-9 h-9 flex items-center justify-center bg-white border border-gray-200 text-gray-500 rounded-full hover:bg-gray-100">
                <X size={18} />
              </button>
            </div>
            
            <div className="flex-1 overflow-y-auto p-6 space-y-4">
              {loadingRecords ? (
                <div className="py-12 flex justify-center"><div className="w-8 h-8 border-4 border-purple-600 border-t-transparent rounded-full animate-spin"></div></div>
              ) : (
                <div className="overflow-x-auto border border-gray-100 rounded-2xl">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-gray-50 text-gray-500 font-bold uppercase text-[10px]">
                      <tr>
                        <th className="py-2.5 px-4">Sem</th>
                        <th className="py-2.5 px-4">Code</th>
                        <th className="py-2.5 px-4">Subject Name</th>
                        <th className="py-2.5 px-4">Credits</th>
                        <th className="py-2.5 px-4">Internal (30)</th>
                        <th className="py-2.5 px-4">External (70)</th>
                        <th className="py-2.5 px-4">Total</th>
                        <th className="py-2.5 px-4">Grade</th>
                        <th className="py-2.5 px-4">Attendance</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {inspectRecords.map(r => (
                        <tr key={r.id} className="hover:bg-gray-50">
                          <td className="py-2.5 px-4 font-bold text-gray-600">{r.semester}</td>
                          <td className="py-2.5 px-4 font-mono font-bold text-purple-700">{r.subject?.code}</td>
                          <td className="py-2.5 px-4 font-medium text-gray-900">{r.subject?.name}</td>
                          <td className="py-2.5 px-4 text-gray-600">{r.subject?.credits}</td>
                          <td className="py-2.5 px-4 font-semibold text-gray-800">{r.internal_marks}</td>
                          <td className="py-2.5 px-4 font-semibold text-gray-800">{r.external_marks}</td>
                          <td className="py-2.5 px-4 font-bold text-gray-900">{r.total_marks}</td>
                          <td className="py-2.5 px-4">
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              r.grade === 'F' ? 'bg-red-100 text-red-700' :
                              r.grade === 'O' ? 'bg-emerald-100 text-emerald-700' :
                              'bg-purple-100 text-purple-700'
                            }`}>
                              {r.grade}
                            </span>
                          </td>
                          <td className="py-2.5 px-4 text-gray-600 font-medium">{r.attendance}%</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ==================== SINGLE STUDENT COUNSELING MODAL ==================== */}
      {selectedStudent && (
        <div className="fixed inset-0 bg-gray-900/40 backdrop-blur-sm flex items-center justify-center z-50 p-4 animate-in fade-in duration-200">
          <div className="bg-white rounded-[32px] w-full max-w-lg p-7 shadow-2xl">
            <div className="flex justify-between items-center mb-5">
              <div>
                <h3 className="text-lg font-bold text-gray-900">Faculty Counseling Intervention</h3>
                <p className="text-xs text-gray-500">Student: {selectedStudent.name} (ID #{selectedStudent.id})</p>
              </div>
              <button onClick={() => setSelectedStudent(null)} className="w-8 h-8 flex items-center justify-center bg-gray-100 text-gray-500 rounded-full hover:bg-gray-200"><X size={16}/></button>
            </div>
            
            <form onSubmit={submitIntervention} className="mb-5 bg-[#F9F9FA] p-4 rounded-2xl border border-gray-100 space-y-3">
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1.5">Follow-Up Status</label>
                <select
                  value={interventionStatus}
                  onChange={e => setInterventionStatus(e.target.value)}
                  className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs font-semibold text-gray-800 focus:ring-2 focus:ring-[#9333EA] outline-none"
                >
                  <option value="Open">Open</option>
                  <option value="In Progress">In Progress</option>
                  <option value="Follow-Up Required">Follow-Up Required</option>
                  <option value="Resolved">Resolved</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1.5">Action Plan / Meeting Notes</label>
                <textarea 
                  className="w-full bg-white border border-gray-200 rounded-xl p-3 text-xs focus:ring-2 focus:ring-[#9333EA] focus:outline-none resize-none" 
                  rows="3" 
                  placeholder="E.g., Conducted one-on-one session. Student referred to remedial lab sessions and committed to 85%+ attendance."
                  value={notes} onChange={e => setNotes(e.target.value)} required
                ></textarea>
              </div>
              <button disabled={loadingInt} className="bg-[#9333EA] text-white px-4 py-2.5 rounded-xl text-xs font-bold shadow-sm hover:bg-[#7E22CE] w-full flex justify-center items-center">
                {loadingInt ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div> : 'Save Intervention to Timeline'}
              </button>
            </form>

            <div className="space-y-2.5 max-h-52 overflow-y-auto pr-1">
              <h4 className="text-xs font-bold text-gray-500 mb-1">Counseling Timeline (Chronological)</h4>
              {interventions.length === 0 && <p className="text-xs text-gray-400 italic">No previous interventions recorded for this student.</p>}
              {interventions.map((int, i) => (
                <div key={int.id || i} className="border border-gray-100 bg-[#FBFBFC] p-3 rounded-xl flex gap-2.5 justify-between items-start">
                  <div className="flex gap-2.5">
                    <div className="w-6 h-6 bg-[#F3E8FF] text-[#9333EA] rounded-full flex items-center justify-center shrink-0 mt-0.5">
                      <UserIcon size={12}/>
                    </div>
                    <div>
                      <div className="flex items-center gap-2 mb-0.5 flex-wrap">
                        <span className="text-[10px] text-gray-400 font-semibold">{new Date(int.date_logged).toLocaleString()}</span>
                        <span className={`text-[9px] font-bold px-2 py-0.5 rounded-full ${
                          int.status === 'Resolved' ? 'bg-emerald-100 text-emerald-700' :
                          int.status === 'Follow-Up Required' ? 'bg-amber-100 text-amber-800' :
                          'bg-purple-100 text-purple-700'
                        }`}>
                          {int.status || 'Open'}
                        </span>
                      </div>
                      <div className="text-xs text-gray-700 leading-relaxed">{int.notes}</div>
                    </div>
                  </div>
                  {int.id && (
                    <select
                      value={int.status || 'Open'}
                      onChange={e => handleUpdateInterventionStatus(int.id, e.target.value)}
                      className="text-[10px] bg-white border border-gray-200 rounded-lg px-1.5 py-1 font-semibold text-gray-600 shrink-0"
                    >
                      <option value="Open">Open</option>
                      <option value="In Progress">In Progress</option>
                      <option value="Follow-Up Required">Follow-Up</option>
                      <option value="Resolved">Resolved</option>
                    </select>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Main Layout Container */}
      <div className="bg-white rounded-[32px] w-full h-full flex overflow-hidden shadow-sm">
        <Sidebar onOpenSettings={() => setIsSettingsOpen(true)} activeTab={activeTab} onSelectTab={setActiveTab} />
        
        <div className="flex-1 min-w-0 overflow-y-auto p-6 lg:p-8">
          {/* Header */}
          <TopHeader 
            title="Teacher & Faculty Advisory Panel" 
            subtitle={`${user?.full_name || user?.username || 'Faculty'} • ${user?.department || 'Academic Department'} • Live UCI ML Telemetry`} 
            badgeText={user?.role === 'admin' ? '← Institution Executive Portal' : `${students.length} Assigned Students`}
            onBadgeClick={user?.role === 'admin' ? () => navigate('/institution') : () => setActiveTab('students')}
            onSearchClick={() => {
              setActiveTab('students');
              setTimeout(() => document.getElementById('faculty-student-search')?.focus(), 50);
            }}
            onBellClick={() => setIsBellOpen(!isBellOpen)}
            unreadCount={notifications.length}
          />

          {/* Navigation Bar / Tabs */}
          <div className="flex flex-wrap items-center gap-2 mb-6 border-b border-gray-100 pb-4">
            <button 
              onClick={() => setActiveTab('students')}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-bold transition-all whitespace-nowrap ${
                activeTab === 'students' 
                  ? 'bg-purple-600 text-white shadow-md shadow-purple-200' 
                  : 'bg-[#F9F9FA] text-gray-600 hover:bg-gray-100'
              }`}
            >
              <Users size={16} /> Student Directory & Enrolment
            </button>

            <button 
              onClick={() => setActiveTab('gradebook')}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-bold transition-all whitespace-nowrap ${
                activeTab === 'gradebook' 
                  ? 'bg-purple-600 text-white shadow-md shadow-purple-200' 
                  : 'bg-[#F9F9FA] text-gray-600 hover:bg-gray-100'
              }`}
            >
              <Edit size={16} /> Marks & Gradebook Editor (Live AI)
            </button>

            <button 
              onClick={() => setActiveTab('analytics')}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-bold transition-all whitespace-nowrap ${
                activeTab === 'analytics' 
                  ? 'bg-purple-600 text-white shadow-md shadow-purple-200' 
                  : 'bg-[#F9F9FA] text-gray-600 hover:bg-gray-100'
              }`}
            >
              <BarChart2 size={16} /> Cohort Analytics & Risk Matrix
            </button>

            <button 
              onClick={() => setActiveTab('curriculum')}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-bold transition-all whitespace-nowrap ${
                activeTab === 'curriculum' 
                  ? 'bg-purple-600 text-white shadow-md shadow-purple-200' 
                  : 'bg-[#F9F9FA] text-gray-600 hover:bg-gray-100'
              }`}
            >
              <Layers size={16} /> Curriculum Catalog
            </button>

            <button 
              onClick={() => setActiveTab('counseling')}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-bold transition-all whitespace-nowrap ${
                activeTab === 'counseling' 
                  ? 'bg-purple-600 text-white shadow-md shadow-purple-200' 
                  : 'bg-[#F9F9FA] text-gray-600 hover:bg-gray-100'
              }`}
            >
              <ClipboardList size={16} /> Counseling Audit Log
            </button>
          </div>

          {/* ==================== TAB 1: STUDENT DIRECTORY & ENROLMENT ==================== */}
          {activeTab === 'students' && (
            <div className="space-y-6">
              {/* Interactive Stat Cards */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <button 
                  onClick={() => setFilterRisk('ALL')}
                  className={`rounded-[28px] p-5 flex items-center justify-between shadow-sm transition-all text-left ${
                    filterRisk === 'ALL' ? 'bg-[#E6F7F4] ring-2 ring-[#10B981]' : 'bg-[#F9F9FA] hover:bg-gray-100'
                  }`}
                >
                  <div>
                    <div className="text-[#4B8C80] font-bold text-xs uppercase mb-1">Total Enrolled</div>
                    <div className="text-3xl font-bold text-gray-900">{students.length}</div>
                    <div className="text-[10px] text-gray-400 mt-1">Show All Students</div>
                  </div>
                  <div className="w-12 h-12 bg-[#D1FAE5] text-[#10B981] rounded-full flex items-center justify-center shrink-0"><Users size={22}/></div>
                </button>
                
                <button 
                  onClick={() => setFilterRisk('LOW RISK')}
                  className={`rounded-[28px] p-5 flex items-center justify-between shadow-sm transition-all text-left ${
                    filterRisk === 'LOW RISK' ? 'bg-[#F3E8FF] ring-2 ring-[#9333EA]' : 'bg-[#F9F9FA] hover:bg-gray-100'
                  }`}
                >
                  <div>
                    <div className="text-[#8952B8] font-bold text-xs uppercase mb-1">Low Risk</div>
                    <div className="text-3xl font-bold text-gray-900">{summary['LOW RISK'] || 0}</div>
                    <div className="text-[10px] text-gray-400 mt-1">Filter Low Risk</div>
                  </div>
                  <div className="w-12 h-12 bg-[#E9D5FF] text-[#9333EA] rounded-full flex items-center justify-center shrink-0"><TrendingUp size={22}/></div>
                </button>
                
                <button 
                  onClick={() => setFilterRisk('MEDIUM RISK')}
                  className={`rounded-[28px] p-5 flex items-center justify-between shadow-sm transition-all text-left ${
                    filterRisk === 'MEDIUM RISK' ? 'bg-[#FEF3C7] ring-2 ring-[#F59E0B]' : 'bg-[#F9F9FA] hover:bg-gray-100'
                  }`}
                >
                  <div>
                    <div className="text-[#A8822B] font-bold text-xs uppercase mb-1">Medium Risk</div>
                    <div className="text-3xl font-bold text-gray-900">{summary['MEDIUM RISK'] || 0}</div>
                    <div className="text-[10px] text-gray-400 mt-1">Filter Medium Risk</div>
                  </div>
                  <div className="w-12 h-12 bg-[#FDE68A] text-[#F59E0B] rounded-full flex items-center justify-center shrink-0"><AlertTriangle size={22}/></div>
                </button>
                
                <button 
                  onClick={() => setFilterRisk('HIGH RISK')}
                  className={`rounded-[28px] p-5 flex items-center justify-between shadow-sm transition-all text-left ${
                    filterRisk === 'HIGH RISK' ? 'bg-[#FDF2F2] ring-2 ring-[#E11D48]' : 'bg-[#F9F9FA] hover:bg-gray-100'
                  }`}
                >
                  <div>
                    <div className="text-[#B06767] font-bold text-xs uppercase mb-1">High Risk Intervention</div>
                    <div className="text-3xl font-bold text-gray-900">{summary['HIGH RISK'] || 0}</div>
                    <div className="text-[10px] text-gray-400 mt-1">Filter High Risk</div>
                  </div>
                  <div className="w-12 h-12 bg-[#FEE2E2] text-[#E11D48] rounded-full flex items-center justify-center shrink-0"><AlertTriangle size={22}/></div>
                </button>
              </div>

              {/* Roster Container */}
              <div className="bg-[#F9F9FA] rounded-[32px] p-6 lg:p-7 border border-gray-100">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
                  <div>
                    <h2 className="text-lg font-bold text-gray-900">Student Directory & Academic Telemetry</h2>
                    <p className="text-xs text-gray-500 mt-0.5">Showing {filteredStudents.length} of {students.length} students {filterRisk !== 'ALL' && `(Filtered: ${filterRisk})`}</p>
                  </div>

                  <div className="flex items-center gap-3 w-full sm:w-auto">
                    <div className="relative flex-1 sm:w-56">
                      <Search size={15} className="absolute left-3 top-2.5 text-gray-400" />
                      <input 
                        id="faculty-student-search"
                        value={searchTerm} onChange={e => setSearchTerm(e.target.value)}
                        placeholder="Search name, reg no, dept..."
                        className="w-full bg-white border border-gray-200 rounded-xl pl-9 pr-3 py-1.5 text-xs outline-none focus:ring-2 focus:ring-[#9333EA]"
                      />
                      {searchTerm && (
                        <button onClick={() => setSearchTerm('')} className="absolute right-2.5 top-2.5 text-gray-400 hover:text-gray-600">
                          <X size={13} />
                        </button>
                      )}
                    </div>

                    <button 
                      onClick={() => setIsAddStudentOpen(true)}
                      className="bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs px-4 py-2 rounded-xl shadow-sm flex items-center gap-1.5 whitespace-nowrap transition-colors"
                    >
                      <Plus size={15} /> Enroll Student
                    </button>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="text-gray-400 text-[11px] uppercase tracking-wider font-bold">
                        <th className="pb-3.5 px-3">Student</th>
                        <th className="pb-3.5 px-3">Department & Sem</th>
                        <th className="pb-3.5 px-3">Attendance</th>
                        <th className="pb-3.5 px-3">CGPA</th>
                        <th className="pb-3.5 px-3">AI Risk Level</th>
                        <th className="pb-3.5 px-3 text-right">Administrative Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {filteredStudents.map(s => (
                        <tr key={s.id} className="hover:bg-white transition-colors group">
                          <td className="py-3 px-3">
                            <div className="flex items-center gap-3">
                              <div className="w-9 h-9 bg-white rounded-full border border-gray-200 shadow-sm flex items-center justify-center text-[#9333EA] font-bold uppercase text-xs">
                                {s.name ? s.name.substring(0,2) : 'ST'}
                              </div>
                              <div>
                                <span className="font-bold text-gray-900 text-xs">{s.name || 'Unknown'}</span>
                                <div className="text-[10px] text-gray-400">Reg: {s.registration_no || `ID #${s.id}`} • {s.cohort || 'D1P2512'}</div>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-3 text-xs font-medium text-gray-600">
                            <div>{s.department || 'Computer Science'}</div>
                            <div className="text-[10px] text-gray-400 font-semibold">Semester {s.current_semester || 6}</div>
                          </td>
                          <td className="py-3 px-3 text-xs font-semibold text-gray-700">{s.attendance ? `${s.attendance}%` : 'N/A'}</td>
                          <td className="py-3 px-3 font-bold text-xs text-gray-900">{s.cgpa ? s.cgpa.toFixed(2) : 0}</td>
                          <td className="py-3 px-3">
                            <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold inline-block
                              ${s.risk_level === 'HIGH RISK' ? 'bg-[#FEE2E2] text-[#E11D48]' : 
                                s.risk_level === 'MEDIUM RISK' ? 'bg-[#FEF3C7] text-[#D97706]' : 
                                'bg-[#D1FAE5] text-[#10B981]'}`}>
                              {s.risk_level || 'UNKNOWN'}
                            </span>
                          </td>
                          <td className="py-3 px-3 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              {/* Open Gradebook */}
                              <button 
                                onClick={() => {
                                  setActiveTab('gradebook');
                                  handleSelectGradebookStudent(s);
                                }}
                                className="bg-purple-50 text-purple-700 hover:bg-purple-100 px-2 py-1 rounded-lg text-xs font-bold inline-flex items-center gap-1 transition-all"
                                title="Edit course marks and re-run ML model"
                              >
                                <Edit size={13}/> Grades
                              </button>

                              {/* Inspect Transcripts */}
                              <button 
                                onClick={() => openInspectModal(s)}
                                className="bg-white border border-gray-200 text-gray-700 px-2 py-1 rounded-lg text-xs font-bold hover:bg-gray-50 inline-flex items-center gap-1 transition-all"
                                title="View transcripts"
                              >
                                <FileText size={13}/> Records
                              </button>

                              {/* Log Counsel */}
                              <button 
                                onClick={() => openInterventionModal(s)}
                                className="bg-white border border-gray-200 text-gray-700 px-2 py-1 rounded-lg text-xs font-bold hover:bg-gray-50 inline-flex items-center gap-1 transition-all"
                                title="Counsel student"
                              >
                                <Plus size={13}/> Counsel
                              </button>

                              {/* Edit Profile */}
                              <button 
                                onClick={() => setEditingStudent(s)}
                                className="p-1.5 text-gray-400 hover:text-purple-600 hover:bg-purple-50 rounded-lg transition-colors"
                                title="Edit student profile"
                              >
                                <Settings size={14}/>
                              </button>

                              {/* Delete Student */}
                              <button 
                                onClick={() => setDeletingStudent(s)}
                                className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                                title="Delete student profile"
                              >
                                <Trash2 size={14}/>
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                      {filteredStudents.length === 0 && (
                        <tr><td colSpan="6" className="py-8 text-center text-gray-500 text-xs">No students match the current criteria.</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ==================== TAB 2: MARKS & GRADEBOOK EDITOR (LIVE AI) ==================== */}
          {activeTab === 'gradebook' && (
            <div className="space-y-6">
              {/* Student Selector Card */}
              <div className="bg-[#F9F9FA] rounded-[32px] p-6 border border-gray-100 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <div className="flex items-center gap-3 w-full md:w-auto">
                  <div className="w-12 h-12 bg-purple-100 text-purple-700 rounded-2xl flex items-center justify-center font-bold text-sm shrink-0">
                    {selectedGradebookStudent?.name ? selectedGradebookStudent.name.substring(0,2).toUpperCase() : 'ST'}
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-gray-400 uppercase">Selected Student Gradebook</label>
                    <select 
                      value={selectedGradebookStudent?.id || ''}
                      onChange={(e) => {
                        const target = students.find(s => s.id === parseInt(e.target.value));
                        if (target) handleSelectGradebookStudent(target);
                      }}
                      className="bg-white border border-gray-200 rounded-xl px-3 py-1.5 text-xs font-bold text-gray-900 outline-none focus:ring-2 focus:ring-purple-600 cursor-pointer"
                    >
                      {students.map(s => (
                        <option key={s.id} value={s.id}>
                          {s.name} (ID #{s.id}) — {s.department} (CGPA: {s.cgpa})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {selectedGradebookStudent && (
                  <div className="flex items-center gap-4 flex-wrap">
                    <div className="bg-white px-4 py-2 rounded-2xl border border-gray-100 shadow-sm text-center">
                      <div className="text-[10px] text-gray-400 font-bold uppercase">Current CGPA</div>
                      <div className="text-base font-bold text-gray-900">{selectedGradebookStudent.cgpa?.toFixed(2)}</div>
                    </div>
                    <div className="bg-white px-4 py-2 rounded-2xl border border-gray-100 shadow-sm text-center">
                      <div className="text-[10px] text-gray-400 font-bold uppercase">ML Predicted CGPA</div>
                      <div className="text-base font-bold text-purple-700">{selectedGradebookStudent.predicted_cgpa?.toFixed(2)}</div>
                    </div>
                    <div className="bg-white px-4 py-2 rounded-2xl border border-gray-100 shadow-sm text-center">
                      <div className="text-[10px] text-gray-400 font-bold uppercase">Attendance</div>
                      <div className="text-base font-bold text-gray-900">{selectedGradebookStudent.attendance}%</div>
                    </div>
                    <div className="bg-white px-4 py-2 rounded-2xl border border-gray-100 shadow-sm text-center">
                      <div className="text-[10px] text-gray-400 font-bold uppercase">Risk Tier</div>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        selectedGradebookStudent.risk_level === 'HIGH RISK' ? 'bg-red-100 text-red-700' :
                        selectedGradebookStudent.risk_level === 'MEDIUM RISK' ? 'bg-amber-100 text-amber-700' :
                        'bg-emerald-100 text-emerald-700'
                      }`}>
                        {selectedGradebookStudent.risk_level}
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {/* ML Re-prediction Notice Banner */}
              {mlUpdateNotice && (
                <div className="bg-gradient-to-r from-purple-50 to-indigo-50 border border-purple-200 rounded-2xl p-4 flex items-center justify-between animate-in fade-in duration-300">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 bg-purple-600 text-white rounded-xl flex items-center justify-center shrink-0">
                      <Sparkles size={18} />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-purple-900">
                        Marks Updated for {mlUpdateNotice.subject} • Recalculated Grade: {mlUpdateNotice.newGrade} (Total: {mlUpdateNotice.totalMarks}/100)
                      </div>
                      <div className="text-[11px] text-purple-700">
                        Scikit-Learn Random Forest Regressor re-evaluated cohort telemetry: New Predicted CGPA is <b>{mlUpdateNotice.predictedCgpa}</b> with <b>{mlUpdateNotice.riskLevel}</b> status.
                      </div>
                    </div>
                  </div>
                  <button onClick={() => setMlUpdateNotice(null)} className="text-purple-400 hover:text-purple-700">
                    <X size={16} />
                  </button>
                </div>
              )}

              {/* Gradebook Course Table */}
              <div className="bg-[#F9F9FA] rounded-[32px] p-6 lg:p-7 border border-gray-100">
                <div className="flex justify-between items-center mb-4">
                  <div>
                    <h3 className="text-base font-bold text-gray-900">Direct Grade Entry & Internal Assessment Ledger</h3>
                    <p className="text-xs text-gray-500">Edit Internal (out of 30), External (out of 70), or Attendance. Saving triggers instant ML model re-prediction.</p>
                  </div>
                  <button 
                    onClick={() => loadStudentGradebook(selectedGradebookStudent?.id)}
                    className="flex items-center gap-1.5 text-xs text-gray-600 bg-white border border-gray-200 px-3 py-1.5 rounded-xl hover:bg-gray-50 font-bold"
                  >
                    <RefreshCw size={13} /> Refresh
                  </button>
                </div>

                {loadingGradebook ? (
                  <div className="py-12 flex justify-center"><div className="w-8 h-8 border-4 border-purple-600 border-t-transparent rounded-full animate-spin"></div></div>
                ) : (
                  <div className="overflow-x-auto border border-gray-200 rounded-2xl bg-white">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-gray-50 text-gray-500 font-bold uppercase text-[10px]">
                        <tr>
                          <th className="py-3 px-4">Sem</th>
                          <th className="py-3 px-4">Course</th>
                          <th className="py-3 px-4">Credits</th>
                          <th className="py-3 px-4">Internal Marks (Max 30)</th>
                          <th className="py-3 px-4">External Marks (Max 70)</th>
                          <th className="py-3 px-4">Total (100)</th>
                          <th className="py-3 px-4">Grade</th>
                          <th className="py-3 px-4">Attendance %</th>
                          <th className="py-3 px-4 text-right">Commit Grade</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {gradebookRecords.map(record => {
                          const edit = editedGrades[record.id] || {
                            internal_marks: record.internal_marks,
                            external_marks: record.external_marks,
                            attendance: record.attendance
                          };
                          const computedTotal = roundNumber((parseFloat(edit.internal_marks) || 0) + (parseFloat(edit.external_marks) || 0), 1);
                          const isSaving = savingRecordId === record.id;

                          return (
                            <tr key={record.id} className="hover:bg-purple-50/40 transition-colors">
                              <td className="py-3 px-4 font-bold text-gray-600">Sem {record.semester}</td>
                              <td className="py-3 px-4">
                                <div className="font-mono font-bold text-purple-700 text-xs">{record.subject?.code}</div>
                                <div className="text-gray-900 font-medium text-xs">{record.subject?.name}</div>
                              </td>
                              <td className="py-3 px-4 font-semibold text-gray-600">{record.subject?.credits || 4}</td>
                              <td className="py-3 px-4">
                                <input 
                                  type="number" min="0" max="30" step="0.5"
                                  value={edit.internal_marks}
                                  onChange={e => handleGradeChange(record.id, 'internal_marks', e.target.value)}
                                  className="w-20 bg-gray-50 border border-gray-200 rounded-lg px-2.5 py-1 text-xs font-bold text-gray-900 focus:bg-white focus:ring-2 focus:ring-purple-600 outline-none"
                                />
                              </td>
                              <td className="py-3 px-4">
                                <input 
                                  type="number" min="0" max="70" step="0.5"
                                  value={edit.external_marks}
                                  onChange={e => handleGradeChange(record.id, 'external_marks', e.target.value)}
                                  className="w-20 bg-gray-50 border border-gray-200 rounded-lg px-2.5 py-1 text-xs font-bold text-gray-900 focus:bg-white focus:ring-2 focus:ring-purple-600 outline-none"
                                />
                              </td>
                              <td className="py-3 px-4 font-bold text-gray-900 text-xs">
                                {computedTotal}
                              </td>
                              <td className="py-3 px-4">
                                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                  record.grade === 'F' ? 'bg-red-100 text-red-700' :
                                  record.grade === 'O' ? 'bg-emerald-100 text-emerald-700' :
                                  'bg-purple-100 text-purple-700'
                                }`}>
                                  {record.grade}
                                </span>
                              </td>
                              <td className="py-3 px-4">
                                <div className="flex items-center gap-1">
                                  <input 
                                    type="number" min="0" max="100" step="1"
                                    value={edit.attendance}
                                    onChange={e => handleGradeChange(record.id, 'attendance', e.target.value)}
                                    className="w-16 bg-gray-50 border border-gray-200 rounded-lg px-2 py-1 text-xs font-semibold text-gray-900 focus:bg-white focus:ring-2 focus:ring-purple-600 outline-none"
                                  />
                                  <span className="text-[11px] text-gray-400">%</span>
                                </div>
                              </td>
                              <td className="py-3 px-4 text-right">
                                <button 
                                  onClick={() => handleSaveGradeRecord(record)}
                                  disabled={isSaving}
                                  className="bg-purple-600 hover:bg-purple-700 text-white font-bold text-[11px] px-3 py-1.5 rounded-lg shadow-sm transition-colors inline-flex items-center gap-1"
                                >
                                  {isSaving ? <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin"></div> : <><Save size={12} /> Save & Predict</>}
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ==================== TAB 3: COHORT ANALYTICS & RISK MATRIX ==================== */}
          {activeTab === 'analytics' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Risk Distribution Chart */}
                <div className="bg-[#F9F9FA] rounded-[32px] p-6 border border-gray-100 flex flex-col justify-between">
                  <div>
                    <h3 className="text-base font-bold text-gray-900 mb-1">Cohort Risk Distribution</h3>
                    <p className="text-xs text-gray-500 mb-4">ML predictive categorization of {students.length} students</p>
                    <div className="h-48 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={riskChartData}>
                          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" />
                          <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#6B7280' }} />
                          <YAxis tick={{ fontSize: 10, fill: '#6B7280' }} />
                          <RechartsTooltip />
                          <Bar dataKey="value" radius={[8, 8, 0, 0]}>
                            {riskChartData.map((entry, index) => (
                              <Cell key={`cell-${index}`} fill={entry.fill} />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                  <div className="flex justify-around pt-3 border-t border-gray-200 text-center">
                    <div>
                      <div className="text-xs text-gray-400 font-bold">Low Risk</div>
                      <div className="text-lg font-bold text-emerald-600">{summary['LOW RISK'] || 0}</div>
                    </div>
                    <div>
                      <div className="text-xs text-gray-400 font-bold">Medium Risk</div>
                      <div className="text-lg font-bold text-amber-500">{summary['MEDIUM RISK'] || 0}</div>
                    </div>
                    <div>
                      <div className="text-xs text-gray-400 font-bold">High Risk</div>
                      <div className="text-lg font-bold text-red-600">{summary['HIGH RISK'] || 0}</div>
                    </div>
                  </div>
                </div>

                {/* Department Matrix */}
                <div className="lg:col-span-2 bg-[#F9F9FA] rounded-[32px] p-6 border border-gray-100">
                  <h3 className="text-base font-bold text-gray-900 mb-1">Department Performance Matrix</h3>
                  <p className="text-xs text-gray-500 mb-4">Aggregated institutional metrics across enrolled branches</p>
                  
                  <div className="overflow-x-auto border border-gray-200 rounded-2xl bg-white">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-gray-50 text-gray-500 font-bold uppercase text-[10px]">
                        <tr>
                          <th className="py-3 px-4">Department</th>
                          <th className="py-3 px-4">Enrolled</th>
                          <th className="py-3 px-4">Avg CGPA</th>
                          <th className="py-3 px-4">Avg Attendance</th>
                          <th className="py-3 px-4">High Risk Students</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {Object.entries(departmentsMap).map(([dept, data]) => (
                          <tr key={dept} className="hover:bg-gray-50">
                            <td className="py-3 px-4 font-bold text-gray-900">{dept}</td>
                            <td className="py-3 px-4 font-semibold text-gray-700">{data.count}</td>
                            <td className="py-3 px-4 font-bold text-purple-700">{(data.totalCgpa / data.count).toFixed(2)}</td>
                            <td className="py-3 px-4 font-semibold text-gray-700">{(data.totalAtt / data.count).toFixed(1)}%</td>
                            <td className="py-3 px-4">
                              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                data.highRisk > 0 ? 'bg-red-100 text-red-700' : 'bg-emerald-100 text-emerald-700'
                              }`}>
                                {data.highRisk} at risk
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>

              {/* Risk Threshold Policy Panel (Section 4.3 — Separate from ML Model) */}
              {riskPolicy && (
                <div className="bg-[#F9F9FA] rounded-[32px] p-6 border border-gray-100">
                  <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 mb-4">
                    <div>
                      <h3 className="text-base font-bold text-gray-900">Academic Risk Threshold Policy (Decoupled from ML Regressor)</h3>
                      <p className="text-xs text-gray-500">Faculty can review and adjust risk rules here without retraining the Random Forest model</p>
                    </div>
                  </div>
                  <form onSubmit={handleSaveRiskPolicy} className="grid grid-cols-2 lg:grid-cols-6 gap-3 items-end">
                    <div>
                      <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">High Risk CGPA &lt;</label>
                      <input type="number" step="0.1" min="0" max="10" value={riskPolicy.high_risk_cgpa_below}
                        onChange={e => setRiskPolicy({ ...riskPolicy, high_risk_cgpa_below: parseFloat(e.target.value) })}
                        className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs font-bold" />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">High Backlogs &gt;</label>
                      <input type="number" min="0" max="10" value={riskPolicy.high_risk_backlogs_above}
                        onChange={e => setRiskPolicy({ ...riskPolicy, high_risk_backlogs_above: parseInt(e.target.value) })}
                        className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs font-bold" />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">Dropout Risk ≥ %</label>
                      <input type="number" step="1" min="0" max="100" value={riskPolicy.high_risk_dropout_prob_above}
                        onChange={e => setRiskPolicy({ ...riskPolicy, high_risk_dropout_prob_above: parseFloat(e.target.value) })}
                        className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs font-bold" />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">Med Risk CGPA &lt;</label>
                      <input type="number" step="0.1" min="0" max="10" value={riskPolicy.medium_risk_cgpa_below}
                        onChange={e => setRiskPolicy({ ...riskPolicy, medium_risk_cgpa_below: parseFloat(e.target.value) })}
                        className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs font-bold" />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">Med Attendance &lt; %</label>
                      <input type="number" step="1" min="0" max="100" value={riskPolicy.medium_risk_attendance_below}
                        onChange={e => setRiskPolicy({ ...riskPolicy, medium_risk_attendance_below: parseFloat(e.target.value) })}
                        className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs font-bold" />
                    </div>
                    <button type="submit" disabled={savingPolicy} className="bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs px-4 py-2 rounded-xl shadow-sm">
                      {savingPolicy ? 'Applying...' : 'Apply Policy'}
                    </button>
                  </form>
                </div>
              )}

              {/* At-Risk Priority Action List */}
              <div className="bg-[#F9F9FA] rounded-[32px] p-6 border border-gray-100">
                <div className="flex justify-between items-center mb-4">
                  <div>
                    <h3 className="text-base font-bold text-gray-900">Early Warning Priority Triage</h3>
                    <p className="text-xs text-gray-500">Students flagged by Random Forest model with Predicted CGPA &lt; 6.0 or Attendance &lt; 75%</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {students.filter(s => s.risk_level === 'HIGH RISK').map(s => (
                    <div key={s.id} className="bg-white p-5 rounded-2xl border border-red-100 shadow-sm flex flex-col justify-between">
                      <div>
                        <div className="flex justify-between items-start mb-2">
                          <span className="font-bold text-gray-900 text-xs">{s.name}</span>
                          <span className="bg-red-100 text-red-700 px-2 py-0.5 rounded-full text-[10px] font-bold">HIGH RISK</span>
                        </div>
                        <p className="text-[11px] text-gray-500 mb-3">{s.department} • Semester {s.current_semester || 6}</p>
                        
                        <div className="grid grid-cols-2 gap-2 text-center bg-gray-50 p-2.5 rounded-xl mb-3">
                          <div>
                            <div className="text-[10px] text-gray-400 font-bold">Current CGPA</div>
                            <div className="text-xs font-bold text-gray-800">{s.cgpa?.toFixed(2)}</div>
                          </div>
                          <div>
                            <div className="text-[10px] text-gray-400 font-bold">Predicted CGPA</div>
                            <div className="text-xs font-bold text-red-600">{s.predicted_cgpa?.toFixed(2)}</div>
                          </div>
                        </div>
                      </div>

                      <div className="flex gap-2 pt-2 border-t border-gray-100">
                        <button 
                          onClick={() => openInterventionModal(s)}
                          className="flex-1 bg-purple-600 text-white font-bold py-1.5 rounded-lg text-xs hover:bg-purple-700 transition-colors flex items-center justify-center gap-1"
                        >
                          <Plus size={12}/> Intervene
                        </button>
                        <button 
                          onClick={() => {
                            setActiveTab('gradebook');
                            handleSelectGradebookStudent(s);
                          }}
                          className="flex-1 bg-gray-100 text-gray-700 font-bold py-1.5 rounded-lg text-xs hover:bg-gray-200 transition-colors flex items-center justify-center gap-1"
                        >
                          <Edit size={12}/> Grades
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ==================== TAB 4: CURRICULUM CATALOG ==================== */}
          {activeTab === 'curriculum' && (
            <div className="space-y-6">
              <div className="bg-[#F9F9FA] rounded-[32px] p-6 lg:p-7 border border-gray-100">
                <div className="flex justify-between items-center mb-6">
                  <div>
                    <h3 className="text-lg font-bold text-gray-900">Curriculum & Institutional Course Catalog</h3>
                    <p className="text-xs text-gray-500">Master database of 15 university subjects evaluated across semesters 1 to 5</p>
                  </div>
                  <button 
                    onClick={() => setIsAddSubjectOpen(true)}
                    className="bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs px-4 py-2 rounded-xl shadow-sm flex items-center gap-1.5 transition-colors"
                  >
                    <Plus size={15} /> Add New Course
                  </button>
                </div>

                {loadingSubjects ? (
                  <div className="py-12 flex justify-center"><div className="w-8 h-8 border-4 border-purple-600 border-t-transparent rounded-full animate-spin"></div></div>
                ) : (
                  <div className="overflow-x-auto border border-gray-200 rounded-2xl bg-white">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-gray-50 text-gray-500 font-bold uppercase text-[10px]">
                        <tr>
                          <th className="py-3 px-4">Semester</th>
                          <th className="py-3 px-4">Course Code</th>
                          <th className="py-3 px-4">Course Title</th>
                          <th className="py-3 px-4">Credits</th>
                          <th className="py-3 px-4">Academic Domain</th>
                          <th className="py-3 px-4 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {subjects.map(sub => (
                          <tr key={sub.id} className="hover:bg-gray-50">
                            <td className="py-3 px-4 font-bold text-gray-600">Semester {sub.semester}</td>
                            <td className="py-3 px-4 font-mono font-bold text-purple-700">{sub.code}</td>
                            <td className="py-3 px-4 font-bold text-gray-900">{sub.name}</td>
                            <td className="py-3 px-4 font-semibold text-gray-600">{sub.credits} Credits</td>
                            <td className="py-3 px-4">
                              <span className="bg-gray-100 text-gray-700 px-2.5 py-1 rounded-full text-[10px] font-semibold">
                                {sub.category}
                              </span>
                            </td>
                            <td className="py-3 px-4 text-right">
                              <button 
                                onClick={() => handleDeleteSubject(sub.id)}
                                className="text-gray-400 hover:text-red-600 p-1.5 rounded-lg hover:bg-red-50 transition-colors"
                                title="Remove course"
                              >
                                <Trash2 size={14} />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ==================== TAB 5: COUNSELING & INTERVENTION AUDIT LOG ==================== */}
          {activeTab === 'counseling' && (
            <div className="space-y-6">
              <div className="bg-[#F9F9FA] rounded-[32px] p-6 lg:p-7 border border-gray-100">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
                  <div>
                    <h3 className="text-lg font-bold text-gray-900">Academic Counseling Master Ledger</h3>
                    <p className="text-xs text-gray-500">Centralized university audit timeline of all faculty remedial interventions</p>
                  </div>

                  <div className="flex items-center gap-3 w-full sm:w-auto">
                    <div className="relative flex-1 sm:w-64">
                      <Search size={15} className="absolute left-3 top-2.5 text-gray-400" />
                      <input 
                        value={counselingSearch} onChange={e => setCounselingSearch(e.target.value)}
                        placeholder="Search student, faculty, notes..."
                        className="w-full bg-white border border-gray-200 rounded-xl pl-9 pr-3 py-1.5 text-xs outline-none focus:ring-2 focus:ring-[#9333EA]"
                      />
                      {counselingSearch && (
                        <button onClick={() => setCounselingSearch('')} className="absolute right-2.5 top-2.5 text-gray-400 hover:text-gray-600">
                          <X size={13} />
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {loadingAllInterventions ? (
                  <div className="py-12 flex justify-center"><div className="w-8 h-8 border-4 border-purple-600 border-t-transparent rounded-full animate-spin"></div></div>
                ) : (
                  <div className="space-y-3">
                    {filteredInterventions.map(int => (
                      <div key={int.id} className="bg-white p-4 rounded-2xl border border-gray-100 shadow-sm flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                        <div className="flex items-start gap-3">
                          <div className="w-9 h-9 bg-purple-100 text-purple-700 rounded-full flex items-center justify-center shrink-0 mt-0.5">
                            <UserIcon size={16} />
                          </div>
                          <div>
                            <div className="flex items-center gap-2 flex-wrap mb-1">
                              <span className="font-bold text-gray-900 text-xs">{int.student_name}</span>
                              {int.student_reg && <span className="text-[10px] font-mono text-gray-500">({int.student_reg})</span>}
                              <span className="text-[10px] text-gray-400">{int.student_dept}</span>
                              <span className="text-[10px] bg-purple-50 text-purple-700 px-2 py-0.5 rounded-full font-bold">
                                Advisor: {int.faculty_name}
                              </span>
                              <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                                int.status === 'Resolved' ? 'bg-emerald-100 text-emerald-700' :
                                int.status === 'Follow-Up Required' ? 'bg-amber-100 text-amber-800' :
                                'bg-blue-100 text-blue-700'
                              }`}>
                                {int.status || 'Open'}
                              </span>
                            </div>
                            <p className="text-xs text-gray-700 leading-relaxed">{int.notes}</p>
                          </div>
                        </div>
                        <div className="text-[10px] text-gray-400 font-semibold whitespace-nowrap md:text-right shrink-0">
                          {int.date_logged}
                        </div>
                      </div>
                    ))}
                    {filteredInterventions.length === 0 && (
                      <div className="py-12 text-center text-gray-400 text-xs">No counseling records found matching search.</div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// Helper rounding function
function roundNumber(num, dec = 2) {
  return Number(Math.round(num + 'e' + dec) + 'e-' + dec);
}

const PrivateRoute = ({ children, allowedRoles }) => {
  const { user, loading } = useContext(AuthContext);
  if (loading) return <div className="min-h-screen bg-[#F5F6FA] flex items-center justify-center"><div className="w-10 h-10 border-4 border-[#9333EA] border-t-transparent rounded-full animate-spin"></div></div>;
  if (!user) return <Navigate to="/" />;
  if (allowedRoles && !allowedRoles.includes(user.role)) return <Navigate to={getRoleLandingRoute(user.role)} />;
  return children;
};

const App = () => {
  const InstitutionalPortalWrapper = () => {
    const { user } = useContext(AuthContext);
    return (
      <InstitutionDashboard
        user={user}
        apiUrl={API_URL}
        Sidebar={Sidebar}
        TopHeader={TopHeader}
        SettingsModal={SettingsModal}
        NotificationDrawer={NotificationDrawer}
      />
    );
  };

  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/" element={<Login />} />
          <Route path="/student" element={
            <PrivateRoute allowedRoles={['student']}>
              <StudentDashboard />
            </PrivateRoute>
          } />
          <Route path="/teacher" element={
            <PrivateRoute allowedRoles={['faculty']}>
              <FacultyDashboard />
            </PrivateRoute>
          } />
          <Route path="/faculty" element={
            <PrivateRoute allowedRoles={['faculty']}>
              <FacultyDashboard />
            </PrivateRoute>
          } />
          <Route path="/institution" element={
            <PrivateRoute allowedRoles={['admin']}>
              <InstitutionalPortalWrapper />
            </PrivateRoute>
          } />
          <Route path="*" element={<Navigate to="/" />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
};

export default App;
