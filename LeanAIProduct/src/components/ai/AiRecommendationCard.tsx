export const AiRecommendationCard = ({ title, text }: { title: string; text: string }) => (
  <div className="border border-border rounded-md p-3 bg-surface2">
    <p className="text-sm font-semibold">{title}</p>
    <p className="text-sm text-textDim mt-1">{text}</p>
  </div>
);
