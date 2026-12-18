import { useEffect, useRef, useState } from 'react';
import { Send, Sparkles, MessageCircle, Mic, Trash2, Flag, Award, Loader2 } from 'lucide-react';
import Card from '../components/common/Card';
import Button from '../components/common/Button';
import LoadingSpinner from '../components/common/LoadingSpinner';
import Markdown from '../components/common/Markdown';
import Modal from '../components/common/Modal';
import ProgressBar from '../components/common/ProgressBar';
import {
  getMentorHistory,
  streamMentorMessage,
  clearMentorHistory,
  startInterview,
  answerInterview,
  finishInterview,
} from '../services/mentorApi';
import { getErrorMessage } from '../services/api';

const SUGGESTIONS = [
  'What should I learn this week?',
  "I don't understand this topic. Can you explain it simply?",
  'Find me a good free resource for my weakest skill.',
  'I finished the first topic of my current phase.',
];

let localId = 0;
const nextLocalId = () => `local-${Date.now()}-${localId++}`;

export default function MentorPage() {
  const [tab, setTab] = useState('mentor'); // mentor | interview

  return (
    <div className="flex h-[calc(100vh-8.5rem)] flex-col gap-3">
      <div className="flex gap-2">
        <TabButton
          active={tab === 'mentor'}
          onClick={() => setTab('mentor')}
          icon={MessageCircle}
          label="AI Mentor"
        />
        <TabButton
          active={tab === 'interview'}
          onClick={() => setTab('interview')}
          icon={Mic}
          label="Mock Interview"
        />
      </div>
      {tab === 'mentor' ? <MentorChat /> : <MockInterview />}
    </div>
  );
}

function TabButton({ active, onClick, icon: Icon, label }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-colors ${
        active ? 'bg-brand-600 text-white' : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50'
      }`}
    >
      <Icon className="h-4 w-4" /> {label}
    </button>
  );
}

// ---------------- Shared chat UI ----------------

function ChatWindow({
  title,
  icon: Icon,
  headerRight,
  messages,
  busy,
  toolStatus,
  error,
  emptyState,
  input,
  setInput,
  onSend,
  inputDisabled,
  placeholder,
}) {
  const scrollRef = useRef(null);

  useEffect(() => {
    scrollRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, busy, toolStatus]);

  const lastIsStreamingAssistant = busy && messages[messages.length - 1]?.role === 'assistant';

  return (
    <Card className="flex flex-1 flex-col overflow-hidden p-0">
      <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-5 py-3">
        <div className="flex items-center gap-2">
          <Icon className="h-5 w-5 text-brand-600" />
          <h2 className="font-semibold text-slate-900">{title}</h2>
        </div>
        {headerRight}
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
        {messages.length === 0 && !busy && emptyState}

        {messages.map((m) => (
          <div key={m._id} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div
              className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm ${
                m.role === 'user'
                  ? 'whitespace-pre-wrap bg-brand-600 text-white'
                  : 'bg-slate-100 text-slate-700'
              }`}
            >
              {m.role === 'user' ? m.content : <Markdown>{m.content}</Markdown>}
            </div>
          </div>
        ))}

        {busy && (toolStatus || !lastIsStreamingAssistant) && (
          <div className="flex justify-start">
            <div className="flex items-center gap-2 rounded-2xl bg-slate-100 px-4 py-2.5 text-sm text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin" /> {toolStatus ? `${toolStatus}...` : 'Thinking...'}
            </div>
          </div>
        )}
        <div ref={scrollRef} />
      </div>

      {error && <p className="px-5 pb-1 text-xs text-red-600">{error}</p>}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSend();
        }}
        className="flex items-end gap-2 border-t border-slate-100 p-3"
      >
        <textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              onSend();
            }
          }}
          rows={1}
          disabled={inputDisabled}
          placeholder={placeholder}
          className={
            'max-h-32 flex-1 resize-none rounded-xl border border-slate-300 px-4 py-2.5 text-sm ' +
            'focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500 disabled:bg-slate-50'
          }
        />
        <Button type="submit" loading={busy} disabled={!input.trim() || inputDisabled}>
          <Send className="h-4 w-4" />
        </Button>
      </form>
    </Card>
  );
}

