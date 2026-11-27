import {
  Bot,
  ExternalLink,
  LoaderCircle,
  MessageCircle,
  RotateCcw,
  Send,
  Sparkles,
  UserRound,
  X,
} from "lucide-react";
import { useMemo, useRef, useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useSelectedCompany } from "../context/SelectedCompany";
import { apiErrorMessage } from "../services/api";
import { assistantService } from "../services/assistantService";
import type { AssistantChatResponse } from "../types";

interface ChatMessage {
  id: string;
  sender: "USER" | "BOT";
  text: string;
  response?: AssistantChatResponse;
}

function newId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

/** Floating read-only PeopleHUB employee-information assistant. */
export function ChatbotWidget() {
  const { user, accountScope } = useAuth();
  const selectedCompany = useSelectedCompany();
  const contextEpoch = useRef(0);
  const pending = useRef<AbortController | null>(null);
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [contextEmployeeId, setContextEmployeeId] = useState<number | null>(
    user?.employeeId ?? null,
  );
  const listRef = useRef<HTMLDivElement | null>(null);

  const greeting = useMemo(() => {
    const name = user?.fullName?.split(" ")[0] || "there";
    if (user?.role === "ADMIN" || user?.role === "HR") {
      return `Hi ${name}. Ask me about any employee using a name or employee code. I can show profile, manager, team, emergency contacts, documents, bank, leave, attendance, salary, payroll, tax, assets, projects, tasks and more. You can also combine requests, for example: “show Rahul team and projects”.`;
    }
    if (user?.role === "MANAGER") {
      return `Hi ${name}. Ask about your own details or employees inside your manager scope. Sensitive salary, bank, document and tax information stays protected.`;
    }
    return `Hi ${name}. Ask about your leave, attendance, payroll breakdown, PF/ESI/PT/TDS, loans/EMIs, reimbursements, projects or tasks. You can also ask “who is in my team?” and basic professional details about teammates; their salary, bank, tax and other sensitive data stay private.`;
  }, [user?.fullName, user?.role]);

  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: newId(),
      sender: "BOT",
      text: "Welcome to PeopleHUB Assistant.",
    },
  ]);

  useEffect(() => {
    contextEpoch.current += 1;
    pending.current?.abort();
    setSending(false);
    setContextEmployeeId(
      accountScope?.platformAdmin ? null : (user?.employeeId ?? null),
    );
    setMessages([
      {
        id: newId(),
        sender: "BOT",
        text: "Welcome to PeopleHUB Assistant. Ask a question for the current company.",
      },
    ]);
    return () => {
      contextEpoch.current += 1;
      pending.current?.abort();
    };
  }, [
    user?.id,
    user?.employeeId,
    selectedCompany?.slug,
    accountScope?.platformAdmin,
  ]);

  useEffect(() => {
    if (!open) return;
    const element = listRef.current;
    if (!element) return;
    element.scrollTop = element.scrollHeight;
  }, [messages, sending, open]);

  const initialSuggestions = useMemo(() => {
    if (user?.role === "ADMIN" || user?.role === "HR") {
      return [
        "Help",
        "Show upcoming holidays",
        "Show company policies",
        "Show announcements",
      ];
    }
    return [
      "Show my leave balance",
      "Who is my manager?",
      "Show my attendance",
      "Show my latest payslip",
      "Who is in my team?",
      "Show my loan EMI",
      "Show my reimbursements",
    ];
  }, [user?.role]);

  const latestBotResponse = [...messages]
    .reverse()
    .find((message) => message.sender === "BOT" && message.response)?.response;

  const suggestions = latestBotResponse?.suggestions?.length
    ? latestBotResponse.suggestions.slice(0, 6)
    : initialSuggestions;

  const send = async (rawMessage?: string) => {
    const message = (rawMessage ?? input).trim();
    if (!message || sending) return;

    const userMessage: ChatMessage = {
      id: newId(),
      sender: "USER",
      text: message,
    };

    setMessages((current) => [...current, userMessage].slice(-40));
    setInput("");
    setSending(true);
    const epoch = contextEpoch.current;
    const controller = new AbortController();
    pending.current = controller;

    try {
      const response = await assistantService.chat(
        {
          message,
          contextEmployeeId,
        },
        controller.signal,
      );
      if (epoch !== contextEpoch.current || controller.signal.aborted) return;

      if (response.contextEmployeeId != null) {
        setContextEmployeeId(response.contextEmployeeId);
      }

      const botMessage: ChatMessage = {
        id: newId(),
        sender: "BOT",
        text: response.message,
        response,
      };
      setMessages((current) => [...current, botMessage].slice(-40));
    } catch (error) {
      if (epoch !== contextEpoch.current || controller.signal.aborted) return;
      const errorMessage: ChatMessage = {
        id: newId(),
        sender: "BOT",
        text: apiErrorMessage(error),
      };
      setMessages((current) => [...current, errorMessage].slice(-40));
    } finally {
      if (epoch === contextEpoch.current) {
        setSending(false);
        pending.current = null;
      }
    }
  };

  const resetConversation = () => {
    contextEpoch.current += 1;
    pending.current?.abort();
    setSending(false);
    setMessages([
      {
        id: newId(),
        sender: "BOT",
        text: "Welcome to PeopleHUB Assistant.",
      },
    ]);
    setInput("");
    setContextEmployeeId(
      accountScope?.platformAdmin ? null : (user?.employeeId ?? null),
    );
  };

  const openAction = (url: string) => {
    if (!url) return;
    if (url.startsWith("/api/")) {
      // API downloads need authenticated Axios handling, so send the user to the
      // corresponding PeopleHUB screen rather than opening a bare protected URL.
      navigate("/payroll");
      setOpen(false);
      return;
    }
    navigate(url);
    setOpen(false);
  };

  return (
    <>
      {open && (
        <section
          className="fixed bottom-24 right-3 z-[70] flex h-[min(760px,calc(100vh-7.5rem))] w-[min(520px,calc(100vw-1.5rem))] flex-col overflow-hidden rounded-[28px] border border-slate-200 bg-white shadow-[0_28px_80px_rgba(15,23,42,0.24)] sm:right-5 dark:border-slate-700 dark:bg-slate-950"
          aria-label="PeopleHUB Assistant"
        >
          <header className="flex items-center justify-between gap-3 border-b border-slate-200 bg-gradient-to-r from-violet-600 to-indigo-600 px-4 py-4 text-white dark:border-slate-800">
            <div className="flex min-w-0 items-center gap-3">
              <div className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-white/15">
                <Bot size={21} />
              </div>
              <div className="min-w-0">
                <h2 className="truncate font-black">PeopleHUB Assistant</h2>
                <p className="truncate text-xs text-violet-100">
                  {latestBotResponse?.contextEmployeeName
                    ? `Context: ${latestBotResponse.contextEmployeeName}`
                    : "Read-only · role protected"}
                </p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={resetConversation}
                className="grid h-9 w-9 place-items-center rounded-xl bg-white/10 transition hover:bg-white/20"
                aria-label="Reset assistant conversation"
                title="Start a new conversation"
              >
                <RotateCcw size={17} />
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="grid h-9 w-9 place-items-center rounded-xl bg-white/10 transition hover:bg-white/20"
                aria-label="Close assistant"
              >
                <X size={18} />
              </button>
            </div>
          </header>

          <div
            ref={listRef}
            className="min-h-0 flex-1 space-y-4 overflow-y-auto bg-slate-50/70 px-3 py-4 sm:px-4 dark:bg-slate-950"
          >
            <div className="flex items-start gap-2">
              <div className="mt-1 grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-violet-100 text-violet-700 dark:bg-violet-950 dark:text-violet-300">
                <Sparkles size={15} />
              </div>
              <div className="max-w-[88%] rounded-2xl rounded-tl-md border border-slate-200 bg-white px-3.5 py-3 text-sm leading-6 text-slate-700 shadow-sm dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200">
                {greeting}
              </div>
            </div>

            {messages.slice(1).map((message) => (
              <div key={message.id}>
                <div
                  className={`flex items-start gap-2 ${
                    message.sender === "USER" ? "justify-end" : "justify-start"
                  }`}
                >
                  {message.sender === "BOT" && (
                    <div className="mt-1 grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-violet-100 text-violet-700 dark:bg-violet-950 dark:text-violet-300">
                      <Bot size={15} />
                    </div>
                  )}

                  <div
                    className={`max-w-[84%] rounded-2xl px-3.5 py-3 text-sm leading-6 ${
                      message.sender === "USER"
                        ? "rounded-tr-md bg-violet-600 text-white"
                        : "rounded-tl-md border border-slate-200 bg-white text-slate-700 shadow-sm dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
                    }`}
                  >
                    {message.text}
                  </div>

                  {message.sender === "USER" && (
                    <div className="mt-1 grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                      <UserRound size={15} />
                    </div>
                  )}
                </div>

                {message.sender === "BOT" && message.response?.cards?.length ? (
                  <div className="ml-10 mt-2 max-w-[calc(100%-2.5rem)] space-y-2.5">
                    {message.response.cards.map((card, index) => (
                      <article
                        key={`${message.id}-${index}`}
                        className="overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900/70"
                      >
                        <div>
                          <h3 className="text-sm font-black text-slate-900 dark:text-white">
                            {card.title}
                          </h3>
                          {card.subtitle && (
                            <p className="mt-0.5 text-xs font-semibold text-violet-600 dark:text-violet-300">
                              {card.subtitle}
                            </p>
                          )}
                        </div>

                        {card.fields.length > 0 && (
                          <dl className="mt-3 space-y-2">
                            {card.fields.map((field, fieldIndex) => (
                              <div
                                key={`${field.label}-${fieldIndex}`}
                                className="grid grid-cols-1 gap-1 border-t border-slate-100 pt-2 text-xs first:border-t-0 first:pt-0 sm:grid-cols-[minmax(110px,0.75fr)_minmax(0,1.25fr)] sm:gap-3 dark:border-slate-800"
                              >
                                <dt className="font-semibold text-slate-500">
                                  {field.label}
                                </dt>
                                <dd className="break-words font-bold text-slate-800 sm:text-right dark:text-slate-100">
                                  {field.value}
                                </dd>
                              </div>
                            ))}
                          </dl>
                        )}

                        {card.actions.length > 0 && (
                          <div className="mt-3 flex flex-wrap gap-2">
                            {card.actions.map((action) => (
                              <button
                                key={`${action.label}-${action.url}`}
                                type="button"
                                onClick={() => openAction(action.url)}
                                className="inline-flex items-center gap-1.5 rounded-xl border border-violet-200 bg-violet-50 px-2.5 py-1.5 text-xs font-bold text-violet-700 hover:bg-violet-100 dark:border-violet-900 dark:bg-violet-950/40 dark:text-violet-300"
                              >
                                {action.label}
                                <ExternalLink size={12} />
                              </button>
                            ))}
                          </div>
                        )}
                      </article>
                    ))}
                  </div>
                ) : null}
              </div>
            ))}

            {sending && (
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-500">
                <LoaderCircle size={16} className="animate-spin" />
                Checking PeopleHUB…
              </div>
            )}
          </div>

          <div className="border-t border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-950">
            <div className="mb-2 flex gap-2 overflow-x-auto pb-1">
              {suggestions.map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  disabled={sending}
                  onClick={() => void send(suggestion)}
                  className="shrink-0 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-[11px] font-bold text-slate-600 hover:border-violet-300 hover:text-violet-700 disabled:opacity-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
                >
                  {suggestion}
                </button>
              ))}
            </div>

            <div className="flex items-end gap-2 rounded-2xl border border-slate-200 bg-slate-50 p-2 focus-within:border-violet-400 dark:border-slate-800 dark:bg-slate-900">
              <textarea
                value={input}
                onChange={(event) => setInput(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    void send();
                  }
                }}
                placeholder={
                  user?.role === "ADMIN" || user?.role === "HR"
                    ? "Ask: Show Deepak bank account…"
                    : "Ask about your payroll, loan, team or PeopleHUB details…"
                }
                rows={1}
                className="max-h-28 min-h-10 flex-1 resize-none bg-transparent px-2 py-2 text-sm text-slate-900 outline-none placeholder:text-slate-400 dark:text-white"
              />
              <button
                type="button"
                disabled={sending || !input.trim()}
                onClick={() => void send()}
                className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-violet-600 text-white transition hover:bg-violet-700 disabled:cursor-not-allowed disabled:opacity-40"
                aria-label="Send message"
              >
                <Send size={17} />
              </button>
            </div>
          </div>
        </section>
      )}

      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        className="fixed bottom-5 right-5 z-[70] grid h-14 w-14 place-items-center rounded-2xl bg-violet-600 text-white shadow-xl shadow-violet-600/25 transition hover:-translate-y-0.5 hover:bg-violet-700"
        aria-label={
          open ? "Close PeopleHUB Assistant" : "Open PeopleHUB Assistant"
        }
      >
        {open ? <X size={22} /> : <MessageCircle size={23} />}
      </button>
    </>
  );
}
