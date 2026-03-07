"use client";

import { useState } from "react";
import { howItWorksContent, type HowItWorksContent } from "@/config/howItWorks";

export const HowItWorksButton = ({ pageKey }: { pageKey: string }) => {
  const [open, setOpen] = useState(false);
  const content = howItWorksContent[pageKey];

  if (!content) return null;

  return (
    <>
      <button className="btn btn-ghost hiw-btn" onClick={() => setOpen(true)}>
        <span className="hiw-btn-icon">?</span>
        How it Works
      </button>
      {open && <HowItWorksModal content={content} onClose={() => setOpen(false)} />}
    </>
  );
};

const HowItWorksModal = ({ content, onClose }: { content: HowItWorksContent; onClose: () => void }) => {
  return (
    <div className="hiw-overlay" onClick={onClose}>
      <div className="hiw-modal" onClick={(e) => e.stopPropagation()}>
        <div className="hiw-header">
          <div>
            <span className="hiw-module-label">{content.module}</span>
            <h2 className="hiw-title">{content.title}</h2>
          </div>
          <button className="hiw-close" onClick={onClose}>✕</button>
        </div>

        <div className="hiw-body">
          <section className="hiw-section">
            <h3 className="hiw-section-title">Concept</h3>
            <p className="hiw-text">{content.concept}</p>
          </section>

          {content.diagram && (
            <section className="hiw-section">
              <h3 className="hiw-section-title">How it Connects</h3>
              <div className="hiw-diagram">
                <pre>{content.diagram}</pre>
              </div>
            </section>
          )}

          <section className="hiw-section">
            <h3 className="hiw-section-title">In Practice</h3>
            <ul className="hiw-list">
              {content.inPractice.map((item, i) => (
                <li key={i} className="hiw-list-item">
                  <span className="hiw-list-num">{i + 1}</span>
                  <div>
                    <strong>{item.step}</strong>
                    <p className="hiw-list-desc">{item.description}</p>
                  </div>
                </li>
              ))}
            </ul>
          </section>

          {content.keyBenefits && (
            <section className="hiw-section">
              <h3 className="hiw-section-title">Key Benefits</h3>
              <div className="hiw-benefits">
                {content.keyBenefits.map((benefit, i) => (
                  <div key={i} className="hiw-benefit-card">
                    <div className="hiw-benefit-icon">{benefit.icon}</div>
                    <div>
                      <strong>{benefit.title}</strong>
                      <p className="hiw-list-desc">{benefit.description}</p>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
};