// Appends a streamed piece of text to the last (assistant) message.
function appendToLastAssistant(setMessages, text) {
  setMessages((list) => {
    const last = list[list.length - 1];
    if (last?.role === 'assistant' && last.streaming) {
      return [...list.slice(0, -1), { ...last, content: last.content + text }];
    }
    return [...list, { _id: nextLocalId(), role: 'assistant', content: text, streaming: true }];
  });
}

function finishStreaming(setMessages, finalText) {
  setMessages((list) => {
    const last = list[list.length - 1];
    if (last?.role === 'assistant' && last.streaming) {
      return [...list.slice(0, -1), { ...last, content: finalText || last.content, streaming: false }];
    }
    return finalText ? [...list, { _id: nextLocalId(), role: 'assistant', content: finalText }] : list;
  });
}

// ---------------- Mentor chat ----------------

function MentorChat() {
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [toolStatus, setToolStatus] = useState('');
  const [error, setError] = useState('');
  const [confirmClear, setConfirmClear] = useState(false);

  useEffect(() => {
    getMentorHistory()
      .then(setMessages)
      .catch(() => setMessages([]))
      .finally(() => setLoading(false));
  }, []);

  const send = async (text) => {
    const message = (text ?? input).trim();
    if (!message || busy) return;

    setMessages((m) => [...m, { role: 'user', content: message, _id: nextLocalId() }]);
    setInput('');
    setBusy(true);
    setToolStatus('');
    setError('');

    try {
      const done = await streamMentorMessage(message, {
        onToken: (t) => {
          setToolStatus('');
          appendToLastAssistant(setMessages, t);
        },
        onTool: (label) => setToolStatus(label),
      });
      finishStreaming(setMessages, done.reply);
    } catch (err) {
      finishStreaming(setMessages, '');
      setError(getErrorMessage(err));
    } finally {
      setBusy(false);
      setToolStatus('');
    }
  };

  const clear = async () => {
    try {
      await clearMentorHistory();
      setMessages([]);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setConfirmClear(false);
    }
  };

  if (loading) return <LoadingSpinner fullScreen label="Loading your mentor..." />;

  return (
    <>
      <ChatWindow
        title="AI Career Mentor"
        icon={MessageCircle}
        headerRight={
          messages.length > 0 && (
            <button
              onClick={() => setConfirmClear(true)}
              className="flex items-center gap-1 text-xs text-slate-400 hover:text-red-500"
            >
              <Trash2 className="h-3.5 w-3.5" /> New chat
            </button>
          )
        }
        messages={messages}
        busy={busy}
        toolStatus={toolStatus}
        error={error}
        input={input}
        setInput={setInput}
        onSend={() => send()}
        placeholder="Ask your mentor anything... (Shift+Enter for a new line)"
        emptyState={
          <div className="flex h-full flex-col items-center justify-center text-center text-slate-400">
            <Sparkles className="mb-3 h-8 w-8 text-brand-300" />
            <p className="max-w-md text-sm">
              Ask about your roadmap, a topic you're stuck on, or what to learn next. Your mentor can read
              your roadmap and scores, search verified resources, and mark topics done for you.
            </p>
            <div className="mt-5 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  onClick={() => send(s)}
                  className="rounded-xl border border-slate-200 px-3 py-2 text-left text-xs text-slate-600 hover:border-brand-300 hover:bg-brand-50"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        }
      />
      <Modal
        open={confirmClear}
        onClose={() => setConfirmClear(false)}
        title="Start a new chat?"
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmClear(false)}>
              Cancel
            </Button>
            <Button variant="danger" onClick={clear}>
              Delete chat
            </Button>
          </>
        }
      >
        <p>
          This deletes your mentor chat history and what the mentor remembers about earlier chats. Your
          roadmap and progress stay.
        </p>
      </Modal>
    </>
  );
}

