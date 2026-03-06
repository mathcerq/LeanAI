"use client";

export const RuntimeCard = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <section className="section-card p-6">
    <h2 className="text-lg font-semibold">{title}</h2>
    <div className="mt-4">{children}</div>
  </section>
);

export const RuntimeError = ({ message }: { message: string }) => (
  <div className="alert alert-danger">
    <strong>Erro de integração:</strong> {message}
    <div className="mt-2 text-xs text-textMuted">
      Verifique `NEXT_PUBLIC_API_BASE_URL` e `NEXT_PUBLIC_API_KEY` (quando backend exigir autenticação).
    </div>
  </div>
);

export const RuntimeLoading = ({ message }: { message: string }) => (
  <div className="text-sm text-textDim">{message}</div>
);
