import React, { useState, useEffect } from 'react';
import { UserProfile, Task, Submission } from '../types';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { collection, query, where, onSnapshot, doc, updateDoc, increment, getDoc } from 'firebase/firestore';
import { motion, AnimatePresence } from 'motion/react';
import { CheckCircle, X, ExternalLink, Clock, User } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';

interface SubmissionListProps {
  user: UserProfile;
  taskId?: string; // Optional: if provided, show submissions for this task
}

export default function SubmissionList({ user, taskId }: SubmissionListProps) {
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let q;
    if (user.role === 'verified') {
      // Creators see submissions for their tasks
      q = query(collection(db, 'submissions'), where('creatorId', '==', user.uid));
    } else {
      // Workers see their own submissions
      q = query(collection(db, 'submissions'), where('workerId', '==', user.uid));
    }

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const list = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Submission));
      // Sort in memory to avoid composite index issues
      list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      setSubmissions(list);
      setLoading(false);
    }, (err) => {
      setError(handleFirestoreError(err, OperationType.GET, 'submissions'));
      setLoading(false);
    });

    return () => unsubscribe();
  }, [user.uid, user.role]);

  const handleReview = async (submission: Submission, status: 'approved' | 'rejected') => {
    try {
      await updateDoc(doc(db, 'submissions', submission.id), { status });
      
      if (status === 'approved') {
        // Release payment to worker
        const taskDoc = await getDoc(doc(db, 'tasks', submission.taskId));
        if (taskDoc.exists()) {
          const payment = taskDoc.data().payment;
          await updateDoc(doc(db, 'users', submission.workerId), {
            walletBalance: increment(payment)
          });
        }
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `submissions/${submission.id}`);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold text-zinc-900">
          {user.role === 'verified' ? 'Pending Submissions' : 'Your Submissions'}
        </h2>
      </div>

      {error && (
        <div className="p-4 bg-red-50 border border-red-100 rounded-2xl flex items-center gap-3 text-red-600">
          <CheckCircle size={20} className="text-red-500" />
          <p className="text-sm font-bold">{error}</p>
          <button onClick={() => setError(null)} className="ml-auto text-xs font-bold uppercase tracking-widest">Dismiss</button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4">
        {submissions.length > 0 ? (
          submissions.map((s) => (
            <motion.div
              key={s.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-white p-6 rounded-3xl border border-zinc-100 shadow-xl shadow-zinc-200/50"
            >
              <div className="flex items-start justify-between mb-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-zinc-50 rounded-xl flex items-center justify-center text-zinc-400">
                    <User size={20} />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-zinc-900">Worker {s.workerId.slice(0, 8)}...</p>
                    <p className="text-xs text-zinc-500">Submitted {formatDistanceToNow(new Date(s.createdAt), { addSuffix: true })}</p>
                  </div>
                </div>
                <div className="text-right">
                  <span className={`text-[10px] font-bold uppercase tracking-widest px-2 py-1 rounded-full ${
                    s.status === 'approved' ? 'bg-emerald-100 text-emerald-700' :
                    s.status === 'rejected' ? 'bg-red-100 text-red-700' :
                    'bg-amber-100 text-amber-700'
                  }`}>
                    {s.status}
                  </span>
                </div>
              </div>

              <div className="p-4 bg-zinc-50 rounded-2xl border border-zinc-100 mb-6">
                <p className="text-sm text-zinc-600 font-mono whitespace-pre-wrap">{s.content}</p>
                {s.documentUrl && (
                  <div className="mt-4 pt-4 border-t border-zinc-200">
                    <a 
                      href={s.documentUrl} 
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 text-xs font-bold text-blue-600 hover:text-blue-700"
                    >
                      <ExternalLink size={14} />
                      View Attached Document
                    </a>
                  </div>
                )}
              </div>

              {user.role === 'verified' && s.status === 'pending' && (
                <div className="flex gap-3">
                  <button 
                    onClick={() => handleReview(s, 'approved')}
                    className="flex-1 py-3 bg-emerald-600 text-white rounded-xl font-bold text-xs uppercase tracking-widest flex items-center justify-center gap-2 hover:bg-emerald-700 transition-all shadow-lg shadow-emerald-100"
                  >
                    <CheckCircle size={16} />
                    Approve & Pay
                  </button>
                  <button 
                    onClick={() => handleReview(s, 'rejected')}
                    className="flex-1 py-3 bg-white border-2 border-red-100 text-red-600 rounded-xl font-bold text-xs uppercase tracking-widest flex items-center justify-center gap-2 hover:bg-red-50 transition-all"
                  >
                    <X size={16} />
                    Reject
                  </button>
                </div>
              )}
            </motion.div>
          ))
        ) : (
          <div className="p-12 text-center bg-white rounded-3xl border border-zinc-100">
            <div className="w-16 h-16 bg-zinc-50 rounded-full flex items-center justify-center mx-auto mb-4 text-zinc-300">
              <Clock size={32} />
            </div>
            <p className="text-zinc-500 font-medium">No submissions found.</p>
          </div>
        )}
      </div>
    </div>
  );
}
