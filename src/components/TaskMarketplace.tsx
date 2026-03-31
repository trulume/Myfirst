import React, { useState, useEffect } from 'react';
import { UserProfile, Task, Submission } from '../types';
import { db, logAuditAction, handleFirestoreError, OperationType } from '../firebase';
import { collection, query, where, onSnapshot, addDoc, doc, updateDoc, increment, orderBy } from 'firebase/firestore';
import { motion, AnimatePresence } from 'motion/react';
import { Plus, Search, Filter, DollarSign, Clock, CheckCircle, X, Send, AlertCircle, MapPin } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { useSettings } from '../context/SettingsContext';

interface TaskMarketplaceProps {
  user: UserProfile;
}

export default function TaskMarketplace({ user }: TaskMarketplaceProps) {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [submissionContent, setSubmissionContent] = useState('');
  const [submissionDocUrl, setSubmissionDocUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [userRegion, setUserRegion] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [error, setError] = useState<string | null>(null);
  const { settings } = useSettings();

  // New Task Form
  const [newTask, setNewTask] = useState({
    title: '',
    description: '',
    instructions: '',
    payment: 0,
    deadline: '',
    region: 'Global'
  });

  useEffect(() => {
    // Fetch user region from API
    fetch('/api/region')
      .then(res => res.json())
      .then(data => setUserRegion(data.region))
      .catch(() => setUserRegion('Global'));

    const q = query(collection(db, 'tasks'), where('status', '==', 'active'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const taskList = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Task));
      // Sort in memory to avoid composite index issues
      taskList.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      setTasks(taskList);
      setLoading(false);
    }, (err) => {
      setError(handleFirestoreError(err, OperationType.GET, 'tasks'));
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!settings.features.taskPosting) return setError('Task posting is currently disabled.');
    if (user.role === 'user') return setError('You must be verified to post tasks.');
    if (user.walletBalance < newTask.payment) return setError('Insufficient funds in wallet.');

    try {
      const taskData = {
        ...newTask,
        creatorId: user.uid,
        status: 'active',
        createdAt: new Date().toISOString(),
        submissionsCount: 0
      };
      await addDoc(collection(db, 'tasks'), taskData);
      // Deduct from wallet (escrow)
      await updateDoc(doc(db, 'users', user.uid), {
        walletBalance: increment(-newTask.payment)
      });
      await logAuditAction(user.uid, 'TASK_CREATED', `User created task: ${newTask.title}`);
      setShowCreateModal(false);
      setNewTask({ title: '', description: '', instructions: '', payment: 0, deadline: '', region: 'Global' });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'tasks/users');
    }
  };

  const handleSubmitTask = async () => {
    if (!selectedTask || !submissionContent) return;
    setError(null);
    if (!settings.features.taskSubmissions) return setError('Task submissions are currently disabled.');
    setSubmitting(true);
    try {
      const submission = {
        taskId: selectedTask.id,
        workerId: user.uid,
        creatorId: selectedTask.creatorId, // Added for easier querying
        content: submissionContent,
        documentUrl: submissionDocUrl,
        status: 'pending',
        payment: selectedTask.payment,
        createdAt: new Date().toISOString(),
      };
      await addDoc(collection(db, 'submissions'), submission);
      await logAuditAction(user.uid, 'TASK_SUBMITTED', `User submitted work for task: ${selectedTask.id}`);
      setSelectedTask(null);
      setSubmissionContent('');
      setSubmissionDocUrl('');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'submissions');
    } finally {
      setSubmitting(false);
    }
  };

  const filteredTasks = tasks.filter(task => {
    const matchesSearch = task.title.toLowerCase().includes(searchQuery.toLowerCase()) || 
                         task.description.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesRegion = task.region === 'Global' || task.region === userRegion;
    return matchesSearch && matchesRegion;
  });

  return (
    <div className="space-y-8">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-zinc-900">Marketplace</h1>
          <p className="text-zinc-500 mt-1">Find tasks that match your skills and earn {settings.general.currency}. Region: <span className="font-bold text-zinc-900">{userRegion || 'Detecting...'}</span></p>
        </div>
        <div className="flex items-center gap-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" size={18} />
            <input 
              type="text" 
              placeholder="Search tasks..." 
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="pl-10 pr-4 py-2 bg-white border border-zinc-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-zinc-900 transition-all w-full md:w-64"
            />
          </div>
          {(user.role === 'verified' || user.role === 'admin' || user.role === 'superadmin') && settings.features.taskPosting && (
            <button 
              onClick={() => setShowCreateModal(true)}
              className="flex items-center gap-2 px-4 py-2 bg-zinc-900 text-white rounded-xl text-sm font-bold hover:bg-zinc-800 transition-all shadow-lg shadow-zinc-200"
            >
              <Plus size={18} />
              Post Task
            </button>
          )}
        </div>
      </header>

      {error && (
        <div className="p-4 bg-red-50 border border-red-100 rounded-2xl flex items-center gap-3 text-red-600">
          <AlertCircle size={20} />
          <p className="text-sm font-bold">{error}</p>
          <button onClick={() => setError(null)} className="ml-auto text-xs font-bold uppercase tracking-widest">Dismiss</button>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredTasks.map((task) => (
          <motion.div
            key={task.id}
            whileHover={{ y: -5 }}
            className="bg-white p-6 rounded-3xl border border-zinc-100 shadow-xl shadow-zinc-200/50 flex flex-col"
          >
            <div className="flex items-start justify-between mb-4">
              <div className="p-3 bg-zinc-50 rounded-2xl text-zinc-900">
                <DollarSign size={24} />
              </div>
              <div className="text-right">
                <p className="text-2xl font-bold text-zinc-900">{settings.general.currencySymbol}{task.payment.toFixed(2)}</p>
                <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest">Reward</p>
              </div>
            </div>
            
            <h3 className="text-lg font-bold text-zinc-900 mb-2">{task.title}</h3>
            <p className="text-sm text-zinc-500 line-clamp-3 mb-6 flex-1">{task.description}</p>
            
            <div className="space-y-2 mb-6">
              <div className="flex items-center gap-2 text-xs text-zinc-400 font-medium">
                <Clock size={14} />
                {formatDistanceToNow(new Date(task.deadline), { addSuffix: true })}
              </div>
              <div className="flex items-center gap-2 text-xs text-zinc-400 font-medium">
                <MapPin size={14} />
                Region: {task.region}
              </div>
            </div>

            <button 
              onClick={() => setSelectedTask(task)}
              className="w-full py-3 bg-zinc-50 text-zinc-900 rounded-xl font-bold hover:bg-zinc-900 hover:text-white transition-all"
            >
              View Details
            </button>
          </motion.div>
        ))}
      </div>

      {/* Create Task Modal */}
      <AnimatePresence>
        {showCreateModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-900/40 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white w-full max-w-2xl rounded-3xl shadow-2xl overflow-hidden"
            >
              <div className="p-8 border-b border-zinc-100 flex items-center justify-between">
                <h2 className="text-xl font-bold text-zinc-900">Create New Task</h2>
                <button onClick={() => setShowCreateModal(false)} className="p-2 hover:bg-zinc-100 rounded-xl transition-colors">
                  <X size={20} />
                </button>
              </div>
              <form onSubmit={handleCreateTask} className="p-8 space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="md:col-span-2">
                    <label className="block text-xs font-bold text-zinc-500 uppercase tracking-widest mb-1">Task Title</label>
                    <input 
                      type="text" 
                      required
                      value={newTask.title}
                      onChange={e => setNewTask({...newTask, title: e.target.value})}
                      className="w-full px-4 py-3 bg-zinc-50 border border-zinc-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-zinc-900"
                      placeholder="e.g. Data Entry for 500 Records"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-zinc-500 uppercase tracking-widest mb-1">Payment ({settings.general.currencySymbol})</label>
                    <input 
                      type="number" 
                      required
                      value={newTask.payment}
                      onChange={e => setNewTask({...newTask, payment: parseFloat(e.target.value)})}
                      className="w-full px-4 py-3 bg-zinc-50 border border-zinc-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-zinc-900"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-zinc-500 uppercase tracking-widest mb-1">Deadline</label>
                    <input 
                      type="datetime-local" 
                      required
                      value={newTask.deadline}
                      onChange={e => setNewTask({...newTask, deadline: e.target.value})}
                      className="w-full px-4 py-3 bg-zinc-50 border border-zinc-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-zinc-900"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-zinc-500 uppercase tracking-widest mb-1">Region Restriction</label>
                    <select 
                      value={newTask.region}
                      onChange={e => setNewTask({...newTask, region: e.target.value})}
                      className="w-full px-4 py-3 bg-zinc-50 border border-zinc-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-zinc-900"
                    >
                      <option value="Global">Global</option>
                      <option value="US">United States</option>
                      <option value="EU">Europe</option>
                      <option value="AS">Asia</option>
                    </select>
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-xs font-bold text-zinc-500 uppercase tracking-widest mb-1">Description</label>
                    <textarea 
                      required
                      value={newTask.description}
                      onChange={e => setNewTask({...newTask, description: e.target.value})}
                      className="w-full px-4 py-3 bg-zinc-50 border border-zinc-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-zinc-900 h-24"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-xs font-bold text-zinc-500 uppercase tracking-widest mb-1">Instructions for Worker</label>
                    <textarea 
                      required
                      value={newTask.instructions}
                      onChange={e => setNewTask({...newTask, instructions: e.target.value})}
                      className="w-full px-4 py-3 bg-zinc-50 border border-zinc-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-zinc-900 h-24"
                    />
                  </div>
                </div>
                <div className="flex justify-end gap-3">
                  <button type="button" onClick={() => setShowCreateModal(false)} className="px-6 py-3 font-bold text-zinc-500 hover:text-zinc-900 transition-colors">Cancel</button>
                  <button type="submit" className="px-8 py-3 bg-zinc-900 text-white rounded-xl font-bold shadow-lg shadow-zinc-200">Post Task</button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Task Details / Submit Modal */}
      <AnimatePresence>
        {selectedTask && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-900/40 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white w-full max-w-2xl rounded-3xl shadow-2xl overflow-hidden"
            >
              <div className="p-8 border-b border-zinc-100 flex items-center justify-between">
                <div>
                  <h2 className="text-xl font-bold text-zinc-900">{selectedTask.title}</h2>
                  <p className="text-xs text-zinc-500 mt-1">Posted by {selectedTask.creatorId.slice(0, 8)}...</p>
                </div>
                <button onClick={() => setSelectedTask(null)} className="p-2 hover:bg-zinc-100 rounded-xl transition-colors">
                  <X size={20} />
                </button>
              </div>
              <div className="p-8 space-y-6 max-h-[70vh] overflow-y-auto">
                <div className="flex items-center gap-8">
                  <div>
                    <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest">Reward</p>
                    <p className="text-2xl font-bold text-zinc-900">{settings.general.currencySymbol}{selectedTask.payment.toFixed(2)}</p>
                  </div>
                  <div>
                    <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest">Deadline</p>
                    <p className="text-sm font-bold text-zinc-900">{new Date(selectedTask.deadline).toLocaleString()}</p>
                  </div>
                </div>

                <div className="space-y-2">
                  <h3 className="text-sm font-bold text-zinc-900 uppercase tracking-widest">Description</h3>
                  <p className="text-sm text-zinc-600 leading-relaxed">{selectedTask.description}</p>
                </div>

                <div className="space-y-2">
                  <h3 className="text-sm font-bold text-zinc-900 uppercase tracking-widest">Instructions</h3>
                  <div className="p-4 bg-zinc-50 rounded-2xl border border-zinc-100 italic text-sm text-zinc-600">
                    {selectedTask.instructions || 'Follow the description for details.'}
                  </div>
                </div>

                {user.uid !== selectedTask.creatorId && settings.features.taskSubmissions && (
                  <div className="space-y-4 pt-6 border-t border-zinc-100">
                    <h3 className="text-sm font-bold text-zinc-900 uppercase tracking-widest">Your Submission</h3>
                    <textarea 
                      value={submissionContent}
                      onChange={e => setSubmissionContent(e.target.value)}
                      placeholder="Paste your work or links here..."
                      className="w-full px-4 py-3 bg-zinc-50 border border-zinc-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-zinc-900 h-32"
                    />
                    <input 
                      type="text"
                      value={submissionDocUrl}
                      onChange={e => setSubmissionDocUrl(e.target.value)}
                      placeholder="Document URL (Optional)"
                      className="w-full px-4 py-3 bg-zinc-50 border border-zinc-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-zinc-900"
                    />
                    <button 
                      onClick={handleSubmitTask}
                      disabled={submitting || !submissionContent}
                      className="w-full py-4 bg-zinc-900 text-white rounded-2xl font-bold flex items-center justify-center gap-2 shadow-xl shadow-zinc-200 disabled:opacity-50"
                    >
                      <Send size={18} />
                      {submitting ? 'Submitting...' : 'Submit Work'}
                    </button>
                  </div>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
