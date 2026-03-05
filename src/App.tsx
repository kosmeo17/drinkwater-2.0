/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { 
  Droplets, 
  Plus, 
  History as HistoryIcon, 
  Settings, 
  Trash2, 
  Bell, 
  BellOff,
  CheckCircle2,
  AlertCircle,
  X
} from 'lucide-react';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  Cell
} from 'recharts';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { motion, AnimatePresence } from 'motion/react';

// --- Types ---
interface DailyIntake {
  date: string; // YYYY-MM-DD
  amount: number;
  goal: number;
}

interface ReminderSettings {
  enabled: boolean;
  frequency: number; // minutes
}

// --- Constants ---
const DEFAULT_GOAL = 2000;
const QUICK_ADD_AMOUNTS = [200, 350, 500];
const REMINDER_OPTIONS = [30, 60, 90];

// --- Utilities ---
function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const getTodayString = () => {
  const now = new Date();
  return now.toISOString().split('T')[0];
};

// --- Components ---

const Cup = ({ filled }: { filled: boolean; key?: React.Key }) => (
  <div className="flex flex-col items-center gap-1">
    <div className={cn(
      "w-8 h-10 rounded-b-lg border-2 relative overflow-hidden transition-all duration-500",
      filled ? "border-blue-500 bg-blue-50" : "border-slate-200 bg-white"
    )}>
      <motion.div
        initial={false}
        animate={{ height: filled ? '100%' : '0%' }}
        className="absolute bottom-0 left-0 right-0 bg-blue-500"
      />
      {/* Cup handle */}
      <div className={cn(
        "absolute -right-1.5 top-2 w-2 h-4 border-2 border-l-0 rounded-r-md transition-colors duration-500",
        filled ? "border-blue-500" : "border-slate-200"
      )} />
    </div>
  </div>
);

interface ToastProps {
  message: string;
  type: 'success' | 'info' | 'error';
  onClose: () => void;
  key?: React.Key;
}

const Toast = ({ message, type, onClose }: ToastProps) => (
  <motion.div
    initial={{ opacity: 0, y: 50, scale: 0.9 }}
    animate={{ opacity: 1, y: 0, scale: 1 }}
    exit={{ opacity: 0, y: 20, scale: 0.9 }}
    className={cn(
      "fixed bottom-6 right-6 z-50 flex items-center gap-3 px-4 py-3 rounded-xl shadow-lg border",
      type === 'success' && "bg-emerald-50 border-emerald-200 text-emerald-800",
      type === 'info' && "bg-blue-50 border-blue-200 text-blue-800",
      type === 'error' && "bg-red-50 border-red-200 text-red-800"
    )}
  >
    {type === 'success' && <CheckCircle2 className="w-5 h-5" />}
    {type === 'info' && <Bell className="w-5 h-5" />}
    {type === 'error' && <AlertCircle className="w-5 h-5" />}
    <span className="font-medium">{message}</span>
    <button onClick={onClose} className="p-1 hover:bg-black/5 rounded-full transition-colors">
      <X className="w-4 h-4" />
    </button>
  </motion.div>
);

