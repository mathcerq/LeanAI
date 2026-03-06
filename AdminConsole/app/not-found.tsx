import Link from "next/link";

export default function NotFound() {
  return (
    <div className="doc-page">
      <div className="section-card p-8">
        <h1 className="text-2xl font-bold">Page not found</h1>
        <p className="mt-2 text-textDim">A rota solicitada nao esta catalogada no PRD do Admin Console.</p>
        <Link className="mt-6 inline-block btn-primary" href="/dashboard">
          Go to Dashboard
        </Link>
      </div>
    </div>
  );
}
