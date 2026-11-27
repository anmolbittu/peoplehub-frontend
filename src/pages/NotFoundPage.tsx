import { ArrowLeft, SearchX } from "lucide-react";
import { Link } from "react-router-dom";

export default function NotFoundPage() {
  return (
    <div className="grid min-h-[65vh] place-items-center text-center">
      <div className="max-w-lg">
        <div className="mx-auto grid h-16 w-16 place-items-center rounded-3xl bg-violet-50 text-violet-600">
          <SearchX size={28} />
        </div>
        <div className="mt-5 text-7xl font-black text-violet-100">404</div>
        <h1 className="mt-2 text-3xl font-black text-slate-900">
          Page not found
        </h1>
        <p className="mt-3 text-sm leading-6 text-slate-500">
          The Iiiqbets HRMS page you requested does not exist or you may not
          have access to it.
        </p>
        <Link className="btn-primary mt-6" to="/">
          <ArrowLeft size={16} />
          Back to dashboard
        </Link>
      </div>
    </div>
  );
}
