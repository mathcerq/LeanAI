export default function NotFound() {
  return (
    <main className="min-h-screen flex items-center justify-center p-8">
      <section className="section-card p-8 max-w-xl w-full text-center">
        <h1 className="text-3xl font-bold">Page not found</h1>
        <p className="text-textMuted mt-3">The requested workspace route does not exist.</p>
      </section>
    </main>
  );
}