export default function App() {
  // --- State ---
  const [todayIntake, setTodayIntake] = useState<number>(0);
  const [goal, setGoal] = useState<number>(DEFAULT_GOAL);
  const [history, setHistory] = useState<DailyIntake[]>([]);
  const [reminders, setReminders] = useState<ReminderSettings>({ enabled: false, frequency: 60 });
  const [customAmount, setCustomAmount] = useState<string>('');
  const [toasts, setToasts] = useState<{ id: number; message: string; type: 'success' | 'info' | 'error' }[]>([]);
  const [drops, setDrops] = useState<{ id: number; x: number }[]>([]);
  
  const reminderIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const progressAreaRef = useRef<HTMLDivElement>(null);

  // --- Initialization & Persistence ---
  useEffect(() => {
    const savedIntake = localStorage.getItem('todayIntake');
    const savedGoal = localStorage.getItem('goal');
    const savedHistory = localStorage.getItem('history');
    const savedReminders = localStorage.getItem('reminders');
    const lastDate = localStorage.getItem('lastDate');

    if (savedGoal) setGoal(Number(savedGoal));
    if (savedHistory) setHistory(JSON.parse(savedHistory));
    if (savedReminders) setReminders(JSON.parse(savedReminders));

    const today = getTodayString();
    if (lastDate !== today) {
      // Day changed
      if (lastDate && savedIntake) {
        // Save previous day to history
        const prevHistory = JSON.parse(savedHistory || '[]');
        const newHistoryEntry: DailyIntake = {
          date: lastDate,
          amount: Number(savedIntake),
          goal: Number(savedGoal || DEFAULT_GOAL)
        };
        const updatedHistory = [newHistoryEntry, ...prevHistory].slice(0, 30); // Keep 30 days
        setHistory(updatedHistory);
        localStorage.setItem('history', JSON.stringify(updatedHistory));
      }
      setTodayIntake(0);
      localStorage.setItem('todayIntake', '0');
      localStorage.setItem('lastDate', today);
    } else {
      if (savedIntake) setTodayIntake(Number(savedIntake));
    }

    // Periodic check for day change (every minute)
    const dayCheckInterval = setInterval(() => {
      const today = getTodayString();
      const currentLastDate = localStorage.getItem('lastDate');
      if (currentLastDate && currentLastDate !== today) {
        // Day changed while app was open
        const currentIntake = localStorage.getItem('todayIntake');
        const currentGoal = localStorage.getItem('goal');
        const currentHistory = JSON.parse(localStorage.getItem('history') || '[]');
        
        const newHistoryEntry: DailyIntake = {
          date: currentLastDate,
          amount: Number(currentIntake || 0),
          goal: Number(currentGoal || DEFAULT_GOAL)
        };
        
        const updatedHistory = [newHistoryEntry, ...currentHistory].slice(0, 30);
        setHistory(updatedHistory);
        setTodayIntake(0);
        
        localStorage.setItem('history', JSON.stringify(updatedHistory));
        localStorage.setItem('todayIntake', '0');
        localStorage.setItem('lastDate', today);
        
        addToast("New day! Your progress has been saved to history.", 'info');
      }
    }, 60000);

    return () => clearInterval(dayCheckInterval);
  }, []);

  useEffect(() => {
    localStorage.setItem('todayIntake', todayIntake.toString());
  }, [todayIntake]);

  useEffect(() => {
    localStorage.setItem('goal', goal.toString());
  }, [goal]);

  useEffect(() => {
    localStorage.setItem('reminders', JSON.stringify(reminders));
  }, [reminders]);

  // --- Actions ---
  const addIntake = (amount: number) => {
    if (amount <= 0) return;
    setTodayIntake(prev => prev + amount);
    addToast(`加水成功 +${amount}ml`, 'success');
    
    // Trigger drop animation
    const id = Date.now();
    const x = Math.random() * 80 + 10; // Random horizontal position 10-90%
    setDrops(prev => [...prev, { id, x }]);
    setTimeout(() => {
      setDrops(prev => prev.filter(d => d.id !== id));
    }, 1000);
  };

  const handleCustomAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const amount = parseInt(customAmount);
    if (!isNaN(amount) && amount >= 50 && amount <= 2000) {
      addIntake(amount);
      setCustomAmount('');
    } else {
      addToast("请输入 50 到 2000ml 之间的数值", 'error');
    }
  };

  const resetToday = () => {
    if (confirm("确定要重置今天的饮水量吗？")) {
      setTodayIntake(0);
      addToast("今日饮水量已重置", 'info');
    }
  };

  const clearHistory = () => {
    if (confirm("确定要清除所有历史记录吗？")) {
      setHistory([]);
      localStorage.setItem('history', JSON.stringify([]));
      addToast("历史记录已清除", 'info');
    }
  };

  const addToast = (message: string, type: 'success' | 'info' | 'error' = 'info') => {
    const id = Date.now();
    setToasts(prev => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 3000);
  };

  // --- Reminders ---
  const requestNotificationPermission = async () => {
    if (!("Notification" in window)) return false;
    if (Notification.permission === "granted") return true;
    const permission = await Notification.requestPermission();
    return permission === "granted";
  };

  const triggerReminder = useCallback(() => {
    const message = "Time to drink some water! Stay hydrated. 💧";
    if (Notification.permission === "granted") {
      new Notification("Hydration Reminder", { body: message, icon: "/favicon.ico" });
    } else {
      addToast(message, 'info');
    }
  }, []);

  useEffect(() => {
    if (reminderIntervalRef.current) {
      clearInterval(reminderIntervalRef.current);
    }

    if (reminders.enabled) {
      reminderIntervalRef.current = setInterval(() => {
        triggerReminder();
      }, reminders.frequency * 60 * 1000);
    }

    return () => {
      if (reminderIntervalRef.current) clearInterval(reminderIntervalRef.current);
    };
  }, [reminders, triggerReminder]);

  const toggleReminders = async () => {
    if (!reminders.enabled) {
      const granted = await requestNotificationPermission();
      if (!granted) {
        addToast("Notifications not allowed. Using in-app reminders instead.", 'info');
      }
    }
    setReminders(prev => ({ ...prev, enabled: !prev.enabled }));
  };

  // --- Derived Data ---
  const progress = Math.min((todayIntake / goal) * 100, 100);
  const chartData = [...history.slice(0, 6).reverse(), {
    date: 'Today',
    amount: todayIntake,
    goal: goal
  }].map(d => ({
    name: d.date === getTodayString() ? 'Today' : d.date.split('-').slice(1).join('/'),
    amount: d.amount,
    goal: d.goal,
    fullDate: d.date
  }));

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans selection:bg-blue-100">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-5xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-10 h-10 bg-blue-600 rounded-xl flex items-center justify-center text-white shadow-lg shadow-blue-200">
              <Droplets className="w-6 h-6" />
            </div>
            <h1 className="text-xl font-bold tracking-tight text-slate-800">HydroFlow</h1>
          </div>
          <div className="text-sm font-medium text-slate-500">
            {new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })}
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
        
        {/* Left Column: Today's Progress */}
        <div className="lg:col-span-7 space-y-8">
          <section className="bg-white rounded-3xl shadow-sm border border-slate-200 p-8 relative overflow-hidden">
            <div className="relative z-10">
              <div className="flex justify-between items-start mb-6">
                <div>
                  <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-400 mb-1">今日饮水量</h2>
                  <div className="flex items-baseline gap-2">
                    <span className="text-5xl font-black text-slate-900">{todayIntake}</span>
                    <span className="text-xl font-medium text-slate-400">/ {goal} ml</span>
                  </div>
                </div>
                <button 
                  onClick={resetToday}
                  className="p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-xl transition-all"
                  title="重置今日"
                >
                  <Trash2 className="w-5 h-5" />
                </button>
              </div>

              {/* Progress Bar & Animation Area */}
              <div className="space-y-3 mb-8 relative" ref={progressAreaRef}>
                {/* Water Drops */}
                <div className="absolute inset-0 pointer-events-none z-20 overflow-hidden">
                  {drops.map(drop => (
                    <div
                      key={drop.id}
                      className="absolute top-0 animate-water-drop"
                      style={{ left: `${drop.x}%` }}
                    >
                      <Droplets className="w-6 h-6 text-blue-400 fill-blue-400" />
                    </div>
                  ))}
                </div>

                <div className="h-4 w-full bg-slate-100 rounded-full overflow-hidden relative z-10">
                  <motion.div 
                    initial={{ width: 0 }}
                    animate={{ width: `${progress}%` }}
                    transition={{ type: 'spring', stiffness: 50, damping: 20 }}
                    className={cn(
                      "h-full transition-colors duration-500",
                      progress >= 100 ? "bg-emerald-500" : "bg-blue-600"
                    )}
                  />
                </div>
                <div className="flex justify-between text-sm font-bold">
                  <span className={cn(progress >= 100 ? "text-emerald-600" : "text-blue-600")}>
                    已完成 {Math.round(progress)}%
                  </span>
                  {progress >= 100 && (
                    <span className="text-emerald-600 flex items-center gap-1">
                      <CheckCircle2 className="w-4 h-4" /> 🎉 达标啦！今天很棒！
                    </span>
                  )}
                </div>
              </div>

              {/* 8 Cups Grid */}
              <div className="mb-8 p-6 bg-slate-50 rounded-2xl border border-slate-100">
                <div className="grid grid-cols-4 sm:grid-cols-8 gap-4 mb-3">
                  {Array.from({ length: 8 }).map((_, i) => (
                    <Cup key={i} filled={todayIntake >= ((i + 1) / 8) * goal} />
                  ))}
                </div>
                <div className="text-center text-sm font-bold text-slate-500">
                  完成 {Math.floor((todayIntake / (goal / 8)))} / 8 杯
                </div>
              </div>

              {/* Quick Add */}
              <div className="grid grid-cols-3 gap-4 mb-8">
                {QUICK_ADD_AMOUNTS.map(amount => (
                  <button
                    key={amount}
                    onClick={() => addIntake(amount)}
                    className="flex flex-col items-center justify-center p-4 rounded-2xl border border-slate-200 hover:border-blue-400 hover:bg-blue-50 transition-all group"
                  >
                    <Plus className="w-5 h-5 text-slate-400 group-hover:text-blue-600 mb-1" />
                    <span className="font-bold text-slate-700">{amount}ml</span>
                  </button>
                ))}
              </div>

              {/* Custom Add */}
              <form onSubmit={handleCustomAdd} className="flex gap-3">
                <div className="relative flex-1">
                  <input
                    type="number"
                    value={customAmount}
                    onChange={(e) => setCustomAmount(e.target.value)}
                    placeholder="自定义水量 (ml)"
                    className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                    min="50"
                    max="2000"
                  />
                  <span className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 font-medium pointer-events-none">ml</span>
                </div>
                <button
                  type="submit"
                  className="px-6 py-3 bg-slate-900 text-white font-bold rounded-xl hover:bg-slate-800 transition-all active:scale-95"
                >
                  添加
                </button>
              </form>
            </div>

            {/* Decorative Background Element */}
            <div className="absolute -right-12 -bottom-12 opacity-[0.03] pointer-events-none">
              <Droplets className="w-64 h-64 text-blue-600" />
            </div>
          </section>

          {/* Goal Settings */}
          <section className="bg-white rounded-3xl shadow-sm border border-slate-200 p-6">
            <div className="flex items-center gap-3 mb-4">
              <Settings className="w-5 h-5 text-slate-400" />
              <h3 className="font-bold text-slate-800">每日目标设置</h3>
            </div>
            <div className="flex items-center gap-4">
              <input
                type="range"
                min="1000"
                max="5000"
                step="100"
                value={goal}
                onChange={(e) => setGoal(Number(e.target.value))}
                className="flex-1 h-2 bg-slate-100 rounded-lg appearance-none cursor-pointer accent-blue-600"
              />
              <div className="min-w-[80px] text-right font-black text-xl text-blue-600">
                {goal}ml
              </div>
            </div>
            <p className="text-xs text-slate-400 mt-2">建议每日饮水量为 2000-3000ml，具体取决于活动量。</p>
          </section>
        </div>

        {/* Right Column: History & Reminders */}
        <div className="lg:col-span-5 space-y-8">
          
          {/* Reminders Card */}
          <section className="bg-white rounded-3xl shadow-sm border border-slate-200 p-6">
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-3">
                <div className={cn(
                  "p-2 rounded-lg",
                  reminders.enabled ? "bg-blue-50 text-blue-600" : "bg-slate-50 text-slate-400"
                )}>
                  {reminders.enabled ? <Bell className="w-5 h-5" /> : <BellOff className="w-5 h-5" />}
                </div>
                <h3 className="font-bold text-slate-800">智能提醒</h3>
              </div>
              <button
                onClick={toggleReminders}
                className={cn(
                  "relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none",
                  reminders.enabled ? "bg-blue-600" : "bg-slate-200"
                )}
              >
                <span className={cn(
                  "inline-block h-4 w-4 transform rounded-full bg-white transition-transform",
                  reminders.enabled ? "translate-x-6" : "translate-x-1"
                )} />
              </button>
            </div>

            {reminders.enabled && (
              <div className="space-y-4 animate-in fade-in slide-in-from-top-2 duration-300">
                <p className="text-sm text-slate-500">提醒我喝水，每隔：</p>
                <div className="flex gap-2">
                  {REMINDER_OPTIONS.map(mins => (
                    <button
                      key={mins}
                      onClick={() => setReminders(prev => ({ ...prev, frequency: mins }))}
                      className={cn(
                        "flex-1 py-2 rounded-xl text-sm font-bold border transition-all",
                        reminders.frequency === mins 
                          ? "bg-blue-600 border-blue-600 text-white shadow-md shadow-blue-100" 
                          : "bg-white border-slate-200 text-slate-600 hover:border-blue-200"
                      )}
                    >
                      {mins}分钟
                    </button>
                  ))}
                </div>
              </div>
            )}
          </section>

          {/* History Chart Card */}
          <section className="bg-white rounded-3xl shadow-sm border border-slate-200 p-6">
            <div className="flex items-center gap-3 mb-6">
              <HistoryIcon className="w-5 h-5 text-slate-400" />
              <h3 className="font-bold text-slate-800">7日活动趋势</h3>
            </div>
            
            <div className="h-48 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis 
                    dataKey="name" 
                    axisLine={false} 
                    tickLine={false} 
                    tick={{ fontSize: 10, fill: '#94a3b8', fontWeight: 600 }}
                    dy={10}
                  />
                  <YAxis 
                    axisLine={false} 
                    tickLine={false} 
                    tick={{ fontSize: 10, fill: '#94a3b8' }}
                  />
                  <Tooltip 
                    cursor={{ fill: '#f8fafc' }}
                    contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)', fontSize: '12px' }}
                  />
                  <Bar dataKey="amount" radius={[4, 4, 0, 0]}>
                    {chartData.map((entry, index) => (
                      <Cell 
                        key={`cell-${index}`} 
                        fill={entry.amount >= entry.goal ? '#10b981' : '#3b82f6'} 
                        fillOpacity={entry.name === 'Today' ? 1 : 0.6}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>

          {/* History List Card */}
          <section className="bg-white rounded-3xl shadow-sm border border-slate-200 p-6">
            <div className="flex items-center justify-between mb-6">
              <h3 className="font-bold text-slate-800">最近记录</h3>
              {history.length > 0 && (
                <button 
                  onClick={clearHistory}
                  className="text-xs font-bold text-slate-400 hover:text-red-500 transition-colors"
                >
                  清除全部
                </button>
              )}
            </div>

            <div className="space-y-3">
              {history.length === 0 ? (
                <div className="py-8 text-center">
                  <div className="w-12 h-12 bg-slate-50 rounded-full flex items-center justify-center mx-auto mb-3">
                    <HistoryIcon className="w-6 h-6 text-slate-300" />
                  </div>
                  <p className="text-sm text-slate-400">暂无记录，开始喝水吧！</p>
                </div>
              ) : (
                history.slice(0, 7).map((entry, idx) => (
                  <div key={idx} className="flex items-center justify-between p-3 rounded-2xl bg-slate-50 border border-slate-100">
                    <div>
                      <div className="text-sm font-bold text-slate-700">
                        {new Date(entry.date).toLocaleDateString('zh-CN', { month: 'short', day: 'numeric' })}
                      </div>
                      <div className="text-xs text-slate-400">{entry.amount} / {entry.goal} ml</div>
                    </div>
                    {entry.amount >= entry.goal ? (
                      <div className="px-2 py-1 bg-emerald-100 text-emerald-700 text-[10px] font-black uppercase tracking-wider rounded-lg">
                        已达标
                      </div>
                    ) : (
                      <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                        {Math.round((entry.amount / entry.goal) * 100)}%
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      </main>

      {/* Toasts */}
      <AnimatePresence>
        {toasts.map(toast => (
          <Toast 
            key={toast.id} 
            message={toast.message} 
            type={toast.type} 
            onClose={() => setToasts(prev => prev.filter(t => t.id !== toast.id))} 
          />
        ))}
      </AnimatePresence>

      {/* Footer */}
      <footer className="max-w-5xl mx-auto px-4 py-12 text-center">
        <p className="text-sm text-slate-400 font-medium italic">"Water is the driving force of all nature." — Leonardo da Vinci</p>
      </footer>
    </div>
  );
}