// ---------------- Mock interview ----------------

function MockInterview() {
  const [sessionId, setSessionId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [report, setReport] = useState(null);
  const [finishing, setFinishing] = useState(false);

  const answeredCount = messages.filter((m) => m.role === 'user').length;

  const start = async () => {
    setMessages([]);
    setReport(null);
    setError('');
    setBusy(true);
    try {
      const done = await startInterview({ onToken: (t) => appendToLastAssistant(setMessages, t) });
      finishStreaming(setMessages, done.reply);
      setSessionId(done.sessionId);
    } catch (err) {
      finishStreaming(setMessages, '');
      setError(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const send = async () => {
    const message = input.trim();
    if (!message || busy || !sessionId) return;
    setMessages((m) => [...m, { role: 'user', content: message, _id: nextLocalId() }]);
    setInput('');
    setBusy(true);
    setError('');
    try {
      const done = await answerInterview(sessionId, message, {
        onToken: (t) => appendToLastAssistant(setMessages, t),
      });
      finishStreaming(setMessages, done.reply);
    } catch (err) {
      finishStreaming(setMessages, '');
      setError(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const finish = async () => {
    setFinishing(true);
    setError('');
    try {
      setReport(await finishInterview(sessionId));
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setFinishing(false);
    }
  };

  if (!sessionId && !busy && messages.length === 0) {
    return (
      <Card className="flex flex-1 flex-col items-center justify-center text-center">
        <Mic className="h-10 w-10 text-brand-600" />
        <h2 className="mt-3 text-lg font-bold text-slate-900">Practice a mock interview</h2>
        <p className="mt-1 max-w-md text-sm text-slate-500">
          The AI interviewer asks 5 questions for your target role, one at a time, and gives short feedback
          after each answer. At the end you get a score and tips.
        </p>
        {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
        <Button className="mt-5" onClick={start}>
          Start Interview
        </Button>
      </Card>
    );
  }

  return (
    <>
      <ChatWindow
        title="Mock Interview"
        icon={Mic}
        headerRight={
          <div className="flex items-center gap-3">
            <span className="text-xs text-slate-400">{answeredCount} answered</span>
            <Button
              size="sm"
              variant="secondary"
              onClick={finish}
              loading={finishing}
              disabled={busy || answeredCount === 0}
            >
              <Flag className="h-3.5 w-3.5" /> Finish & get report
            </Button>
          </div>
        }
        messages={messages}
        busy={busy}
        error={error}
        input={input}
        setInput={setInput}
        onSend={send}
        inputDisabled={!sessionId || !!report}
        placeholder="Type your answer like you would say it in the interview..."
        emptyState={null}
      />

      <Modal
        open={!!report}
        onClose={() => setReport(null)}
        title="Your interview report"
        footer={
          <>
            <Button variant="secondary" onClick={() => setReport(null)}>
              Close
            </Button>
            <Button onClick={start}>New Interview</Button>
          </>
        }
      >
        {report && (
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <Award className="h-8 w-8 text-brand-600" />
              <div className="flex-1">
                <p className="text-2xl font-bold text-slate-900">{Math.round(report.score)}%</p>
                <ProgressBar value={report.score} className="mt-1" />
              </div>
            </div>
            <p className="text-slate-700">{report.summary}</p>
            {report.strengths?.length > 0 && (
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-emerald-600">Strengths</p>
                <ul className="mt-1 list-disc space-y-1 pl-5 text-slate-600">
                  {report.strengths.map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                </ul>
              </div>
            )}
            {report.improvements?.length > 0 && (
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-amber-600">Practise next</p>
                <ul className="mt-1 list-disc space-y-1 pl-5 text-slate-600">
                  {report.improvements.map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </Modal>
    </>
  );
}
