import { useState } from "react";
import { ArrowLeft, Mail, Send } from "lucide-react";
import { Link } from "react-router-dom";
import { ErrorAlert } from "../components/Feedback";
import { apiErrorMessage } from "../services/api";
import { authService } from "../services/authService";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSending(true);
    setError("");

    try {
      const result = await authService.forgotPassword(email);
      setMessage(result.message);
    } catch (exception) {
      setError(apiErrorMessage(exception));
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="grid min-h-screen place-items-center bg-slate-950 p-4">
      <form
        onSubmit={submit}
        className="w-full max-w-md rounded-[2rem] bg-white p-8 shadow-2xl"
      >
        <div className="mb-6 grid h-12 w-12 place-items-center rounded-2xl bg-violet-100 text-violet-600">
          <Mail />
        </div>

        <h1 className="text-3xl font-black text-slate-950">Forgot password?</h1>
        <p className="mt-2 text-sm leading-6 text-slate-500">
          Enter your registered Iiiqbets HRMS email. For privacy, the response
          is the same whether or not the account exists.
        </p>

        {message && (
          <div className="mt-5 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm leading-6 text-emerald-700">
            {message}
          </div>
        )}

        <div className="mt-5">
          <ErrorAlert message={error} />
        </div>

        <label className="label" htmlFor="forgotEmail">
          Registered email
        </label>
        <input
          id="forgotEmail"
          type="email"
          className="input"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="name@company.com"
          autoComplete="email"
          required
        />

        <button disabled={sending} className="btn-primary mt-5 w-full py-3">
          <Send size={16} />
          {sending ? "Preparing link…" : "Send reset link"}
        </button>

        <Link
          to="/login"
          className="mt-5 flex items-center justify-center gap-2 text-sm font-bold text-slate-600 transition hover:text-violet-600"
        >
          <ArrowLeft size={15} />
          Back to sign in
        </Link>
      </form>
    </div>
  );
}
