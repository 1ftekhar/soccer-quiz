import { Link } from "react-router";

export default function NotFoundPage() {
  return (
    <section className="text-center">
      <h1 className="text-3xl font-bold text-pitch-900">Page not found</h1>
      <p className="mt-2 text-slate-600">That page is off the pitch.</p>
      <Link to="/" className="mt-6 inline-block font-medium text-pitch-700 underline">
        Back to the home page
      </Link>
    </section>
  );
}
